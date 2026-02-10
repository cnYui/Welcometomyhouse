const axios = require('axios');
const fs = require('fs');

const STEPFUN_API_KEY = process.env.STEPFUN_API_KEY;
const MODELSCOPE_TOKEN = process.env.MODELSCOPE_TOKEN;
const DOUBAO_API_KEY = process.env.DOUBAO_API_KEY;

/**
 * AI图片编辑服务
 * 优先级: step-1x-edit > Qwen-Image-Edit > Doubao-Seedream > Sharp本地处理
 */

/**
 * 使用step-1x-edit进行图片编辑（阶跃星辰）
 * 支持base64输入，无需公网URL
 */
async function editWithStep1x(imageBase64, editPrompt) {
    try {
        console.log('🎨 尝试使用step-1x-edit进行图片编辑...');
        console.log('📝 编辑指令:', editPrompt.substring(0, 150) + '...');
        
        const response = await axios.post(
            'https://api.stepfun.com/v1/images/image2image',
            {
                model: 'step-1x-medium',
                prompt: editPrompt,
                source_url: `data:image/jpeg;base64,${imageBase64}`,
                source_weight: 0.85,  // 提高到85%，严格保持原图内容
                response_format: 'b64_json',
                size: '1024x1024'
            },
            {
                headers: {
                    'Authorization': `Bearer ${STEPFUN_API_KEY}`,
                    'Content-Type': 'application/json'
                },
                timeout: 90000  // 90秒超时
            }
        );

        console.log('📊 step-1x-edit响应:', JSON.stringify(response.data).substring(0, 200));

        if (response.data && response.data.data && response.data.data[0]) {
            const imageData = response.data.data[0].image || response.data.data[0].b64_json;
            if (imageData) {
                console.log('✅ step-1x-edit 编辑成功');
                return Buffer.from(imageData, 'base64');
            }
        }
        
        throw new Error('未返回图片数据: ' + JSON.stringify(response.data));
    } catch (error) {
        console.error('❌ step-1x-edit 失败:', error.response?.data || error.message);
        throw error;
    }
}

/**
 * 使用Qwen-Image-Edit-2511进行图片编辑（魔搭）
 * 异步任务模式
 */
async function editWithQwen(imageBase64, editPrompt) {
    try {
        console.log('🎨 尝试使用Qwen-Image-Edit-2511进行图片编辑...');
        console.log('📝 编辑指令:', editPrompt.substring(0, 100) + '...');
        
        const BASE_URL = 'https://api-inference.modelscope.cn/';
        
        // 注意：Qwen-Image-Edit需要使用image_url数组参数（即使是base64）
        const imageDataUrl = `data:image/jpeg;base64,${imageBase64}`;
        
        // 1. 提交异步任务
        const submitResponse = await axios.post(
            `${BASE_URL}v1/images/generations`,
            {
                model: 'Qwen/Qwen-Image-Edit-2511',
                prompt: editPrompt,
                image_url: [imageDataUrl]  // 使用image_url数组，支持data URL
            },
            {
                headers: {
                    'Authorization': `Bearer ${MODELSCOPE_TOKEN}`,
                    'Content-Type': 'application/json',
                    'X-ModelScope-Async-Mode': 'true'
                },
                timeout: 30000
            }
        );

        const taskId = submitResponse.data.task_id;
        console.log('📋 Qwen任务ID:', taskId);

        // 2. 轮询任务状态
        let attempts = 0;
        const maxAttempts = 36; // 最多3分钟（5秒x36）
        
        while (attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 5000)); // 等待5秒
            
            const result = await axios.get(
                `${BASE_URL}v1/tasks/${taskId}`,
                {
                    headers: {
                        'Authorization': `Bearer ${MODELSCOPE_TOKEN}`,
                        'X-ModelScope-Task-Type': 'image_generation'
                    }
                }
            );

            const status = result.data.task_status;
            console.log(`  任务状态: ${status} (${attempts + 1}/${maxAttempts})`);

            if (status === 'SUCCEED') {
                const imageUrl = result.data.output_images[0];
                console.log('📥 下载生成的图片...');
                
                const imageResponse = await axios.get(imageUrl, { responseType: 'arraybuffer' });
                console.log('✅ Qwen-Image-Edit 编辑成功');
                return Buffer.from(imageResponse.data);
            } else if (status === 'FAILED') {
                throw new Error('任务失败: ' + JSON.stringify(result.data));
            }

            attempts++;
        }

        throw new Error('任务超时');
    } catch (error) {
        console.error('❌ Qwen-Image-Edit 失败:', error.response?.data || error.message);
        throw error;
    }
}

/**
 * 使用Doubao-Seedream-4.5进行图片编辑（豆包/火山引擎）
 */
async function editWithDoubao(imageBase64, editPrompt) {
    try {
        console.log('🎨 尝试使用Doubao-Seedream-4.5进行图片编辑...');
        console.log('📝 编辑指令:', editPrompt.substring(0, 100) + '...');
        
        const response = await axios.post(
            'https://ark.cn-beijing.volces.com/api/v3/images/generations',
            {
                model: 'doubao-seedream-4-5-251128',
                prompt: editPrompt,
                image: `data:image/jpeg;base64,${imageBase64}`,  // base64格式
                size: '2048x2048',
                response_format: 'b64_json',
                watermark: false
            },
            {
                headers: {
                    'Authorization': `Bearer ${DOUBAO_API_KEY}`,
                    'Content-Type': 'application/json'
                },
                timeout: 120000  // 120秒超时
            }
        );

        console.log('📊 Doubao响应:', JSON.stringify(response.data).substring(0, 200));

        if (response.data && response.data.data && response.data.data[0]) {
            const imageData = response.data.data[0].b64_json;
            if (imageData) {
                console.log('✅ Doubao-Seedream 编辑成功');
                return Buffer.from(imageData, 'base64');
            }
        }

        throw new Error('未返回图片数据: ' + JSON.stringify(response.data));
    } catch (error) {
        console.error('❌ Doubao-Seedream 失败:', error.response?.data || error.message);
        throw error;
    }
}

/**
 * 智能图片编辑（自动尝试多个模型）
 * 流程：AI风格转换 → Sharp添加字幕
 */
async function smartEditImage(imageLocalPath, styleAnalysis, subtitles) {
    const sharp = require('sharp');
    const path = require('path');
    const { createSubtitleSVG } = require('./imageProcessor');
    
    // 读取图片并调整大小（AI模型限制2048x2048）
    const metadata = await sharp(imageLocalPath).metadata();
    const { width, height } = metadata;
    
    console.log(`📐 原图尺寸: ${width}x${height}`);
    
    let imageBuffer;
    let needResize = false;
    
    // 如果图片超过2048x2048，需要缩放
    if (width > 2048 || height > 2048) {
        console.log('⚠️ 图片尺寸超过AI模型限制，正在调整...');
        needResize = true;
        
        // 计算新尺寸（保持宽高比）
        let newWidth = width;
        let newHeight = height;
        
        if (width > height) {
            newWidth = Math.min(width, 2048);
            newHeight = Math.floor((newWidth / width) * height);
        } else {
            newHeight = Math.min(height, 2048);
            newWidth = Math.floor((newHeight / height) * width);
        }
        
        console.log(`  调整为: ${newWidth}x${newHeight}`);
        
        imageBuffer = await sharp(imageLocalPath)
            .resize(newWidth, newHeight, { fit: 'inside' })
            .jpeg({ quality: 90 })
            .toBuffer();
    } else {
        imageBuffer = fs.readFileSync(imageLocalPath);
    }
    
    const imageBase64 = imageBuffer.toString('base64');
    console.log(`📸 图片已准备好（${needResize ? '已缩放' : '原尺寸'}）`);
    
    // 构建编辑提示词（仅用于风格转换，不包括字幕）
    const editPrompt = buildEditPrompt(styleAnalysis);
    
    console.log('🎬 AI图片编辑流程开始...');
    console.log('  Step 2.1: AI风格转换');
    console.log('  Step 2.2: Sharp添加字幕');
    
    // 按优先级尝试不同的AI模型进行风格转换
    const models = [
        { name: 'Doubao-Seedream-4.5', func: editWithDoubao },  // 优先：火山引擎，速度快
        { name: 'Qwen-Image-Edit', func: editWithQwen },        // 备用：魔搭
    ];
    
    let aiEditedBuffer = null;
    let usedModel = null;
    
    for (const model of models) {
        try {
            console.log(`\n🔄 尝试${model.name}进行风格转换...`);
            aiEditedBuffer = await model.func(imageBase64, editPrompt);
            usedModel = model.name;
            console.log(`✅ ${model.name}风格转换成功`);
            break;
        } catch (error) {
            console.log(`⚠️ ${model.name}失败: ${error.message.substring(0, 100)}`);
            continue;
        }
    }
    
    // 如果AI编辑失败，返回null使用完整的本地处理
    if (!aiEditedBuffer) {
        console.log('⚠️ 所有AI模型都失败，将使用本地Sharp完整处理');
        return null;
    }
    
    // AI编辑成功，使用Sharp添加字幕
    try {
        console.log('📝 Step 2.2: 使用Sharp添加拉伸式字幕...');
        
        // 保存AI编辑后的临时图片
        const tempPath = path.join(path.dirname(imageLocalPath), `temp_${Date.now()}.jpg`);
        fs.writeFileSync(tempPath, aiEditedBuffer);
        
        // 获取图片尺寸
        const metadata = await sharp(tempPath).metadata();
        const { width, height } = metadata;
        
        // 创建字幕区域（使用Sharp处理）
        const extendHeight = Math.floor(height * 0.35);
        
        // 创建"拉伸式字幕图"效果 - 图片底部垂直拉伸
        console.log('🎨 创建拉伸式字幕背景...');
        
        // 1. 提取图片底部一小条（约5-10px）
        const stripHeight = 5;
        const bottomThinStrip = await sharp(tempPath)
            .extract({ 
                left: 0, 
                top: height - stripHeight, 
                width: width, 
                height: stripHeight 
            })
            .toBuffer();
        
        // 2. 创建拉伸条带图像（重复这一小条填满整个字幕区域）
        // 每个条带高度约为字幕行高
        const numStrips = subtitles.length || 6;
        const stripHeightExtended = Math.floor(extendHeight / numStrips);
        
        // 创建拉伸背景（垂直重复底部条带）
        const stretchedBg = await sharp(bottomThinStrip)
            .resize(width, extendHeight, { 
                fit: 'fill',  // 拉伸填充
                kernel: 'nearest'  // 使用最近邻插值，保持条带感
            })
            // 不降低亮度，保持原始延伸效果
            .toBuffer();

        // 3. 扩展图片底部
        let finalImage = sharp(tempPath)
            .extend({
                bottom: extendHeight,
                background: { r: 0, g: 0, b: 0, alpha: 1 }
            });

        // 4. 合成拉伸背景（完全不透明，完整显示图片延伸）
        finalImage = finalImage.composite([{
            input: stretchedBg,
            gravity: 'south',
            blend: 'over'
        }]);

        // 5. 完全不添加黑色遮罩，让图片延伸效果完全可见
        // 字幕有黑色描边（stroke-width: 3px），在任何背景上都清晰
        
        console.log('✅ 拉伸式字幕背景创建完成（图片完全延伸，无遮罩）');

        // 创建并添加字幕
        const subtitleSVG = createSubtitleSVG(width, height, subtitles);
        finalImage = finalImage.composite([{
            input: Buffer.from(subtitleSVG),
            gravity: 'south'
        }]);

        const finalBuffer = await finalImage.jpeg({ quality: 95 }).toBuffer();
        
        // 删除临时文件
        fs.unlinkSync(tempPath);
        
        console.log('✅ 字幕添加完成');
        console.log(`🎉 完整流程完成（AI: ${usedModel} + Sharp字幕）`);
        
        return finalBuffer;
    } catch (error) {
        console.error('❌ 添加字幕失败:', error.message);
        throw error;
    }
}

/**
 * 构建图片编辑提示词（精简版，<1024字符）
 * 核心：只换"皮肤"不动"骨架"
 */
function buildEditPrompt(styleAnalysis) {
    const {
        color_tone = '',
        filter_effect = '',
        movie_emotion = ''
    } = styleAnalysis;
    
    // 精简但有效的prompt（控制在600字符以内）
    let prompt = `Apply ${color_tone} color grading and ${movie_emotion} cinematic atmosphere to this image. `;
    prompt += `${filter_effect}. `;
    prompt += `CRITICAL: Keep all objects (statues, boats, buildings, people, vehicles, etc.) in exact same positions. `;
    prompt += `NO adding new elements. NO removing existing elements. `;
    prompt += `ONLY change colors, lighting, and artistic style. `;
    prompt += `Preserve all content and composition.`;
    
    const promptLength = prompt.length;
    console.log(`📝 AI编辑提示词（${promptLength}字符）:`, prompt);
    
    if (promptLength > 1024) {
        console.warn('⚠️ Prompt超过1024字符，进一步精简...');
        // 如果还是太长，使用最精简版本
        prompt = `Apply ${color_tone} and cinematic style. Keep all objects unchanged. NO add/remove elements. Only change colors and lighting.`;
    }
    
    return prompt;
}

module.exports = {
    smartEditImage,
    editWithStep1x,
    editWithQwen,
    editWithDoubao
};
