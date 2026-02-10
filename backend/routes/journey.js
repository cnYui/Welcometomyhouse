const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { transcribeAudio } = require('../services/stepfun');
const { getCityFromAttraction } = require('../database/city-attractions-map');

// 配置文件上传
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = process.env.UPLOAD_PATH || './uploads';
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        cb(null, `${uuidv4()}${ext}`);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10485760 }
});

// 获取所有行程记录
router.get('/', (req, res) => {
    try {
        const { user_id = 1, is_public } = req.query;
        const db = req.app.get('db');

        let query = 'SELECT * FROM journeys WHERE user_id = ?';
        const params = [user_id];

        if (is_public !== undefined) {
            query += ' AND is_public = ?';
            params.push(parseInt(is_public));
        }

        query += ' ORDER BY visit_time DESC';

        const journeys = db.prepare(query).all(...params);
        res.json({ success: true, data: journeys });
    } catch (error) {
        console.error('获取行程失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 获取指定日期的行程
router.get('/by-date/:date', (req, res) => {
    try {
        const { date } = req.params;
        const { user_id = 1 } = req.query;
        const db = req.app.get('db');

        const journeys = db.prepare(`
            SELECT * FROM journeys 
            WHERE user_id = ? AND DATE(visit_time) = DATE(?)
            ORDER BY visit_time ASC
        `).all(user_id, date);

        res.json({ success: true, data: journeys });
    } catch (error) {
        console.error('获取日期行程失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 获取行程详情
router.get('/:id', (req, res) => {
    try {
        const { id } = req.params;
        const db = req.app.get('db');

        const journey = db.prepare('SELECT * FROM journeys WHERE id = ?').get(id);
        
        if (!journey) {
            return res.status(404).json({ success: false, error: '行程不存在' });
        }

        // 获取关联的大片
        const movies = db.prepare('SELECT * FROM movies WHERE journey_id = ?').all(id);
        
        // 获取评论
        const comments = db.prepare(`
            SELECT c.*, u.nickname, u.avatar 
            FROM comments c 
            JOIN users u ON c.user_id = u.id 
            WHERE c.journey_id = ?
            ORDER BY c.created_at DESC
        `).all(id);

        res.json({
            success: true,
            data: {
                ...journey,
                movies,
                comments
            }
        });
    } catch (error) {
        console.error('获取行程详情失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 创建行程记录
router.post('/', upload.single('image'), async (req, res) => {
    try {
        const {
            user_id = 1,
            title,
            location_name,
            location_lat,
            location_lng,
            description,
            mood,
            mood_detail,
            visit_time,
            is_public = 1
        } = req.body;

        const db = req.app.get('db');
        
        const image_url = req.file ? `/uploads/${req.file.filename}` : null;

        const result = db.prepare(`
            INSERT INTO journeys (
                user_id, title, location_name, location_lat, location_lng,
                image_url, description, mood, mood_detail, visit_time, is_public
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            user_id, title, location_name, location_lat, location_lng,
            image_url, description, mood, mood_detail, visit_time, is_public
        );

        const journey = db.prepare('SELECT * FROM journeys WHERE id = ?').get(result.lastInsertRowid);

        res.json({ success: true, data: journey });
    } catch (error) {
        console.error('创建行程失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 语音转文字
router.post('/voice-to-text', upload.single('audio'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, error: '请上传音频文件' });
        }

        const audioPath = req.file.path;
        const text = await transcribeAudio(audioPath);

        // 删除临时音频文件
        fs.unlinkSync(audioPath);

        res.json({ success: true, data: { text } });
    } catch (error) {
        console.error('语音转文字失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 更新行程
router.put('/:id', upload.single('image'), (req, res) => {
    try {
        const { id } = req.params;
        const {
            title,
            location_name,
            location_lat,
            location_lng,
            description,
            mood,
            mood_detail,
            visit_time,
            is_public
        } = req.body;

        const db = req.app.get('db');

        let image_url = req.body.image_url;
        if (req.file) {
            image_url = `/uploads/${req.file.filename}`;
        }

        db.prepare(`
            UPDATE journeys SET
                title = ?, location_name = ?, location_lat = ?, location_lng = ?,
                image_url = ?, description = ?, mood = ?, mood_detail = ?,
                visit_time = ?, is_public = ?
            WHERE id = ?
        `).run(
            title, location_name, location_lat, location_lng,
            image_url, description, mood, mood_detail,
            visit_time, is_public, id
        );

        const journey = db.prepare('SELECT * FROM journeys WHERE id = ?').get(id);

        res.json({ success: true, data: journey });
    } catch (error) {
        console.error('更新行程失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 删除行程
router.delete('/:id', (req, res) => {
    try {
        const { id } = req.params;
        const db = req.app.get('db');

        // 级联删除：先删除关联的评论和大片
        console.log(`🗑️ 开始删除行程ID: ${id}`);
        
        // 1. 删除关联的评论
        const commentsDeleted = db.prepare('DELETE FROM comments WHERE journey_id = ?').run(id);
        console.log(`  删除了${commentsDeleted.changes}条评论`);
        
        // 2. 删除关联的大片
        const moviesDeleted = db.prepare('DELETE FROM movies WHERE journey_id = ?').run(id);
        console.log(`  删除了${moviesDeleted.changes}条大片`);
        
        // 3. 删除行程记录
        const journeyDeleted = db.prepare('DELETE FROM journeys WHERE id = ?').run(id);
        console.log(`  删除了行程记录`);

        res.json({ success: true, message: '行程已删除' });
    } catch (error) {
        console.error('删除行程失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 获取行程统计
router.get('/stats/:user_id', (req, res) => {
    try {
        const { user_id } = req.params;
        const db = req.app.get('db');

        // 获取所有行程
        const journeys = db.prepare(`
            SELECT location_name FROM journeys WHERE user_id = ?
        `).all(user_id);

        // 使用智能城市识别系统提取城市
        const cities = new Set();
        journeys.forEach(journey => {
            const city = getCityFromAttraction(journey.location_name);
            if (city) {
                cities.add(city);
            }
        });

        const stats = {
            total_journeys: journeys.length,
            total_locations: cities.size,  // 不重复的城市数量
            total_days: db.prepare(`
                SELECT COUNT(DISTINCT DATE(visit_time)) as count 
                FROM journeys WHERE user_id = ?
            `).get(user_id).count
        };

        console.log(`📊 统计信息 - 记录数:${stats.total_journeys}, 城市数:${stats.total_locations}, 天数:${stats.total_days}`);
        console.log(`🌆 识别的城市:`, Array.from(cities));

        res.json({ success: true, data: stats });
    } catch (error) {
        console.error('获取统计失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
