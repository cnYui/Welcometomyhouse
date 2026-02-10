const axios = require('axios');
const fs = require('fs');

const MODELSCOPE_TOKEN = process.env.MODELSCOPE_TOKEN;
const BASE_URL = 'https://api-inference.modelscope.cn';

/**
 * 调用 Qwen-Image-Edit-2511 生成电影感大片
 * 包含滤镜渲染和字幕添加
 */
async function generateMoviePoster(imageLocalPath, editPrompt, subtitles) {
    try {
        // 构建完整的编辑提示词
        const fullPrompt = `${editPrompt}

在图片底部添加电影感字幕效果:
- 将图片底部三分之一区域进行垂直拉伸,形成多个水平条带
- 在拉伸区域中心添加以下字幕: "${subtitles.join(' ')}"
- 字幕使用白色粗体字,带黑色描边
- 整体呈现电影美学感,怀旧色调`;

        console.log(`📸 准备处理图片: ${imageLocalPath}`);

        // 方案:暂时使用示例图片URL测试功能
        // TODO: 后续需要实现图片上传到图床或使用其他方案
        const testImageUrl = 'https://modelscope.oss-cn-beijing.aliyuncs.com/Dog.png';
        
        console.log(`⚠️ 当前使用示例图片URL进行测试`);
        console.log(`💡 提示: 未来版本将支持本地图片上传`);

        // 提交异步任务
        const submitResponse = await axios.post(
            `${BASE_URL}/v1/images/generations`,
            {
                model: 'Qwen/Qwen-Image-Edit-2511',
                prompt: fullPrompt,
                image_url: [testImageUrl]
            },
            {
                headers: {
                    'Authorization': `Bearer ${MODELSCOPE_TOKEN}`,
                    'Content-Type': 'application/json',
                    'X-ModelScope-Async-Mode': 'true'
                }
            }
        );

        const taskId = submitResponse.data.task_id;
        console.log(`📝 图片生成任务已提交: ${taskId}`);

        // 轮询检查任务状态
        let attempts = 0;
        const maxAttempts = 60; // 最多等待5分钟

        while (attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 5000)); // 等待5秒

            const statusResponse = await axios.get(
                `${BASE_URL}/v1/tasks/${taskId}`,
                {
                    headers: {
                        'Authorization': `Bearer ${MODELSCOPE_TOKEN}`,
                        'X-ModelScope-Task-Type': 'image_generation'
                    }
                }
            );

            const status = statusResponse.data.task_status;
            console.log(`🔄 任务状态: ${status} (${attempts + 1}/${maxAttempts})`);

            if (status === 'SUCCEED') {
                const imageUrl = statusResponse.data.output_images[0];
                console.log('✅ 图片生成成功');
                return imageUrl;
            } else if (status === 'FAILED') {
                // 输出详细的失败信息
                const errorMsg = statusResponse.data.message || statusResponse.data.error || '未知错误';
                console.error('❌ 图片生成失败详情:', JSON.stringify(statusResponse.data, null, 2));
                throw new Error('图片生成失败: ' + errorMsg);
            }

            attempts++;
        }

        throw new Error('图片生成超时');
    } catch (error) {
        console.error('❌ Qwen-Image-Edit-2511 调用失败:', error.response?.data || error.message);
        throw new Error('电影大片生成失败');
    }
}

/**
 * 下载生成的图片到本地
 */
async function downloadImage(imageUrl, savePath) {
    try {
        const response = await axios.get(imageUrl, {
            responseType: 'arraybuffer'
        });

        fs.writeFileSync(savePath, response.data);
        console.log(`💾 图片已保存: ${savePath}`);
        return savePath;
    } catch (error) {
        console.error('❌ 图片下载失败:', error.message);
        throw new Error('图片下载失败');
    }
}

module.exports = {
    generateMoviePoster,
    downloadImage
};
