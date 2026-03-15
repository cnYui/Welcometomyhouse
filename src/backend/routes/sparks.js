const express = require('express');
const router = express.Router();
const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, '../database/myhouse.db');

/**
 * GET /api/sparks/user/:userId
 * 获取用户的火花列表
 */
router.get('/user/:userId', (req, res) => {
    try {
        const { userId } = req.params;
        
        if (!userId) {
            return res.status(400).json({
                success: false,
                error: '缺少必需参数: userId'
            });
        }
        
        console.log(`✨ 获取用户火花列表: userId=${userId}`);
        
        const db = new Database(DB_PATH);
        
        // 查询火花列表（包含其他用户信息）
        const sparks = db.prepare(`
            SELECT 
                cs.id,
                cs.other_user_id,
                u.username as other_username,
                u.nickname as other_nickname,
                u.avatar as other_avatar,
                cs.city,
                cs.spark_content,
                cs.spark_reason,
                cs.emotion_tag,
                cs.conversation_data,
                cs.created_at
            FROM conversation_sparks cs
            INNER JOIN users u ON cs.other_user_id = u.id
            WHERE cs.user_id = ?
            ORDER BY cs.created_at DESC
        `).all(userId);
        
        db.close();
        
        // 格式化响应数据
        const formattedSparks = sparks.map(spark => ({
            id: spark.id,
            otherUser: {
                id: spark.other_user_id,
                username: spark.other_username,
                nickname: spark.other_nickname || spark.other_username,
                avatar: spark.other_avatar
            },
            city: spark.city,
            sparkContent: spark.spark_content,
            sparkReason: spark.spark_reason,
            emotionTag: spark.emotion_tag,
            conversationData: spark.conversation_data,
            createdAt: spark.created_at
        }));
        
        console.log(`✅ 找到 ${formattedSparks.length} 个火花`);
        
        res.json({
            success: true,
            data: formattedSparks
        });
        
    } catch (error) {
        console.error('❌ 获取火花列表失败:', error);
        res.status(500).json({
            success: false,
            error: '获取火花列表失败: ' + error.message
        });
    }
});

/**
 * POST /api/sparks
 * 保存火花（通常由聊天室 API 自动调用）
 */
router.post('/', (req, res) => {
    try {
        const { userId, otherUserId, city, conversationData, sparkContent, sparkReason, emotionTag } = req.body;
        
        if (!userId || !otherUserId || !city || !conversationData || !sparkContent) {
            return res.status(400).json({
                success: false,
                error: '缺少必需参数: userId, otherUserId, city, conversationData, sparkContent'
            });
        }
        
        console.log(`💾 保存火花: userId=${userId}, otherUserId=${otherUserId}, city=${city}`);
        
        const db = new Database(DB_PATH);
        
        const result = db.prepare(`
            INSERT INTO conversation_sparks 
            (user_id, other_user_id, city, conversation_data, spark_content, spark_reason, emotion_tag)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(
            userId,
            otherUserId,
            city,
            typeof conversationData === 'string' ? conversationData : JSON.stringify(conversationData),
            sparkContent,
            sparkReason || null,
            emotionTag || null
        );
        
        db.close();
        
        console.log(`✅ 火花保存成功: id=${result.lastInsertRowid}`);
        
        res.json({
            success: true,
            data: {
                id: result.lastInsertRowid
            }
        });
        
    } catch (error) {
        console.error('❌ 保存火花失败:', error);
        res.status(500).json({
            success: false,
            error: '保存火花失败: ' + error.message
        });
    }
});

/**
 * GET /api/sparks/:sparkId
 * 获取单个火花详情
 */
router.get('/:sparkId', (req, res) => {
    try {
        const { sparkId } = req.params;
        
        if (!sparkId) {
            return res.status(400).json({
                success: false,
                error: '缺少必需参数: sparkId'
            });
        }
        
        console.log(`🔍 获取火花详情: sparkId=${sparkId}`);
        
        const db = new Database(DB_PATH);
        
        const spark = db.prepare(`
            SELECT 
                cs.id,
                cs.user_id,
                cs.other_user_id,
                u.username as other_username,
                u.nickname as other_nickname,
                u.avatar as other_avatar,
                cs.city,
                cs.spark_content,
                cs.spark_reason,
                cs.emotion_tag,
                cs.conversation_data,
                cs.created_at
            FROM conversation_sparks cs
            INNER JOIN users u ON cs.other_user_id = u.id
            WHERE cs.id = ?
        `).get(sparkId);
        
        db.close();
        
        if (!spark) {
            return res.status(404).json({
                success: false,
                error: '火花不存在'
            });
        }
        
        // 格式化响应数据
        const formattedSpark = {
            id: spark.id,
            userId: spark.user_id,
            otherUser: {
                id: spark.other_user_id,
                username: spark.other_username,
                nickname: spark.other_nickname || spark.other_username,
                avatar: spark.other_avatar
            },
            city: spark.city,
            sparkContent: spark.spark_content,
            sparkReason: spark.spark_reason,
            emotionTag: spark.emotion_tag,
            conversationData: spark.conversation_data,
            createdAt: spark.created_at
        };
        
        console.log(`✅ 火花详情获取成功`);
        
        res.json({
            success: true,
            data: formattedSpark
        });
        
    } catch (error) {
        console.error('❌ 获取火花详情失败:', error);
        res.status(500).json({
            success: false,
            error: '获取火花详情失败: ' + error.message
        });
    }
});

module.exports = router;
