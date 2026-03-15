const axios = require('axios');

const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;
const DEEPSEEK_API_ENDPOINT = process.env.DEEPSEEK_API_ENDPOINT || 'https://api.deepseek.com/v1';
const DEEPSEEK_MODEL = process.env.DEEPSEEK_MODEL || 'deepseek-chat';

/**
 * 调用 DeepSeek API
 * @param {string} systemPrompt - 系统提示词
 * @param {string} userPrompt - 用户提示词
 * @param {object} options - 额外选项（temperature, max_tokens等）
 * @returns {Promise<string>} - AI 生成的内容
 */
async function callDeepSeek(systemPrompt, userPrompt, options = {}) {
    try {
        const response = await axios.post(
            `${DEEPSEEK_API_ENDPOINT}/chat/completions`,
            {
                model: DEEPSEEK_MODEL,
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: userPrompt }
                ],
                ...options
            },
            {
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${DEEPSEEK_API_KEY}`
                }
            }
        );

        const content = response.data.choices[0]?.message?.content?.trim() || '';
        return content;
    } catch (error) {
        console.error('❌ DeepSeek API 调用失败:', error.response?.data || error.message);
        throw new Error('DeepSeek API 调用失败: ' + (error.response?.data?.error?.message || error.message));
    }
}

/**
 * 生成旅行日记
 * @param {Array} memories - 用户记忆列表
 * @param {Array} visitedPlaces - 游览的景点列表 [{location, description}, ...]
 * @param {string} destination - 目的地
 * @param {number} day - 第几天
 * @returns {Promise<string>} - 生成的日记内容
 */
async function generateTravelDiary(memories, visitedPlaces, destination, day) {
    try {
        console.log(`📝 开始生成第${day}天的旅行日记...`);
        
        // 格式化记忆
        const memoriesText = memories && memories.length > 0 
            ? memories.map(m => `${m.category || m.title}: ${m.content}`).join('\n')
            : '';
        
        // 格式化景点
        const placesText = visitedPlaces && visitedPlaces.length > 0
            ? visitedPlaces.map(p => `${p.location}：${p.description}`).join('\n')
            : '';
        
        // 获取当前日期
        const today = new Date();
        const dateStr = today.toLocaleDateString('zh-CN', { 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric', 
            weekday: 'long' 
        });

        const userPrompt = `你是一个旅行日记作家。请根据以下信息，以第一人称撰写一篇旅游笔记。

【今天的日期】
${dateStr}

【我的记忆和经历】
${memoriesText || '暂无'}

【今日游览的景点】
${placesText || '暂无'}

【目的地】
${destination}

【旅行天数】
第${day}天

【写作要求】
1. 字数：200-300字
2. 以第一人称"我"的视角撰写
3. 结合我的过往经历和性格特点
4. 描述今天游览的景点和感受
5. 语言自然、真实，像是我本人写的日记
6. 可以加入一些个人感悟和情感
7. 不要使用过于华丽的辞藻，保持真实感

请直接输出日记内容，不要有任何其他文字：`;

        const systemPrompt = '你是一个旅行日记作家，擅长以第一人称撰写真实、自然的旅游笔记。';

        const diaryContent = await callDeepSeek(systemPrompt, userPrompt, {
            temperature: 0.8,
            max_tokens: 800
        });

        console.log(`✅ 第${day}天日记生成成功，长度: ${diaryContent.length} 字`);
        return diaryContent;
        
    } catch (error) {
        console.error('❌ 生成旅行日记失败:', error);
        
        // 返回兜底模板
        const fallbackContent = `【第${day}天】今天在${destination}旅行，游览了${visitedPlaces.map(p => p.location).join('、')}。每个地方都给我留下了深刻的印象，感受到了这座城市独特的魅力。期待明天的旅程！`;
        console.log('⚠️ 使用兜底模板');
        return fallbackContent;
    }
}

/**
 * 生成最后一天的旅行日记
 * @param {Array} memories - 用户记忆列表
 * @param {Array} visitedPlaces - 游览的景点列表
 * @param {string} destination - 目的地
 * @param {number} day - 第几天
 * @param {number} totalDays - 总天数
 * @returns {Promise<string>} - 生成的日记内容
 */
async function generateFinalDayDiary(memories, visitedPlaces, destination, day, totalDays) {
    try {
        console.log(`📝 开始生成最后一天（第${day}天）的旅行日记...`);
        
        const memoriesText = memories && memories.length > 0 
            ? memories.map(m => `${m.category || m.title}: ${m.content}`).join('\n')
            : '';
        
        const placesText = visitedPlaces && visitedPlaces.length > 0
            ? visitedPlaces.map(p => `${p.location}：${p.description}`).join('\n')
            : '';
        
        const today = new Date();
        const dateStr = today.toLocaleDateString('zh-CN', { 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric', 
            weekday: 'long' 
        });

        const userPrompt = `你是一个旅行日记作家。请根据以下信息，以第一人称撰写一篇旅游笔记。

【今天的日期】
${dateStr}

【我的记忆和经历】
${memoriesText || '暂无'}

【今日游览的景点】
${placesText || '暂无'}

【目的地】
${destination}

【旅行天数】
第${day}天（共${totalDays}天，今天是最后一天）

【写作要求】
1. 字数：200-300字
2. 以第一人称"我"的视角撰写
3. 这是旅行的最后一天，要有总结和回顾的感觉
4. 描述今天游览的景点和感受
5. 可以回顾整个旅程的收获和感悟
6. 表达对这次旅行的不舍和期待下次再来
7. 语言自然、真实，像是我本人写的日记
8. 不要使用过于华丽的辞藻，保持真实感

请直接输出日记内容，不要有任何其他文字：`;

        const systemPrompt = '你是一个旅行日记作家，擅长以第一人称撰写真实、自然的旅游笔记。';

        const diaryContent = await callDeepSeek(systemPrompt, userPrompt, {
            temperature: 0.8,
            max_tokens: 800
        });

        console.log(`✅ 最后一天日记生成成功，长度: ${diaryContent.length} 字`);
        return diaryContent;
        
    } catch (error) {
        console.error('❌ 生成最后一天日记失败:', error);
        
        const fallbackContent = `【第${day}天】今天是在${destination}旅行的最后一天，游览了${visitedPlaces.map(p => p.location).join('、')}。这次旅行让我印象深刻，收获了很多美好的回忆。期待下次再来！`;
        console.log('⚠️ 使用兜底模板');
        return fallbackContent;
    }
}

/**
 * 分类记忆（多个分类）
 * @param {string} content - 用户输入的记忆内容
 * @returns {Promise<Array>} - 分类后的记忆列表
 */
async function classifyMemory(content) {
    try {
        console.log('🤖 开始分类记忆...');
        console.log('📝 输入内容:', content.substring(0, 100) + '...');
        
        const prompt = `请分析以下用户输入的记忆内容，将其拆分成多个独立的分类。

**重要规则：**
1. 必须将内容拆分成多个独立的分类对象，每个对象只包含一个主题
2. 不要把所有内容合并在一起
3. 每个分类的 content 字段只包含该分类相关的具体内容
4. 不要使用 Markdown 格式，直接用纯文本

记忆内容：
${content}

常见分类：个人信息、学业经历、工作经验、技术能力、参赛经历、兴趣爱好、性格特点、职业目标

输出格式（JSON 数组）：
[
  {"category":"个人信息","title":"基本信息","content":"出生年份：2003年，家乡：南京"},
  {"category":"学业经历","title":"留学计划","content":"2026年3月24日前往日本福井大学攻读研究生"},
  {"category":"技术能力","title":"语言能力","content":"日语N2，托福85分"}
]

请直接输出JSON数组：`;

        const systemPrompt = '你是记忆分类助手。只输出JSON数组，不要其他内容。';

        const result = await callDeepSeek(systemPrompt, prompt, {
            temperature: 0.3,
            max_tokens: 2000
        });

        console.log('📦 AI 响应:', result.substring(0, 200) + '...');

        // 清理 JSON
        let jsonStr = result.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
        
        const jsonMatch = jsonStr.match(/\[[\s\S]*\]/);
        if (!jsonMatch) {
            console.error('❌ 未找到 JSON 数组');
            return [{ category: '个人记忆', title: '未分类记忆', content }];
        }

        const items = JSON.parse(jsonMatch[0]);
        console.log('✅ 解析成功，数量:', items.length);
        
        if (!Array.isArray(items) || items.length === 0) {
            return [{ category: '个人记忆', title: '未分类记忆', content }];
        }

        const validItems = items
            .filter(item => item.category && item.title && item.content)
            .map(item => ({
                category: String(item.category).substring(0, 30),
                title: String(item.title).substring(0, 50),
                content: String(item.content).trim(),
            }));
        
        console.log('✨ 最终结果:', validItems.length, '个分类');
        return validItems.length > 0 ? validItems : [{ category: '个人记忆', title: '未分类记忆', content }];
        
    } catch (error) {
        console.error('❌ 分类失败:', error);
        return [{ category: '个人记忆', title: '未分类记忆', content }];
    }
}

module.exports = {
    callDeepSeek,
    generateTravelDiary,
    generateFinalDayDiary,
    classifyMemory
};
