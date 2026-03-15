const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');

// 豆包API配置
// API Key实际上是端点ID，用于访问特定的模型端点
const DOUBAO_ENDPOINT_ID = process.env.DOUBAO_API_KEY || 'fb606372-94f8-4ee4-b320-c0ddfdf033c7';
const BASE_URL = 'https://ark.cn-beijing.volces.com/api/v3';

/**
 * 调用豆包多模态推理大模型
 * 结合用户图片和文字，分析影视风格，生成金句
 */
async function analyzeMovieStyle(userRecord, movieName, imageBase64) {
    try {
        console.log('🤖 使用豆包多模态模型分析...');
        console.log('📍 端点ID:', DOUBAO_ENDPOINT_ID);
        
        // 构建消息内容（包含图片和文字）
        const userContent = [
            {
                type: 'text',
                text: `请结合这张用户上传的图片和以下信息，分析影视作品《${movieName}》的风格特点，并生成适合的金句字幕。

用户记录信息：
- 地点：${userRecord.location_name}
- 文字描述：${userRecord.description || '无'}
- 心情：${userRecord.mood}
- 心情感想：${userRecord.mood_detail || '无'}
- 时间：${userRecord.visit_time}

重要要求：
1. 深入分析《${movieName}》的经典台词风格
   - 分析其独特的语言风格、句式结构、意境表达
2. 找出用户图片中的具体事物（建筑、雕像、船、人物、雪、灯光等）
3. 深度结合用户的原始记录内容：
   - 用户的文字描述："${userRecord.description || '无'}"
   - 用户的心情感想："${userRecord.mood_detail || '无'}"
   - 用户选择的心情：${userRecord.mood}
   - 把这些内容融入金句创作中
4. 模仿该影视作品的经典台词进行创意仿写：
   - 结合图片中的具体事物（如《重庆森林》的"罐头" → 图中的"雕像"）
   - 结合用户的地点和心情（如用户说"早起看雪" → "雪是某种等待的托印"）
   - 结合用户的感想（如用户说"恰同学少年" → 融入青春意境）
5. 生成4-6句仿写金句（不要标点符号）
   - 字数要有变化：有长句（8-12字），有短句（4-6字）
   - 避免每句都7-8字（太像古诗）
   - 营造节奏感和层次感
6. 金句要同时体现：影视风格 + 用户记录内容 + 图片具体事物
7. 【重要】确保金句符合科学事实和真实性：
   - 不要出现明显的事实性错误
   - 例如："南京是读不完的长安"是错误的（南京≠长安）
   - 可以用比喻但要合理（如"雪像记忆"可以，"雪是金子"不行）
8. 分析图片色彩、光线、构图，生成滤镜建议

直接返回JSON格式（不要markdown代码块）：
{
  "movie_style": "影视风格描述",
  "movie_emotion": "电影情感基调（如：温馨、忧郁、激昂、平静等）",
  "color_tone": "主色调（如：暖黄色、冷蓝色、黑白灰、水墨绿、复古棕等）",
  "color_rgb": "主色调RGB值（如：[255,200,150]表示暖黄）",
  "filter_effect": "滤镜效果描述",
  "subtitles": ["金句1不要标点", "金句2不要标点", "金句3不要标点"],
  "voice_emotion": "适合的语音情绪（如：高兴、悲伤、平静等）"
}`
            }
        ];
        
        // 如果有图片，添加图片内容
        if (imageBase64) {
            userContent.unshift({
                type: 'image_url',
                image_url: {
                    url: `data:image/jpeg;base64,${imageBase64}`
                }
            });
        }
        
        const response = await axios.post(
            `${BASE_URL}/chat/completions`,
            {
                model: DOUBAO_ENDPOINT_ID,  // 使用端点ID作为model参数
                messages: [
                    {
                        role: 'user',
                        content: userContent
                    }
                ],
                temperature: 0.7
            },
            {
                headers: {
                    'Authorization': `Bearer ${DOUBAO_ENDPOINT_ID}`,
                    'Content-Type': 'application/json'
                },
                timeout: 60000  // 60秒超时
            }
        );

        const message = response.data.choices[0].message;
        const content = message.content;
        
        console.log('📝 模型输出:', content);
        
        // 尝试解析JSON
        try {
            // 移除可能的markdown代码块标记
            let jsonStr = content.trim();
            if (jsonStr.startsWith('```json')) {
                jsonStr = jsonStr.replace(/```json\s*/, '').replace(/```\s*$/, '');
            } else if (jsonStr.startsWith('```')) {
                jsonStr = jsonStr.replace(/```\s*/, '').replace(/```\s*$/, '');
            }
            
            const result = JSON.parse(jsonStr);
            console.log('✅ 分析结果解析成功');
            return result;
        } catch (e) {
            console.log('⚠️ JSON解析失败，使用默认格式');
            // 如果不是JSON,手动提取信息
            return {
                movie_style: movieName,
                movie_emotion: '平静',
                color_tone: '电影感色调',
                filter_effect: '电影质感滤镜',
                subtitles: [userRecord.mood_detail || userRecord.description],
                voice_emotion: userRecord.mood,
                edit_prompt: content
            };
        }
    } catch (error) {
        console.error('❌ 豆包 API 调用失败:', error.response?.data || error.message);
        throw new Error('影视风格分析失败: ' + (error.response?.data?.error?.message || error.message));
    }
}

/**
 * 调用豆包语音识别
 * 将用户语音转换为文字
 */
async function transcribeAudio(audioFilePath) {
    try {
        const formData = new FormData();
        formData.append('model', 'doubao-asr');
        formData.append('response_format', 'json');
        formData.append('file', fs.createReadStream(audioFilePath));

        const response = await axios.post(
            `${BASE_URL}/audio/transcriptions`,
            formData,
            {
                headers: {
                    'Authorization': `Bearer ${DOUBAO_API_KEY}`,
                    ...formData.getHeaders()
                }
            }
        );

        return response.data.text;
    } catch (error) {
        console.error('❌ 豆包语音识别调用失败:', error.response?.data || error.message);
        throw new Error('语音识别失败');
    }
}

/**
 * 调用豆包语音合成
 * 根据电影情绪基调和用户心情生成对应语音
 * 优先使用电影情绪基调
 */
async function generateSpeech(text, emotion = '高兴', movieEmotion = null) {
    try {
        // 优先使用电影情绪基调，如果没有则使用用户心情
        const targetEmotion = movieEmotion || emotion;
        
        console.log(`🎤 生成语音 - 目标情绪: ${targetEmotion} (电影基调: ${movieEmotion || '无'}, 用户心情: ${emotion})`);
        
        // 扩展的情绪映射表（支持更多电影基调）
        const emotionMap = {
            // 积极情绪
            '开心': { voice: 'zh_female_qingxin', emotion: '高兴' },
            '高兴': { voice: 'zh_female_qingxin', emotion: '非常高兴' },
            '兴奋': { voice: 'zh_female_huoli', emotion: '兴奋' },
            '激动': { voice: 'zh_female_huoli', emotion: '兴奋' },
            '激昂': { voice: 'zh_female_huoli', emotion: '兴奋' },
            '欢快': { voice: 'zh_female_qingxin', emotion: '高兴' },
            
            // 消极情绪  
            '悲伤': { voice: 'zh_female_wenrou', emotion: '悲伤' },
            '难过': { voice: 'zh_female_wenrou', emotion: '悲伤' },
            '忧郁': { voice: 'zh_female_wenrou', emotion: '悲伤' },
            '失落': { voice: 'zh_female_wenrou', emotion: '悲伤' },
            '孤独': { voice: 'zh_female_wenrou', emotion: '悲伤' },
            
            // 中性情绪
            '平静': { voice: 'zh_female_tianmei', emotion: '' },
            '温柔': { voice: 'zh_female_wenrou', emotion: '' },
            '温馨': { voice: 'zh_female_wenrou', emotion: '' },
            '思考': { voice: 'zh_female_tianmei', emotion: '' },
            
            // 其他情绪
            '生气': { voice: 'zh_female_ganlian', emotion: '生气' },
            '惊讶': { voice: 'zh_female_jiling', emotion: '惊讶' },
            '浪漫': { voice: 'zh_female_wenrou', emotion: '' },
            '感动': { voice: 'zh_female_wenrou', emotion: '悲伤' }
        };

        // 尝试从目标情绪中匹配最合适的配置
        let config = null;
        for (const [key, value] of Object.entries(emotionMap)) {
            if (targetEmotion.includes(key)) {
                config = value;
                break;
            }
        }
        
        // 如果没有匹配到，使用默认配置
        if (!config) {
            config = { voice: 'zh_female_tianmei', emotion: '' };
        }
        
        console.log(`  使用音色: ${config.voice}, 情绪: ${config.emotion || '自然'}`);

        const requestData = {
            model: 'doubao-tts',
            input: text,
            voice: config.voice,
            response_format: 'mp3'
        };

        // 如果有情绪标签,添加到请求中
        if (config.emotion) {
            requestData.voice_label = {
                emotion: config.emotion
            };
        }

        const response = await axios.post(
            `${BASE_URL}/audio/speech`,
            requestData,
            {
                headers: {
                    'Authorization': `Bearer ${DOUBAO_API_KEY}`,
                    'Content-Type': 'application/json'
                },
                responseType: 'arraybuffer'
            }
        );

        console.log('✅ 语音生成完成');
        return response.data;
    } catch (error) {
        console.error('❌ 豆包语音合成调用失败:', error.response?.data || error.message);
        throw new Error('语音合成失败');
    }
}

module.exports = {
    analyzeMovieStyle,
    transcribeAudio,
    generateSpeech
};
