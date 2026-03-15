const axios = require('axios');

const STEPFUN_API_KEY = process.env.STEPFUN_API_KEY;
const STEPFUN_API_ENDPOINT = process.env.STEPFUN_API_ENDPOINT || 'https://api.stepfun.com/v1';
const STEPFUN_VISION_MODEL = 'step-1o-turbo-vision';
const DEFAULT_TIMEOUT = 10000; // 10秒超时

/**
 * 调用 StepFun 图片理解 API
 * @param {string} imageUrl - 图片 URL
 * @param {string} prompt - 提示词（可选）
 * @returns {Promise<string>} - 图片描述
 */
async function analyzeImage(imageUrl, prompt = '请详细描述这张图片中的内容，包括场景、物体、氛围等，100-200字') {
    try {
        console.log(`🖼️  开始分析图片: ${imageUrl.substring(0, 50)}...`);
        
        if (!STEPFUN_API_KEY) {
            throw new Error('STEPFUN_API_KEY 未配置');
        }
        
        const response = await axios.post(
            `${STEPFUN_API_ENDPOINT}/chat/completions`,
            {
                model: STEPFUN_VISION_MODEL,
                messages: [
                    {
                        role: 'system',
                        content: '你是由阶跃星辰提供的AI聊天助手，你除了擅长中文，英文，以及多种其他语言的对话以外，还能够根据用户提供的图片，对内容进行精准的内容文本描述。在保证用户数据安全的前提下，你能对用户的问题和请求，作出快速和精准的回答。同时，你的回答和建议应该拒绝黄赌毒，暴力恐怖主义的内容'
                    },
                    {
                        role: 'user',
                        content: [
                            {
                                type: 'text',
                                text: prompt
                            },
                            {
                                type: 'image_url',
                                image_url: {
                                    url: imageUrl,
                                    detail: 'high' // 使用高分辨率模式，获得更详细的描述
                                }
                            }
                        ]
                    }
                ]
            },
            {
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${STEPFUN_API_KEY}`
                },
                timeout: DEFAULT_TIMEOUT
            }
        );
        
        const description = response.data.choices[0]?.message?.content?.trim() || '';
        
        if (!description) {
            console.warn('⚠️  StepFun API 返回空描述');
            return '图片内容';
        }
        
        console.log(`✅ 图片分析成功，描述长度: ${description.length} 字`);
        return description;
        
    } catch (error) {
        console.error('❌ StepFun 图片理解失败:', error.message);
        
        // 超时处理
        if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
            console.warn('⏰ 图片理解超时（10秒），使用默认描述');
            return '图片内容';
        }
        
        // API 错误处理
        if (error.response) {
            console.error('API 错误:', error.response.data);
        }
        
        // 失败兜底：返回默认描述
        console.warn('⚠️  使用默认描述');
        return '图片内容';
    }
}

/**
 * 批量分析图片
 * @param {Array<string>} imageUrls - 图片 URL 数组
 * @param {string} prompt - 提示词（可选）
 * @returns {Promise<Array<{url: string, description: string}>>} - 图片描述数组
 */
async function analyzeImages(imageUrls, prompt) {
    console.log(`🖼️  开始批量分析 ${imageUrls.length} 张图片...`);
    
    const results = [];
    
    for (const url of imageUrls) {
        try {
            const description = await analyzeImage(url, prompt);
            results.push({ url, description });
        } catch (error) {
            console.error(`❌ 分析图片失败: ${url}`, error.message);
            results.push({ url, description: '图片内容' });
        }
    }
    
    console.log(`✅ 批量分析完成，成功: ${results.filter(r => r.description !== '图片内容').length}/${imageUrls.length}`);
    
    return results;
}

module.exports = {
    analyzeImage,
    analyzeImages
};
