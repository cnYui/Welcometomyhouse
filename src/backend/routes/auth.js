const express = require('express');
const router = express.Router();

// 登录/注册（合并为一个接口，无需密码）
router.post('/login', (req, res) => {
    try {
        const { username } = req.body;
        const db = req.app.get('db');
        
        // 验证输入
        if (!username) {
            return res.status(400).json({
                success: false,
                error: '请输入用户名'
            });
        }
        
        // 验证用户名格式
        const trimmedUsername = username.trim();
        if (trimmedUsername.length < 2 || trimmedUsername.length > 20) {
            return res.status(400).json({
                success: false,
                error: '用户名长度应为2-20个字符'
            });
        }
        
        // 查找用户
        let user = db.prepare(`
            SELECT id, username, nickname, avatar, bio, created_at 
            FROM users WHERE username = ?
        `).get(trimmedUsername);
        
        let isNewUser = false;
        
        // 如果用户不存在，自动创建
        if (!user) {
            console.log(`📝 新用户注册: ${trimmedUsername}`);
            
            const result = db.prepare(`
                INSERT INTO users (username, nickname, avatar, created_at)
                VALUES (?, ?, ?, datetime('now'))
            `).run(trimmedUsername, trimmedUsername, '👤');
            
            user = db.prepare(`
                SELECT id, username, nickname, avatar, bio, created_at 
                FROM users WHERE id = ?
            `).get(result.lastInsertRowid);
            
            isNewUser = true;
            console.log(`✅ 新用户创建成功 - ID: ${user.id}`);
        } else {
            console.log(`✅ 用户登录: ${trimmedUsername} (ID: ${user.id})`);
        }
        
        res.json({
            success: true,
            data: {
                user: user,
                token: `user_${user.id}_${Date.now()}` // 简单的token
            },
            isNewUser: isNewUser,
            message: isNewUser ? '注册成功' : '登录成功'
        });
    } catch (error) {
        console.error('登录/注册失败:', error);
        
        // 处理用户名重复错误
        if (error.message.includes('UNIQUE constraint')) {
            return res.status(409).json({
                success: false,
                error: '用户名已存在'
            });
        }
        
        res.status(500).json({
            success: false,
            error: error.message || '登录失败'
        });
    }
});

// 验证token（可选）
router.get('/verify', (req, res) => {
    try {
        const token = req.headers.authorization?.replace('Bearer ', '');
        const db = req.app.get('db');
        
        if (!token) {
            return res.status(401).json({
                success: false,
                error: '未提供token'
            });
        }
        
        // 简单的token验证
        const userId = parseInt(token.split('_')[1]);
        
        const user = db.prepare(`
            SELECT id, username, nickname, avatar, bio, created_at 
            FROM users WHERE id = ?
        `).get(userId);
        
        if (!user) {
            return res.status(401).json({
                success: false,
                error: 'token无效'
            });
        }
        
        res.json({
            success: true,
            data: { user }
        });
    } catch (error) {
        res.status(401).json({
            success: false,
            error: 'token验证失败'
        });
    }
});

module.exports = router;
