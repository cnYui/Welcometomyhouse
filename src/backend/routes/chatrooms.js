const express = require('express');
const router = express.Router();
const Database = require('better-sqlite3');
const path = require('path');
const {
    matchCityUsers,
    buildUserAgent,
    generateConversation,
    generateGroupConversation,
    extractSparks
} = require('../services/city-chatroom');

const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, '../database/myhouse.db');

/**
 * POST /api/chatrooms/match
 * 匹配城市用户
 */
router.post('/match', async (req, res) => {
    try {
        const { city, userId } = req.body;
        
        console.log(`\n🔍 ========== 匹配城市用户 API ==========`);
        console.log(`📥 接收到的参数:`, { city, userId });
        
        if (!city || !userId) {
            console.log(`❌ 参数验证失败: city=${city}, userId=${userId}`);
            return res.status(400).json({
                success: false,
                error: '缺少必需参数: city, userId'
            });
        }
        
        console.log(`✅ 参数验证通过`);
        console.log(`📍 城市: ${city}`);
        console.log(`👤 用户ID: ${userId}`);
        console.log(`🔍 开始调用 matchCityUsers 服务...`);
        
        // 匹配城市用户
        const users = await matchCityUsers(city, userId);
        
        console.log(`📊 匹配结果: 找到 ${users.length} 个用户`);
        
        if (users.length > 0) {
            console.log(`👥 匹配到的用户:`);
            users.forEach((user, index) => {
                console.log(`  ${index + 1}. ID: ${user.id}, 昵称: ${user.nickname}, 行程数: ${user.journeyCount}`);
            });
        }
        
        if (users.length === 0) {
            console.log(`⚠️ 没有匹配到其他用户`);
            return res.json({
                success: true,
                data: {
                    hasUsers: false,
                    users: [],
                    message: '这里还未有人踏足过，你是第一位'
                }
            });
        }
        
        console.log(`✅ 返回匹配结果`);
        res.json({
            success: true,
            data: {
                hasUsers: true,
                users: users
            }
        });
        
    } catch (error) {
        console.error('❌ 匹配城市用户失败:', error);
        console.error('错误堆栈:', error.stack);
        res.status(500).json({
            success: false,
            error: '匹配城市用户失败: ' + error.message
        });
    }
});

/**
 * POST /api/chatrooms/generate-conversations
 * 生成聊天室对话
 */
router.post('/generate-conversations', async (req, res) => {
    try {
        const { city, userId, otherUserIds } = req.body;
        
        if (!city || !userId || !otherUserIds || !Array.isArray(otherUserIds)) {
            return res.status(400).json({
                success: false,
                error: '缺少必需参数: city, userId, otherUserIds (array)'
            });
        }
        
        console.log(`💬 生成聊天室对话: city=${city}, userId=${userId}, otherUserIds=${otherUserIds.join(',')}`);
        
        // 构建当前用户的 AI Agent
        const currentUserAgent = await buildUserAgent(userId, city);
        
        // 为每个其他用户生成对话
        const conversations = [];
        
        for (const otherUserId of otherUserIds) {
            try {
                // 构建其他用户的 AI Agent
                const otherUserAgent = await buildUserAgent(otherUserId, city);
                
                // 生成对话
                const messages = await generateConversation(currentUserAgent, otherUserAgent, city);
                
                // 提取火花
                const sparks = await extractSparks(messages, city);
                
                // 保存火花到数据库
                if (sparks.length > 0) {
                    const db = new Database(DB_PATH);
                    
                    for (const spark of sparks) {
                        db.prepare(`
                            INSERT INTO conversation_sparks 
                            (user_id, other_user_id, city, conversation_data, full_conversation, spark_content, spark_reason, emotion_tag)
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        `).run(
                            userId,
                            otherUserId,
                            city,
                            JSON.stringify(messages),
                            JSON.stringify(messages), // full_conversation 也保存完整对话
                            spark.content,
                            spark.reason,
                            spark.emotionTag
                        );
                    }
                    
                    db.close();
                    console.log(`✅ 保存了 ${sparks.length} 个火花`);
                }
                
                conversations.push({
                    otherUser: {
                        id: otherUserAgent.userId,
                        username: otherUserAgent.username,
                        nickname: otherUserAgent.nickname
                    },
                    messages: messages,
                    sparks: sparks
                });
                
            } catch (error) {
                console.error(`❌ 生成与用户 ${otherUserId} 的对话失败:`, error);
                // 继续处理其他用户
            }
        }
        
        res.json({
            success: true,
            data: {
                conversations: conversations
            }
        });
        
    } catch (error) {
        console.error('❌ 生成聊天室对话失败:', error);
        res.status(500).json({
            success: false,
            error: '生成聊天室对话失败: ' + error.message
        });
    }
});

/**
 * POST /api/chatrooms/generate-group-conversation
 * 生成群聊对话（多人）
 */
router.post('/generate-group-conversation', async (req, res) => {
    try {
        const { city, userId, otherUserIds } = req.body;
        
        if (!city || !userId || !otherUserIds || !Array.isArray(otherUserIds)) {
            return res.status(400).json({
                success: false,
                error: '缺少必需参数: city, userId, otherUserIds (array)'
            });
        }
        
        console.log(`\n💬 ========== 生成群聊对话 API ==========`);
        console.log(`📍 城市: ${city}`);
        console.log(`👤 当前用户ID: ${userId}`);
        console.log(`👥 其他用户IDs: ${otherUserIds.join(', ')}`);
        
        // 构建所有用户的 AI Agent（包括当前用户）
        const allUserIds = [userId, ...otherUserIds];
        const userAgents = [];
        
        for (const uid of allUserIds) {
            try {
                const agent = await buildUserAgent(uid, city);
                userAgents.push(agent);
                console.log(`✅ 构建用户 ${agent.nickname} 的 Agent 成功`);
            } catch (error) {
                console.error(`❌ 构建用户 ${uid} 的 Agent 失败:`, error);
            }
        }
        
        if (userAgents.length < 2) {
            return res.status(400).json({
                success: false,
                error: '至少需要2个用户才能生成群聊对话'
            });
        }
        
        console.log(`🤖 开始生成 ${userAgents.length} 人群聊对话...`);
        
        // 生成群聊对话
        const messages = await generateGroupConversation(userAgents, city);
        
        console.log(`✅ 群聊对话生成成功: ${messages.length} 条消息`);
        
        // 提取火花
        const sparks = await extractSparks(messages, city);
        
        // 保存火花到数据库
        if (sparks.length > 0) {
            const db = new Database(DB_PATH);
            
            for (const spark of sparks) {
                // 群聊火花保存为当前用户与所有其他用户的关系
                for (const otherUserId of otherUserIds) {
                    db.prepare(`
                        INSERT INTO conversation_sparks 
                        (user_id, other_user_id, city, conversation_data, full_conversation, spark_content, spark_reason, emotion_tag)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    `).run(
                        userId,
                        otherUserId,
                        city,
                        JSON.stringify(messages),
                        JSON.stringify(messages), // full_conversation 也保存完整对话
                        spark.content,
                        spark.reason,
                        spark.emotionTag
                    );
                }
            }
            
            db.close();
            console.log(`✅ 保存了 ${sparks.length} 个火花`);
        }
        
        res.json({
            success: true,
            data: {
                messages: messages,
                sparks: sparks,
                participants: userAgents.map(agent => ({
                    id: agent.userId,
                    username: agent.username,
                    nickname: agent.nickname
                }))
            }
        });
        
    } catch (error) {
        console.error('❌ 生成群聊对话失败:', error);
        res.status(500).json({
            success: false,
            error: '生成群聊对话失败: ' + error.message
        });
    }
});

module.exports = router;
