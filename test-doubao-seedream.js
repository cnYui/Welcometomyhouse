/**
 * 豆包Seedream API连接测试
 * 
 * 用途：测试豆包Seedream 4.5图片生成API的连接情况
 * API Key: fb606372-94f8-4ee4-b320-c0ddfdf033c7
 */

const axios = require('./src/backend/node_modules/axios');
const fs = require('fs');
const path = require('path');

// API配置
const API_KEY = 'fb606372-94f8-4ee4-b320-c0ddfdf033c7';
const BASE_URL = 'https://ark.cn-beijing.volces.com/api/v3';
const MODEL_ID = 'doubao-seedream-4-5-251128';  // Seedream 4.5模型ID

console.log('='.repeat(60));
console.log('豆包Seedream API连接测试');
console.log('='.repeat(60));
console.log(`API Key: ${API_KEY}`);
console.log(`Base URL: ${BASE_URL}`);
console.log(`Model ID: ${MODEL_ID}`);
console.log('='.repeat(60));

/**
 * 测试1: 文生图（纯文本生成图片）
 */
async function test1_TextToImage() {
    console.log('\n【测试1】文生图 - 纯文本生成图片');
    console.log('-'.repeat(60));
    
    try {
        const prompt = '一只可爱的橘猫坐在窗台上，阳光洒在它身上，温暖的午后氛围';
        console.log(`提示词: ${prompt}`);
        console.log('发送请求...');
        
        const response = await axios.post(
            `${BASE_URL}/images/generations`,
            {
                model: MODEL_ID,
                prompt: prompt,
                size: '2K',
                response_format: 'url',
                watermark: false
            },
            {
                headers: {
                    'Authorization': `Bearer ${API_KEY}`,
                    'Content-Type': 'application/json'
                },
                timeout: 120000  // 120秒超时
            }
        );
        
        console.log('✅ 请求成功！');
        console.log('响应数据:', JSON.stringify(response.data, null, 2));
        
        if (response.data.data && response.data.data[0]) {
            const imageUrl = response.data.data[0].url;
            console.log(`\n生成的图片URL: ${imageUrl}`);
            console.log(`图片尺寸: ${response.data.data[0].size || '未知'}`);
        }
        
        return true;
    } catch (error) {
        console.error('❌ 请求失败！');
        if (error.response) {
            console.error('错误状态码:', error.response.status);
            console.error('错误信息:', JSON.stringify(error.response.data, null, 2));
        } else {
            console.error('错误信息:', error.message);
        }
        return false;
    }
}

/**
 * 测试2: 图生图（基于参考图生成）
 */
async function test2_ImageToImage() {
    console.log('\n【测试2】图生图 - 基于参考图生成');
    console.log('-'.repeat(60));
    
    try {
        // 使用一个公开的测试图片URL
        const imageUrl = 'https://ark-project.tos-cn-beijing.volces.com/doc_image/seedream4_5_imageToimage.png';
        const prompt = '将这张图片转换为水彩画风格，保持主体不变，增加艺术感';
        
        console.log(`参考图URL: ${imageUrl}`);
        console.log(`提示词: ${prompt}`);
        console.log('发送请求...');
        
        const response = await axios.post(
            `${BASE_URL}/images/generations`,
            {
                model: MODEL_ID,
                prompt: prompt,
                image: imageUrl,
                size: '2K',
                response_format: 'url',
                watermark: false
            },
            {
                headers: {
                    'Authorization': `Bearer ${API_KEY}`,
                    'Content-Type': 'application/json'
                },
                timeout: 120000
            }
        );
        
        console.log('✅ 请求成功！');
        console.log('响应数据:', JSON.stringify(response.data, null, 2));
        
        if (response.data.data && response.data.data[0]) {
            const imageUrl = response.data.data[0].url;
            console.log(`\n生成的图片URL: ${imageUrl}`);
            console.log(`图片尺寸: ${response.data.data[0].size || '未知'}`);
        }
        
        return true;
    } catch (error) {
        console.error('❌ 请求失败！');
        if (error.response) {
            console.error('错误状态码:', error.response.status);
            console.error('错误信息:', JSON.stringify(error.response.data, null, 2));
        } else {
            console.error('错误信息:', error.message);
        }
        return false;
    }
}

/**
 * 测试3: 使用本地图片（Base64编码）
 */
async function test3_LocalImageToImage() {
    console.log('\n【测试3】本地图片生图 - 使用Base64编码');
    console.log('-'.repeat(60));
    
    try {
        // 检查是否有本地测试图片
        const testImagePath = path.join(__dirname, 'uploads');
        
        if (!fs.existsSync(testImagePath)) {
            console.log('⚠️ 跳过测试：未找到uploads目录');
            return null;
        }
        
        // 查找第一个jpg或png文件
        const files = fs.readdirSync(testImagePath);
        const imageFile = files.find(f => /\.(jpg|jpeg|png)$/i.test(f));
        
        if (!imageFile) {
            console.log('⚠️ 跳过测试：uploads目录中没有图片文件');
            return null;
        }
        
        const imagePath = path.join(testImagePath, imageFile);
        console.log(`使用本地图片: ${imagePath}`);
        
        // 读取图片并转换为base64
        const imageBuffer = fs.readFileSync(imagePath);
        const imageBase64 = imageBuffer.toString('base64');
        const imageExt = path.extname(imageFile).substring(1).toLowerCase();
        const base64Image = `data:image/${imageExt};base64,${imageBase64}`;
        
        console.log(`图片大小: ${(imageBuffer.length / 1024).toFixed(2)} KB`);
        console.log(`图片格式: ${imageExt}`);
        
        const prompt = '将这张图片转换为电影海报风格，增强色彩对比度，添加电影感';
        console.log(`提示词: ${prompt}`);
        console.log('发送请求...');
        
        const response = await axios.post(
            `${BASE_URL}/images/generations`,
            {
                model: MODEL_ID,
                prompt: prompt,
                image: base64Image,
                size: '2K',
                response_format: 'url',
                watermark: false
            },
            {
                headers: {
                    'Authorization': `Bearer ${API_KEY}`,
                    'Content-Type': 'application/json'
                },
                timeout: 120000
            }
        );
        
        console.log('✅ 请求成功！');
        console.log('响应数据:', JSON.stringify(response.data, null, 2));
        
        if (response.data.data && response.data.data[0]) {
            const imageUrl = response.data.data[0].url;
            console.log(`\n生成的图片URL: ${imageUrl}`);
            console.log(`图片尺寸: ${response.data.data[0].size || '未知'}`);
        }
        
        return true;
    } catch (error) {
        console.error('❌ 请求失败！');
        if (error.response) {
            console.error('错误状态码:', error.response.status);
            console.error('错误信息:', JSON.stringify(error.response.data, null, 2));
        } else {
            console.error('错误信息:', error.message);
        }
        return false;
    }
}

/**
 * 测试4: 验证API Key和权限
 */
async function test4_ValidateAPIKey() {
    console.log('\n【测试4】验证API Key和权限');
    console.log('-'.repeat(60));
    
    try {
        console.log('发送简单请求验证API Key...');
        
        const response = await axios.post(
            `${BASE_URL}/images/generations`,
            {
                model: MODEL_ID,
                prompt: '测试',
                size: '2K',
                response_format: 'url',
                watermark: false
            },
            {
                headers: {
                    'Authorization': `Bearer ${API_KEY}`,
                    'Content-Type': 'application/json'
                },
                timeout: 120000
            }
        );
        
        console.log('✅ API Key有效！');
        console.log('✅ 有权限访问Seedream模型');
        return true;
    } catch (error) {
        console.error('❌ 验证失败！');
        if (error.response) {
            const status = error.response.status;
            const data = error.response.data;
            
            console.error('错误状态码:', status);
            console.error('错误信息:', JSON.stringify(data, null, 2));
            
            if (status === 401) {
                console.error('\n可能的原因：');
                console.error('1. API Key无效或已过期');
                console.error('2. API Key格式不正确');
            } else if (status === 403) {
                console.error('\n可能的原因：');
                console.error('1. 没有权限访问该模型');
                console.error('2. 模型未开通');
                console.error('3. API Key没有图片生成权限');
            } else if (status === 404) {
                console.error('\n可能的原因：');
                console.error('1. 模型ID不正确');
                console.error('2. 端点URL不正确');
            }
        } else {
            console.error('错误信息:', error.message);
        }
        return false;
    }
}

/**
 * 主测试函数
 */
async function runTests() {
    console.log('\n开始测试...\n');
    
    const results = {
        test1: null,
        test2: null,
        test3: null,
        test4: null
    };
    
    // 先验证API Key
    results.test4 = await test4_ValidateAPIKey();
    
    if (!results.test4) {
        console.log('\n❌ API Key验证失败，跳过其他测试');
        console.log('\n请检查：');
        console.log('1. API Key是否正确');
        console.log('2. 是否已在火山引擎控制台开通Seedream模型');
        console.log('3. API Key是否有图片生成权限');
        console.log('\n控制台地址：https://console.volcengine.com/ark/');
        return;
    }
    
    // 运行其他测试
    results.test1 = await test1_TextToImage();
    await new Promise(resolve => setTimeout(resolve, 2000)); // 等待2秒
    
    results.test2 = await test2_ImageToImage();
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    results.test3 = await test3_LocalImageToImage();
    
    // 输出测试总结
    console.log('\n' + '='.repeat(60));
    console.log('测试总结');
    console.log('='.repeat(60));
    console.log(`测试1 (文生图): ${results.test1 ? '✅ 通过' : '❌ 失败'}`);
    console.log(`测试2 (图生图-URL): ${results.test2 ? '✅ 通过' : '❌ 失败'}`);
    console.log(`测试3 (图生图-Base64): ${results.test3 === null ? '⚠️ 跳过' : results.test3 ? '✅ 通过' : '❌ 失败'}`);
    console.log(`测试4 (API Key验证): ${results.test4 ? '✅ 通过' : '❌ 失败'}`);
    
    const passedTests = Object.values(results).filter(r => r === true).length;
    const totalTests = Object.values(results).filter(r => r !== null).length;
    
    console.log(`\n通过率: ${passedTests}/${totalTests}`);
    console.log('='.repeat(60));
}

// 运行测试
runTests().catch(error => {
    console.error('\n测试过程中发生错误:', error);
    process.exit(1);
});
