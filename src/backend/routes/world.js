const express = require('express');
const router = express.Router();
const { authMiddleware, optionalAuthMiddleware } = require('../middleware/auth');

// 获取公开的行程地图数据
router.get('/public-journeys', optionalAuthMiddleware, (req, res) => {
    try {
        const user_id = req.userId; // 从token中获取（可选）
        const db = req.app.get('db');

        // 查询所有公开的行程，包括当前用户自己的
        const query = `
            SELECT j.*, u.nickname, u.avatar,
                   (SELECT COUNT(*) FROM comments WHERE journey_id = j.id) as comment_count
            FROM journeys j
            JOIN users u ON j.user_id = u.id
            WHERE j.is_public = 1
            ORDER BY CASE WHEN j.image_url IS NOT NULL THEN 0 ELSE 1 END, j.created_at DESC 
            LIMIT 100
        `;

        const journeys = db.prepare(query).all();

        res.json({ success: true, data: journeys });
    } catch (error) {
        console.error('获取公开行程失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 获取共同去过的地点
router.get('/common-locations', authMiddleware, (req, res) => {
    try {
        const user_id = req.userId; // 从token中获取
        const db = req.app.get('db');

        // 查找用户去过的地点,以及其他用户也去过的地点
        const commonLocations = db.prepare(`
            SELECT 
                j1.location_name,
                j1.location_lat,
                j1.location_lng,
                COUNT(DISTINCT j2.user_id) as friend_count,
                GROUP_CONCAT(DISTINCT u.nickname) as friends
            FROM journeys j1
            JOIN journeys j2 ON j1.location_name = j2.location_name
            JOIN users u ON j2.user_id = u.id
            WHERE j1.user_id = ?
              AND j2.user_id != ?
              AND j2.is_public = 1
            GROUP BY j1.location_name, j1.location_lat, j1.location_lng
            ORDER BY friend_count DESC
        `).all(user_id, user_id);

        res.json({ success: true, data: commonLocations });
    } catch (error) {
        console.error('获取共同地点失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 获取某个地点的所有记录（每个好友只显示一条最新记录）
router.get('/location-journeys', optionalAuthMiddleware, (req, res) => {
    try {
        const { location_name } = req.query;
        const user_id = req.userId; // 从token中获取（可选）
        const db = req.app.get('db');

        if (!location_name) {
            return res.status(400).json({ success: false, error: '缺少参数: location_name' });
        }

        // 使用子查询获取每个用户在该地点的最新记录ID
        let query = `
            SELECT j.*, u.nickname, u.avatar,
                   (SELECT COUNT(*) FROM movies WHERE journey_id = j.id) as movie_count
            FROM journeys j
            JOIN users u ON j.user_id = u.id
            WHERE j.location_name = ? 
              AND j.is_public = 1
              AND j.id IN (
                  SELECT MAX(id) 
                  FROM journeys 
                  WHERE location_name = ? AND is_public = 1
                  GROUP BY user_id
              )
        `;

        const params = [location_name, location_name];

        if (user_id) {
            query += ' ORDER BY CASE WHEN j.user_id = ? THEN 0 ELSE 1 END, j.created_at DESC';
            params.push(user_id);
        } else {
            query += ' ORDER BY j.created_at DESC';
        }

        const journeys = db.prepare(query).all(...params);

        res.json({ success: true, data: journeys });
    } catch (error) {
        console.error('获取地点行程失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 添加评论
router.post('/comment', authMiddleware, (req, res) => {
    try {
        const { journey_id, content } = req.body;
        const user_id = req.userId; // 从token中获取，忽略req.body中的user_id

        if (!journey_id || !content) {
            return res.status(400).json({ success: false, error: '缺少必要参数' });
        }

        const db = req.app.get('db');

        const result = db.prepare(`
            INSERT INTO comments (journey_id, user_id, content)
            VALUES (?, ?, ?)
        `).run(journey_id, user_id, content);

        const comment = db.prepare(`
            SELECT c.*, u.nickname, u.avatar
            FROM comments c
            JOIN users u ON c.user_id = u.id
            WHERE c.id = ?
        `).get(result.lastInsertRowid);

        res.json({ success: true, data: comment });
    } catch (error) {
        console.error('添加评论失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 获取行程的所有评论
router.get('/comments/:journey_id', (req, res) => {
    try {
        const { journey_id } = req.params;
        const db = req.app.get('db');

        const comments = db.prepare(`
            SELECT c.*, u.nickname, u.avatar
            FROM comments c
            JOIN users u ON c.user_id = u.id
            WHERE c.journey_id = ?
            ORDER BY c.created_at DESC
        `).all(journey_id);

        res.json({ success: true, data: comments });
    } catch (error) {
        console.error('获取评论失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 删除评论
router.delete('/comment/:id', authMiddleware, (req, res) => {
    try {
        const { id } = req.params;
        const user_id = req.userId; // 从token中获取
        const db = req.app.get('db');

        // 验证是否是评论作者
        const comment = db.prepare('SELECT * FROM comments WHERE id = ? AND user_id = ?').get(id, user_id);
        
        if (!comment) {
            return res.status(403).json({ success: false, error: '无权删除此评论' });
        }

        db.prepare('DELETE FROM comments WHERE id = ?').run(id);

        res.json({ success: true, message: '评论已删除' });
    } catch (error) {
        console.error('删除评论失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 获取商家推广的地点
router.get('/promoted-locations', (req, res) => {
    try {
        const db = req.app.get('db');

        const promotedLocations = db.prepare(`
            SELECT * FROM merchant_promotions
            WHERE (start_date IS NULL OR start_date <= datetime('now'))
              AND (end_date IS NULL OR end_date >= datetime('now'))
            ORDER BY priority_level DESC
        `).all();

        res.json({ success: true, data: promotedLocations });
    } catch (error) {
        console.error('获取推广地点失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
