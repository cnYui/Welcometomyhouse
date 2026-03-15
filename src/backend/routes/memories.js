const express = require('express');
const router = express.Router();
const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, '../database/myhouse.db');

// 获取用户的所有记忆
router.get('/user/:userId', (req, res) => {
    try {
        const { userId } = req.params;
        const db = new Database(DB_PATH);
        
        const memories = db.prepare(`
            SELECT id, user_id as userId, category, title, content, created_at as createTime
            FROM user_memories
            WHERE user_id = ?
            ORDER BY created_at DESC
        `).all(userId);
        
        db.close();
        
        res.json({ success: true, data: memories });
    } catch (error) {
        console.error('获取记忆失败:', error);
        res.status(500).json({ error: '获取记忆失败' });
    }
});

// 创建记忆（支持自动分类）
router.post('/', async (req, res) => {
    try {
        const { userId, category, title, content, autoClassify } = req.body;
        
        if (!userId || !content) {
            return res.status(400).json({ error: '缺少必要参数：userId, content' });
        }

        const db = new Database(DB_PATH);
        
        // 如果启用自动分类
        if (autoClassify) {
            console.log(`🤖 用户 ${userId} 请求自动分类记忆`);
            
            try {
                // 调用 AI 分类
                const { classifyMemory } = require('../services/deepseek');
                const classifiedItems = await classifyMemory(content);
                
                console.log(`✅ 分类完成，共 ${classifiedItems.length} 个分类`);
                
                // 批量插入
                const insertedIds = [];
                for (const item of classifiedItems) {
                    const result = db.prepare(`
                        INSERT INTO user_memories (user_id, category, title, content, created_at)
                        VALUES (?, ?, ?, ?, datetime('now'))
                    `).run(userId, item.category, item.title, item.content);
                    
                    insertedIds.push(result.lastInsertRowid);
                }
                
                // 获取插入的记忆
                const memories = db.prepare(`
                    SELECT id, user_id as userId, category, title, content, created_at as createdAt
                    FROM user_memories
                    WHERE id IN (${insertedIds.map(() => '?').join(',')})
                `).all(...insertedIds);
                
                db.close();
                
                res.json({ 
                    success: true, 
                    data: memories,
                    message: `成功创建 ${memories.length} 条记忆`
                });
                
            } catch (classifyError) {
                console.error('自动分类失败，使用手动分类:', classifyError);
                
                // 分类失败，使用手动分类
                const result = db.prepare(`
                    INSERT INTO user_memories (user_id, category, title, content, created_at)
                    VALUES (?, ?, ?, ?, datetime('now'))
                `).run(userId, category || '个人记忆', title || '未分类记忆', content);
                
                const memory = db.prepare(`
                    SELECT id, user_id as userId, category, title, content, created_at as createdAt
                    FROM user_memories
                    WHERE id = ?
                `).get(result.lastInsertRowid);
                
                db.close();
                
                res.json({ success: true, data: [memory] });
            }
        } else {
            // 手动分类
            if (!category || !title) {
                db.close();
                return res.status(400).json({ error: '手动分类需要提供 category 和 title' });
            }
            
            const result = db.prepare(`
                INSERT INTO user_memories (user_id, category, title, content, created_at)
                VALUES (?, ?, ?, ?, datetime('now'))
            `).run(userId, category, title, content);
            
            const memory = db.prepare(`
                SELECT id, user_id as userId, category, title, content, created_at as createdAt
                FROM user_memories
                WHERE id = ?
            `).get(result.lastInsertRowid);
            
            db.close();
            
            res.json({ success: true, data: [memory] });
        }
    } catch (error) {
        console.error('创建记忆失败:', error);
        res.status(500).json({ error: '创建记忆失败: ' + error.message });
    }
});

// 批量创建记忆
router.post('/batch', (req, res) => {
    try {
        const { userId, memories } = req.body;
        
        if (!userId || !memories || !Array.isArray(memories)) {
            return res.status(400).json({ error: '缺少必要参数' });
        }

        const db = new Database(DB_PATH);
        
        const insert = db.prepare(`
            INSERT INTO user_memories (user_id, category, title, content)
            VALUES (?, ?, ?, ?)
        `);
        
        const insertMany = db.transaction((items) => {
            for (const item of items) {
                insert.run(userId, item.category, item.title, item.content);
            }
        });
        
        insertMany(memories);
        
        // 获取新创建的记忆
        const newMemories = db.prepare(`
            SELECT id, user_id as userId, category, title, content, created_at as createTime
            FROM user_memories
            WHERE user_id = ?
            ORDER BY created_at DESC
            LIMIT ?
        `).all(userId, memories.length);
        
        db.close();
        
        res.json({ success: true, data: newMemories });
    } catch (error) {
        console.error('批量创建记忆失败:', error);
        res.status(500).json({ error: '批量创建记忆失败' });
    }
});

// 删除记忆
router.delete('/:memoryId', (req, res) => {
    try {
        const { memoryId } = req.params;
        const db = new Database(DB_PATH);
        
        const result = db.prepare(`
            DELETE FROM user_memories WHERE id = ?
        `).run(memoryId);
        
        db.close();
        
        res.json({ success: true, data: { changes: result.changes } });
    } catch (error) {
        console.error('删除记忆失败:', error);
        res.status(500).json({ error: '删除记忆失败' });
    }
});

// 更新记忆（追加内容）
router.put('/:memoryId/append', (req, res) => {
    try {
        const { memoryId } = req.params;
        const { content } = req.body;
        
        if (!content) {
            return res.status(400).json({ error: '缺少内容' });
        }

        const db = new Database(DB_PATH);
        
        // 获取现有内容
        const memory = db.prepare(`
            SELECT content FROM user_memories WHERE id = ?
        `).get(memoryId);
        
        if (!memory) {
            db.close();
            return res.status(404).json({ error: '记忆不存在' });
        }
        
        // 追加内容
        const newContent = memory.content + '\n\n' + content;
        
        db.prepare(`
            UPDATE user_memories
            SET content = ?, created_at = datetime('now')
            WHERE id = ?
        `).run(newContent, memoryId);
        
        const updated = db.prepare(`
            SELECT id, user_id as userId, category, title, content, created_at as createTime
            FROM user_memories
            WHERE id = ?
        `).get(memoryId);
        
        db.close();
        
        res.json({ success: true, data: updated });
    } catch (error) {
        console.error('更新记忆失败:', error);
        res.status(500).json({ error: '更新记忆失败' });
    }
});

module.exports = router;
