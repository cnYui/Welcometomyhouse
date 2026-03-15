const Database = require('better-sqlite3');
const path = require('path');
const { callDeepSeek } = require('./deepseek');

const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, '../database/myhouse.db');

/**
 * 匹配城市用户
 * @param {string} city - 城市名称
 * @param {number} currentUserId - 当前用户ID
 * @returns {Promise<Array>} - 用户列表
 */
async function matchCityUsers(city, currentUserId) {
    try {
        console.log(`🔍 匹配城市用户: ${city}, 当前用户: ${currentUserId}`);
        
        const db = new Database(DB_PATH);
        
        // 标准化城市名称（去掉"市"后缀）
        const normalizedCity = city.replace(/市$/, '');
        console.log(`📍 标准化城市名称: ${normalizedCity}`);
        
        // 查询该城市的其他用户（排除当前用户，最多5个）
        // 使用 LIKE 进行模糊匹配，支持 "南京" 和 "南京市" 都能匹配
        const users = db.prepare(`
            SELECT DISTINCT 
                u.id,
                u.username,
                u.nickname,
                u.avatar,
                COUNT(j.id) as journey_count
            FROM users u
            INNER JOIN journeys j ON u.id = j.user_id
            WHERE (j.city = ? OR j.city = ? || '市' OR j.city LIKE ? || '%')
                AND j.is_public = 1
                AND u.id != ?
            GROUP BY u.id
            ORDER BY j.created_at DESC
            LIMIT 5
        `).all(normalizedCity, normalizedCity, normalizedCity, currentUserId);
        
        db.close();
        
        console.log(`✅ 找到 ${users.length} 个用户`);
        return users.map(u => ({
            id: u.id,
            username: u.username,
            nickname: u.nickname || u.username,
            avatar: u.avatar,
            journeyCount: u.journey_count
        }));
        
    } catch (error) {
        console.error('❌ 匹配城市用户失败:', error);
        return [];
    }
}

/**
 * 构建用户 AI Agent 数据
 * @param {number} userId - 用户ID
 * @param {string} city - 城市名称
 * @returns {Promise<Object>} - AI Agent 数据
 */
async function buildUserAgent(userId, city) {
    try {
        console.log(`🤖 构建用户 AI Agent: userId=${userId}, city=${city}`);
        
        const db = new Database(DB_PATH);
        
        // 获取用户基本信息
        const user = db.prepare(`
            SELECT id, username, nickname, avatar
            FROM users
            WHERE id = ?
        `).get(userId);
        
        if (!user) {
            db.close();
            throw new Error(`用户不存在: ${userId}`);
        }
        
        // 获取用户记忆
        const memories = db.prepare(`
            SELECT category, title, content
            FROM user_memories
            WHERE user_id = ?
            ORDER BY created_at DESC
        `).all(userId);
        
        // 获取该城市的所有旅程
        const journeys = db.prepare(`
            SELECT 
                j.id,
                j.location_name as location,
                j.mood_detail,
                j.image_url
            FROM journeys j
            WHERE j.user_id = ?
                AND j.city = ?
                AND j.is_public = 1
            ORDER BY j.created_at DESC
        `).all(userId, city);
        
        db.close();
        
        // 处理旅程数据，获取图片描述
        const journeysWithDescriptions = await Promise.all(
            journeys.map(async (journey) => {
                // image_url 是单个字符串，转换为数组
                const images = journey.image_url ? [journey.image_url] : [];
                
                // 获取图片描述
                const imageDescriptions = await getImageDescriptions(images);
                
                return {
                    location: journey.location,
                    moodDetail: journey.mood_detail || '',
                    images: imageDescriptions
                };
            })
        );
        
        const agentData = {
            userId: user.id,
            username: user.username,
            nickname: user.nickname || user.username,
            city: city,
            memories: memories.map(m => ({
                category: m.category,
                title: m.title,
                content: m.content
            })),
            journeys: journeysWithDescriptions
        };
        
        console.log(`✅ AI Agent 构建成功: ${agentData.journeys.length} 个旅程, ${agentData.memories.length} 条记忆`);
        return agentData;
        
    } catch (error) {
        console.error('❌ 构建用户 AI Agent 失败:', error);
        throw error;
    }
}

/**
 * 获取图片描述
 * @param {Array} images - 图片URL数组
 * @returns {Promise<Array>} - 图片描述数组
 */
async function getImageDescriptions(images) {
    if (!images || images.length === 0) {
        return [];
    }
    
    try {
        const db = new Database(DB_PATH);
        
        const descriptions = images.map(imageUrl => {
            const desc = db.prepare(`
                SELECT description
                FROM image_descriptions
                WHERE image_url = ?
            `).get(imageUrl);
            
            return {
                url: imageUrl,
                description: desc ? desc.description : '图片内容'
            };
        });
        
        db.close();
        return descriptions;
        
    } catch (error) {
        console.error('❌ 获取图片描述失败:', error);
        return images.map(url => ({ url, description: '图片内容' }));
    }
}

/**
 * 生成数字分身对话
 * @param {Object} user1Agent - 用户1的AI Agent数据
 * @param {Object} user2Agent - 用户2的AI Agent数据
 * @param {string} city - 城市名称
 * @returns {Promise<Array>} - 对话数组
 */
async function generateConversation(user1Agent, user2Agent, city) {
    try {
        console.log(`💬 生成对话: ${user1Agent.username} vs ${user2Agent.username} in ${city}`);
        console.log(`📊 用户1记忆数: ${user1Agent.memories.length}, 旅程数: ${user1Agent.journeys.length}`);
        console.log(`📊 用户2记忆数: ${user2Agent.memories.length}, 旅程数: ${user2Agent.journeys.length}`);
        
        // 构建用户1的信息
        let user1Info = `**用户1：${user1Agent.nickname || user1Agent.username}**\n`;
        
        if (user1Agent.memories.length > 0) {
            user1Info += `记忆：\n${user1Agent.memories.map(m => `- ${m.category}: ${m.content.substring(0, 100)}`).join('\n')}\n\n`;
        }
        
        if (user1Agent.journeys.length > 0) {
            user1Info += `在${city}的旅程：\n${user1Agent.journeys.map(j => {
                const imgDesc = j.images.length > 0 ? `\n  图片：${j.images.map(img => img.description).join('；')}` : '';
                return `- ${j.location}${j.moodDetail ? ': ' + j.moodDetail : ''}${imgDesc}`;
            }).join('\n')}`;
        } else {
            user1Info += `在${city}留下了足迹`;
        }
        
        // 构建用户2的信息
        let user2Info = `\n\n**用户2：${user2Agent.nickname || user2Agent.username}**\n`;
        
        if (user2Agent.memories.length > 0) {
            user2Info += `记忆：\n${user2Agent.memories.map(m => `- ${m.category}: ${m.content.substring(0, 100)}`).join('\n')}\n\n`;
        }
        
        if (user2Agent.journeys.length > 0) {
            user2Info += `在${city}的旅程：\n${user2Agent.journeys.map(j => {
                const imgDesc = j.images.length > 0 ? `\n  图片：${j.images.map(img => img.description).join('；')}` : '';
                return `- ${j.location}${j.moodDetail ? ': ' + j.moodDetail : ''}${imgDesc}`;
            }).join('\n')}`;
        } else {
            user2Info += `在${city}留下了足迹`;
        }
        
        // 构建系统提示词
        const systemPrompt = `你是一个对话生成助手。你需要模拟两个用户的数字分身在城市聊天室中的对话。

**重要规则：**
1. 对话必须自然、真实，像是两个真人在聊天
2. 对话内容要基于两个用户的旅行经历，如果有记忆信息也要结合
3. 对话要围绕他们在${city}的旅行体验展开
4. 对话轮数：3-5 条消息
5. 每条消息长度：20-80字
6. 即使用户信息较少，也要生成自然的对话，可以互相询问、分享感受
7. 输出格式为 JSON 数组

输出格式：
[
  {"speaker": "user1", "content": "你也来南京了？"},
  {"speaker": "user2", "content": "是啊！我去了夫子庙。"},
  {"speaker": "user1", "content": "我也去了！夜景特别美。"}
]`;

        // 构建用户提示词
        const userPrompt = `请生成以下两个用户的数字分身对话：

${user1Info}

${user2Info}

请生成他们在${city}城市聊天室中的对话（3-5条消息），让对话围绕他们去过的地点展开，直接输出JSON数组：`;

        console.log('📝 发送给AI的提示词长度:', userPrompt.length);
        
        // 调用 DeepSeek API
        const result = await callDeepSeek(systemPrompt, userPrompt, {
            temperature: 0.8,
            max_tokens: 1000,
            timeout: 15000
        });
        
        console.log('🤖 AI返回结果:', result.substring(0, 200));
        
        // 解析 JSON
        let jsonStr = result.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
        const jsonMatch = jsonStr.match(/\[[\s\S]*\]/);
        
        if (!jsonMatch) {
            console.warn('⚠️ 未找到 JSON 数组，使用基于地点的默认对话');
            const loc1 = user1Agent.journeys[0]?.location || city;
            const loc2 = user2Agent.journeys[0]?.location || city;
            return [
                { speaker: user1Agent.username, content: `你也来过${city}？我去了${loc1}` },
                { speaker: user2Agent.username, content: `是啊！我去的是${loc2}，感觉很不错` }
            ];
        }
        
        const conversation = JSON.parse(jsonMatch[0]);
        
        // 验证对话格式
        if (!Array.isArray(conversation) || conversation.length === 0) {
            throw new Error('对话格式错误');
        }
        
        // 替换 speaker 为实际用户名
        const formattedConversation = conversation.map(msg => ({
            speaker: msg.speaker === 'user1' ? user1Agent.username : user2Agent.username,
            content: msg.content
        }));
        
        // 限制对话轮数（3-5条）
        const limitedConversation = formattedConversation.slice(0, 5);
        
        console.log(`✅ 对话生成成功: ${limitedConversation.length} 条消息`);
        return limitedConversation;
        
    } catch (error) {
        console.error('❌ 生成对话失败:', error);
        
        // 返回默认对话
        return [
            { speaker: user1Agent.username, content: `你也来过${city}？` },
            { speaker: user2Agent.username, content: `是啊！这里很美。` }
        ];
    }
}

/**
 * 提取对话火花
 * @param {Array} conversation - 对话数组
 * @param {string} city - 城市名称
 * @returns {Promise<Array>} - 火花数组
 */
async function extractSparks(conversation, city) {
    try {
        console.log(`✨ 提取对话火花: ${conversation.length} 条消息`);
        
        // 构建系统提示词
        const systemPrompt = `你是一个对话分析助手。你需要从对话中提取"火花"时刻。

**什么是火花？**
- 双方有共同的旅行体验或感受
- 双方有相似的兴趣爱好或价值观
- 对话中出现共鸣、契合、惊喜等情感
- 有趣的巧合或意外发现

**重要规则：**
1. 每段对话提取 1-3 个火花
2. 火花内容要简洁（30-80字）
3. 火花原因要明确（20-50字）
4. 情感标签：共鸣、契合、惊喜、巧合
5. 输出格式为 JSON 数组

输出格式：
[
  {
    "content": "你也去了夫子庙？我也是！秦淮河的夜景特别美...",
    "reason": "双方都去了夫子庙，有共同的旅行体验",
    "emotionTag": "共鸣"
  }
]`;

        // 构建用户提示词
        const conversationText = conversation.map(msg => `${msg.speaker}：${msg.content}`).join('\n');
        
        const userPrompt = `请从以下对话中提取火花时刻：

对话内容：
${conversationText}

城市：${city}

请提取 1-3 个火花，直接输出JSON数组：`;

        // 调用 DeepSeek API
        const result = await callDeepSeek(systemPrompt, userPrompt, {
            temperature: 0.7,
            max_tokens: 800,
            timeout: 15000
        });
        
        // 解析 JSON
        let jsonStr = result.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
        const jsonMatch = jsonStr.match(/\[[\s\S]*\]/);
        
        if (!jsonMatch) {
            console.warn('⚠️ 未找到火花，返回空数组');
            return [];
        }
        
        const sparks = JSON.parse(jsonMatch[0]);
        
        // 验证火花格式
        if (!Array.isArray(sparks)) {
            return [];
        }
        
        // 限制火花数量（1-3个）
        const limitedSparks = sparks
            .filter(s => s.content && s.reason && s.emotionTag)
            .slice(0, 3);
        
        console.log(`✅ 火花提取成功: ${limitedSparks.length} 个火花`);
        return limitedSparks;
        
    } catch (error) {
        console.error('❌ 提取火花失败:', error);
        return [];
    }
}

/**
 * 生成群聊对话（多人）
 * @param {Array} userAgents - 用户 AI Agent 数据数组（包含当前用户）
 * @param {string} city - 城市名称
 * @returns {Promise<Array>} - 群聊对话数组
 */
async function generateGroupConversation(userAgents, city) {
    try {
        console.log(`💬 生成群聊对话: ${userAgents.length} 个用户 in ${city}`);
        
        // 构建用户信息
        const usersInfo = userAgents.map((agent, index) => {
            let info = `**用户${index + 1}：${agent.nickname || agent.username}**\n`;
            
            if (agent.memories.length > 0) {
                info += `记忆：\n${agent.memories.slice(0, 3).map(m => `- ${m.category}: ${m.content.substring(0, 80)}`).join('\n')}\n\n`;
            }
            
            if (agent.journeys.length > 0) {
                info += `在${city}的旅程：\n${agent.journeys.map(j => {
                    return `- ${j.location}${j.moodDetail ? ': ' + j.moodDetail.substring(0, 50) : ''}`;
                }).join('\n')}`;
            } else {
                info += `在${city}留下了足迹`;
            }
            
            return info;
        }).join('\n\n');
        
        // 构建系统提示词
        const systemPrompt = `你是一个群聊对话生成助手。你需要模拟${userAgents.length}个用户的数字分身在城市聊天室中的群聊对话。

**重要规则：**
1. 这是一个群聊，${userAgents.length}个人都可以发言
2. 对话必须自然、真实，像是真人在群聊
3. 对话内容要基于用户的旅行经历和记忆
4. 对话要围绕他们在${city}的旅行体验展开
5. 对话轮数：5-8 条消息
6. 每条消息长度：15-60字
7. 让不同的人轮流发言，不要只有两个人对话
8. 可以互相询问、分享感受、推荐地点
9. 输出格式为 JSON 数组

输出格式：
[
  {"speaker": "user1", "content": "你们也来南京了？"},
  {"speaker": "user2", "content": "是啊！我去了夫子庙。"},
  {"speaker": "user3", "content": "我去的是南京大学，校园很美！"},
  {"speaker": "user1", "content": "夫子庙的夜景特别美"}
]`;

        // 构建用户提示词
        const userPrompt = `请生成以下${userAgents.length}个用户的数字分身群聊对话：

${usersInfo}

请生成他们在${city}城市聊天室中的群聊对话（5-8条消息），让对话围绕他们去过的地点展开，直接输出JSON数组：`;

        console.log('📝 发送给AI的提示词长度:', userPrompt.length);
        
        // 调用 DeepSeek API
        const result = await callDeepSeek(systemPrompt, userPrompt, {
            temperature: 0.9,
            max_tokens: 1500,
            timeout: 20000
        });
        
        console.log('🤖 AI返回结果:', result.substring(0, 200));
        
        // 解析 JSON
        let jsonStr = result.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
        const jsonMatch = jsonStr.match(/\[[\s\S]*\]/);
        
        if (!jsonMatch) {
            console.warn('⚠️ 未找到 JSON 数组，使用默认群聊对话');
            return userAgents.map((agent, index) => ({
                speaker: agent.username,
                content: `我去了${agent.journeys[0]?.location || city}，感觉很不错！`
            }));
        }
        
        const conversation = JSON.parse(jsonMatch[0]);
        
        // 验证对话格式
        if (!Array.isArray(conversation) || conversation.length === 0) {
            throw new Error('对话格式错误');
        }
        
        // 创建用户名到 agent 的映射
        const usernameMap = {};
        const nicknameMap = {};
        userAgents.forEach((agent, index) => {
            usernameMap[agent.username] = agent;
            usernameMap[`user${index + 1}`] = agent;
            if (agent.nickname) {
                nicknameMap[agent.nickname] = agent;
            }
        });
        
        // 替换 speaker 为实际用户名
        const formattedConversation = conversation.map(msg => {
            let agent = null;
            
            // 尝试多种匹配方式
            if (msg.speaker.startsWith('user')) {
                // 格式: user1, user2, user3
                const speakerIndex = parseInt(msg.speaker.replace('user', '')) - 1;
                agent = userAgents[speakerIndex];
            } else {
                // 格式: 实际用户名或昵称
                agent = usernameMap[msg.speaker] || nicknameMap[msg.speaker];
            }
            
            // 如果找不到，使用第一个用户
            if (!agent) {
                console.warn(`⚠️ 无法找到 speaker: ${msg.speaker}，使用默认用户`);
                agent = userAgents[0];
            }
            
            return {
                speaker: agent.username,
                nickname: agent.nickname || agent.username,
                content: msg.content
            };
        });
        
        // 限制对话轮数（5-10条）
        const limitedConversation = formattedConversation.slice(0, 10);
        
        console.log(`✅ 群聊对话生成成功: ${limitedConversation.length} 条消息`);
        console.log(`📊 消息分布:`, limitedConversation.map(m => `${m.nickname}: ${m.content.substring(0, 20)}...`));
        return limitedConversation;
        
    } catch (error) {
        console.error('❌ 生成群聊对话失败:', error);
        
        // 返回默认群聊对话
        return userAgents.map((agent, index) => ({
            speaker: agent.username,
            nickname: agent.nickname || agent.username,
            content: index === 0 
                ? `大家也来${city}了？` 
                : `是啊！我去了${agent.journeys[0]?.location || city}`
        }));
    }
}

module.exports = {
    matchCityUsers,
    buildUserAgent,
    generateConversation,
    generateGroupConversation,
    extractSparks
};
