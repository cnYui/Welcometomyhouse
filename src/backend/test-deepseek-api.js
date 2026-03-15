require('dotenv').config();
const { callDeepSeek } = require('./services/deepseek');

async function testDeepSeekAPI() {
    console.log('\n=== 测试 DeepSeek API ===\n');
    console.log('API Key:', process.env.DEEPSEEK_API_KEY ? `${process.env.DEEPSEEK_API_KEY.substring(0, 10)}...` : '未设置');
    console.log('API Endpoint:', process.env.DEEPSEEK_API_ENDPOINT || 'https://api.deepseek.com/v1');
    console.log('Model:', process.env.DEEPSEEK_MODEL || 'deepseek-chat');
    console.log('');
    
    try {
        const systemPrompt = '你是一个友好的助手。';
        const userPrompt = '请用一句话介绍南京。';
        
        console.log('📤 发送测试请求...');
        const result = await callDeepSeek(systemPrompt, userPrompt, {
            temperature: 0.7,
            max_tokens: 100
        });
        
        console.log('✅ API 调用成功!');
        console.log('📥 返回结果:', result);
        console.log('');
        
    } catch (error) {
        console.error('❌ API 调用失败:', error.message);
        console.error('详细错误:', error);
        console.log('');
    }
}

testDeepSeekAPI();
