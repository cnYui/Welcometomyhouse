const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { transcribeAudio } = require('../services/stepfun');
const { getCityFromAttraction } = require('../database/city-attractions-map');
const { inferCityFromLocation } = require('../services/city-inference');
const { authMiddleware } = require('../middleware/auth');

// 配置文件上传 - 使用绝对路径确保文件保存在正确位置
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        // 使用绝对路径，相对于当前文件所在目录
        const uploadDir = path.join(__dirname, '../uploads');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        console.log('📁 上传目录:', uploadDir);
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase(); // 统一使用小写扩展名
        const filename = `${uuidv4()}${ext}`;
        console.log('📝 保存文件名:', filename);
        cb(null, filename);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10485760 }
});

// 获取所有行程记录
router.get('/', authMiddleware, (req, res) => {
    try {
        const { is_public } = req.query;
        const user_id = req.userId; // 从token中获取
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

// 获取行程统计（必须在 /:id 之前定义）
router.get('/stats', authMiddleware, (req, res) => {
    try {
        const user_id = req.userId; // 从token中获取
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

// 获取指定日期的行程
router.get('/by-date/:date', authMiddleware, (req, res) => {
    try {
        const { date } = req.params;
        const user_id = req.userId; // 从token中获取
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
router.get('/:id', authMiddleware, (req, res) => {
    try {
        const { id } = req.params;
        const user_id = req.userId; // 从token中获取
        const db = req.app.get('db');

        // 验证是否是记录所有者或记录是公开的
        const journey = db.prepare('SELECT * FROM journeys WHERE id = ?').get(id);
        
        if (!journey) {
            return res.status(404).json({ success: false, error: '行程不存在' });
        }

        // 如果不是所有者且记录不公开，则无权访问
        if (journey.user_id !== user_id && !journey.is_public) {
            return res.status(403).json({ success: false, error: '无权访问此行程' });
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
router.post('/', authMiddleware, upload.single('image'), async (req, res) => {
    try {
        const {
            title,
            location_name,
            location_lat,
            location_lng,
            description,
            mood,
            mood_detail,
            visit_time,
            is_public = 1,
            city // 可选的城市字段
        } = req.body;

        // 只从token中获取user_id，忽略req.body中的user_id
        const user_id = req.userId;
        console.log('📝 创建行程 - user_id:', user_id, 'type:', typeof user_id);
        
        if (!user_id) {
            return res.status(400).json({ 
                success: false, 
                error: '无法获取用户ID，请重新登录' 
            });
        }
        
        const db = req.app.get('db');
        
        // 检查外键是否启用
        const fkStatus = db.pragma('foreign_keys');
        console.log('🔍 外键状态:', fkStatus);
        
        // 检查用户是否存在
        const userExists = db.prepare('SELECT id FROM users WHERE id = ?').get(user_id);
        console.log('👤 用户存在检查:', userExists ? '✅ 存在' : '❌ 不存在', userExists);
        
        const image_url = req.file ? `/uploads/${req.file.filename}` : null;
        
        // 自动推断城市（如果未提供）
        let inferredCity = city;
        if (!inferredCity && location_name) {
            console.log(`🏙️ 自动推断城市: ${location_name}`);
            
            // 方法1：使用现有的 getCityFromAttraction
            inferredCity = getCityFromAttraction(location_name);
            
            // 方法2：如果方法1失败，使用新的城市推断服务
            if (!inferredCity) {
                inferredCity = await inferCityFromLocation(location_name);
            }
            
            if (inferredCity) {
                console.log(`✅ 推断城市成功: ${inferredCity}`);
            } else {
                console.warn(`⚠️ 无法推断城市: ${location_name}`);
            }
        }

        const result = db.prepare(`
            INSERT INTO journeys (
                user_id, title, location_name, location_lat, location_lng,
                image_url, description, mood, mood_detail, visit_time, is_public, city
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            user_id, title, location_name, location_lat, location_lng,
            image_url, description, mood, mood_detail, visit_time, is_public, inferredCity
        );

        const journey = db.prepare('SELECT * FROM journeys WHERE id = ?').get(result.lastInsertRowid);

        res.json({ success: true, data: journey });
    } catch (error) {
        console.error('创建行程失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 语音转文字
router.post('/voice-to-text', authMiddleware, upload.single('audio'), async (req, res) => {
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
router.put('/:id', authMiddleware, upload.single('image'), (req, res) => {
    try {
        const { id } = req.params;
        const user_id = req.userId; // 从token中获取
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

        // 先验证是否是记录所有者
        const journey = db.prepare('SELECT * FROM journeys WHERE id = ? AND user_id = ?').get(id, user_id);
        
        if (!journey) {
            return res.status(403).json({ success: false, error: '无权修改此行程' });
        }

        let image_url = req.body.image_url;
        if (req.file) {
            image_url = `/uploads/${req.file.filename}`;
        }

        db.prepare(`
            UPDATE journeys SET
                title = ?, location_name = ?, location_lat = ?, location_lng = ?,
                image_url = ?, description = ?, mood = ?, mood_detail = ?,
                visit_time = ?, is_public = ?
            WHERE id = ? AND user_id = ?
        `).run(
            title, location_name, location_lat, location_lng,
            image_url, description, mood, mood_detail,
            visit_time, is_public, id, user_id
        );

        const updatedJourney = db.prepare('SELECT * FROM journeys WHERE id = ?').get(id);

        res.json({ success: true, data: updatedJourney });
    } catch (error) {
        console.error('更新行程失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 删除行程
router.delete('/:id', authMiddleware, (req, res) => {
    try {
        const { id } = req.params;
        const user_id = req.userId; // 从token中获取
        const db = req.app.get('db');

        // 先验证是否是记录所有者
        const journey = db.prepare('SELECT * FROM journeys WHERE id = ? AND user_id = ?').get(id, user_id);
        
        if (!journey) {
            return res.status(403).json({ success: false, error: '无权删除此行程' });
        }

        // 级联删除：先删除关联的评论和大片
        console.log(`🗑️ 开始删除行程ID: ${id}`);
        
        // 1. 删除关联的评论
        const commentsDeleted = db.prepare('DELETE FROM comments WHERE journey_id = ?').run(id);
        console.log(`  删除了${commentsDeleted.changes}条评论`);
        
        // 2. 删除关联的大片
        const moviesDeleted = db.prepare('DELETE FROM movies WHERE journey_id = ?').run(id);
        console.log(`  删除了${moviesDeleted.changes}条大片`);
        
        // 3. 删除行程记录
        const journeyDeleted = db.prepare('DELETE FROM journeys WHERE id = ? AND user_id = ?').run(id, user_id);
        console.log(`  删除了行程记录`);

        res.json({ success: true, message: '行程已删除' });
    } catch (error) {
        console.error('删除行程失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 推断并更新 journey 的城市字段
router.post('/infer-city', authMiddleware, async (req, res) => {
    try {
        const { journeyId, locationName } = req.body;
        const user_id = req.userId;
        const db = req.app.get('db');
        
        if (!journeyId || !locationName) {
            return res.status(400).json({ 
                success: false, 
                error: '缺少必需参数: journeyId, locationName' 
            });
        }
        
        console.log(`🏙️ 推断城市: journeyId=${journeyId}, locationName=${locationName}`);
        
        // 验证 journey 是否属于当前用户
        const journey = db.prepare('SELECT * FROM journeys WHERE id = ? AND user_id = ?').get(journeyId, user_id);
        
        if (!journey) {
            return res.status(404).json({ 
                success: false, 
                error: '行程不存在或无权访问' 
            });
        }
        
        // 如果已经有 city 字段，直接返回
        if (journey.city) {
            return res.json({ 
                success: true, 
                data: { city: journey.city },
                cached: true
            });
        }
        
        // 推断城市
        let city = getCityFromAttraction(locationName);
        
        if (!city) {
            city = await inferCityFromLocation(locationName);
        }
        
        if (city) {
            // 更新数据库
            db.prepare('UPDATE journeys SET city = ? WHERE id = ?').run(city, journeyId);
            
            console.log(`✅ 推断城市成功并已更新: ${city}`);
            
            return res.json({ 
                success: true, 
                data: { city },
                cached: false
            });
        } else {
            console.warn(`⚠️ 无法推断城市: ${locationName}`);
            
            return res.json({ 
                success: false, 
                error: '无法推断城市',
                data: { city: null }
            });
        }
        
    } catch (error) {
        console.error('❌ 推断城市失败:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

module.exports = router;

