const axios = require('axios');
const sharp = require('sharp');

// 豆包Seedream图片生成API配置
const SEEDREAM_API_KEY = process.env.DOUBAO_SEEDREAM_KEY || 'fb606372-94f8-4ee4-b320-c0ddfdf033c7';
const MODEL_ID = 'doubao-seedream-4-5-251128';  // Seedream 4.5模型ID
const BASE_URL = 'https://ark.cn-beijing.volces.com/api/v3';

/**
 * 使用豆包Seedream生成电影风格图片
 * @param {Buffer} imageBuffer - 原始图片buffer
 * @param {Object} styleAnalysis - 风格分析结果
 * @param {Array} subtitles - 字幕数组
 * @returns {Promise<Buffer>} - 生成的图片buffer
 */
async function generateMoviePosterWithSeedream(imageBuffer, styleAnalysis, subtitles) {
    try {
        console.log('🎨 使用豆包Seedream生成电影风格图片...');
        console.log('📍 API Key:', SEEDREAM_API_KEY);
        console.log('📍 Model ID:', MODEL_ID);
        
        // 将图片转换为base64
        const imageBase64 = imageBuffer.toString('base64');
        
        // 构建prompt
        const prompt = `将这张图片转换为${styleAnalysis.movie_style}的电影风格。
色调：${styleAnalysis.color_tone}
滤镜效果：${styleAnalysis.filter_effect}
情感基调：${styleAnalysis.movie_emotion}

保持图片的主体内容不变，只调整色调、光影和氛围，使其符合电影风格。`;

        console.log('📝 生成prompt:', prompt);
        
        // 调用Seedream API
        const response = await axios.post(
            `${BASE_URL}/images/generations`,
            {
                model: MODEL_ID,  // 使用模型ID
                prompt: prompt,
                image: `data:image/jpeg;base64,${imageBase64}`,
                size: '2K',
                response_format: 'url',  // 返回URL格式
                watermark: false
            },
            {
                headers: {
                    'Authorization': `Bearer ${SEEDREAM_API_KEY}`,  // API Key用于认证
                    'Content-Type': 'application/json'
                },
                timeout: 120000  // 120秒超时
            }
        );

        console.log('✅ Seedream图片生成成功');
        
        // 获取生成的图片URL
        const generatedImageUrl = response.data.data[0].url;
        console.log('📸 生成的图片URL:', generatedImageUrl);
        
        // 下载生成的图片
        console.log('📥 下载生成的图片...');
        const imageResponse = await axios.get(generatedImageUrl, {
            responseType: 'arraybuffer',
            timeout: 60000
        });
        
        const generatedImageBuffer = Buffer.from(imageResponse.data);
        console.log('✅ 图片下载完成');
        
        // 使用Sharp添加字幕
        console.log('📝 添加字幕到图片...');
        const imageWithSubtitles = await addSubtitlesToImage(generatedImageBuffer, subtitles, styleAnalysis);
        
        return imageWithSubtitles;
        
    } catch (error) {
        console.error('❌ Seedream生成失败:', error.response?.data || error.message);
        throw new Error('Seedream图片生成失败: ' + (error.response?.data?.error?.message || error.message));
    }
}

/**
 * 使用Sharp添加字幕到图片
 */
async function addSubtitlesToImage(imageBuffer, subtitles, styleAnalysis) {
    try {
        const image = sharp(imageBuffer);
        const metadata = await image.metadata();
        const { width, height } = metadata;
        
        // 创建字幕SVG
        const fontSize = Math.floor(width / 25);
        const lineHeight = fontSize * 1.5;
        const padding = fontSize;
        
        // 计算字幕总高度
        const totalHeight = subtitles.length * lineHeight + padding * 2;
        const startY = height - totalHeight - padding;
        
        // 构建SVG
        let svgText = '';
        subtitles.forEach((subtitle, index) => {
            const y = startY + (index * lineHeight) + padding;
            svgText += `
                <text 
                    x="50%" 
                    y="${y}" 
                    text-anchor="middle" 
                    font-size="${fontSize}" 
                    font-weight="bold" 
                    font-family="Arial, sans-serif"
                    fill="white"
                    stroke="black"
                    stroke-width="3"
                >${subtitle}</text>
            `;
        });
        
        const svg = `
            <svg width="${width}" height="${height}">
                ${svgText}
            </svg>
        `;
        
        // 合成图片
        const result = await image
            .composite([{
                input: Buffer.from(svg),
                top: 0,
                left: 0
            }])
            .jpeg({ quality: 90 })
            .toBuffer();
        
        console.log('✅ 字幕添加完成');
        return result;
        
    } catch (error) {
        console.error('❌ 添加字幕失败:', error);
        // 如果添加字幕失败，返回原图
        return imageBuffer;
    }
}

module.exports = {
    generateMoviePosterWithSeedream
};
