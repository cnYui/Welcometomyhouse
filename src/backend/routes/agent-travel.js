const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middleware/auth');

router.get('/status', authMiddleware, (req, res) => {
    try {
        const user_id = req.userId; // 从token中获取
        const db = req.app.get('db');

        const stats = db.prepare(`
            SELECT 
                COUNT(DISTINCT DATE(created_at)) as travel_days,
                COUNT(DISTINCT location_name) as visited_cities,
                COUNT(*) as diary_count
            FROM agent_diaries
            WHERE user_id = ?
        `).get(user_id);

        const currentTravel = db.prepare(`
            SELECT location_name, is_traveling
            FROM agent_status
            WHERE user_id = ?
        `).get(user_id);

        const recentDiaries = db.prepare(`
            SELECT id, location_name, location_lng, location_lat, content, 
                   weather, mood, created_at
            FROM agent_diaries
            WHERE user_id = ?
            ORDER BY created_at DESC
            LIMIT 20
        `).all(user_id);

        res.json({
            success: true,
            data: {
                travel_days: stats.travel_days || 0,
                visited_cities: stats.visited_cities || 0,
                diary_count: stats.diary_count || 0,
                current_location: currentTravel?.location_name || null,
                is_traveling: currentTravel?.is_traveling === 1,
                diaries: recentDiaries
            }
        });
    } catch (error) {
        console.error('获取分身状态失败:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

router.post('/start', authMiddleware, async (req, res) => {
    try {
        const user_id = req.userId; // 从token中获取
        const db = req.app.get('db');

        const destinations = [
            { name: '北京', lng: 116.4074, lat: 39.9042 },
            { name: '上海', lng: 121.4737, lat: 31.2304 },
            { name: '广州', lng: 113.2644, lat: 23.1291 },
            { name: '成都', lng: 104.0668, lat: 30.5728 },
            { name: '杭州', lng: 120.1551, lat: 30.2741 },
            { name: '西安', lng: 108.9398, lat: 34.3416 },
            { name: '重庆', lng: 106.5516, lat: 29.5630 },
            { name: '南京', lng: 118.7969, lat: 32.0603 },
            { name: '武汉', lng: 114.3055, lat: 30.5931 },
            { name: '厦门', lng: 118.0894, lat: 24.4798 },
            { name: '青岛', lng: 120.3826, lat: 36.0671 },
            { name: '大理', lng: 100.2251, lat: 25.5969 },
            { name: '丽江', lng: 100.2330, lat: 26.8721 },
            { name: '三亚', lng: 109.5122, lat: 18.2528 }
        ];

        const destination = destinations[Math.floor(Math.random() * destinations.length)];

        db.prepare(`
            INSERT OR REPLACE INTO agent_status (user_id, location_name, is_traveling, last_update)
            VALUES (?, ?, 1, datetime('now'))
        `).run(user_id, destination.name);

        const diary = await generateDiary(destination.name);
        
        db.prepare(`
            INSERT INTO agent_diaries (user_id, location_name, location_lng, location_lat, content, weather, mood, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
        `).run(
            user_id,
            destination.name,
            destination.lng,
            destination.lat,
            diary.content,
            diary.weather,
            diary.mood
        );

        res.json({
            success: true,
            message: '分身已出发',
            data: {
                destination: destination.name,
                location_lng: destination.lng,
                location_lat: destination.lat
            }
        });
    } catch (error) {
        console.error('启动旅行失败:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

router.post('/stop', authMiddleware, (req, res) => {
    try {
        const user_id = req.userId; // 从token中获取
        const db = req.app.get('db');

        // 1. 更新 agent_status
        db.prepare(`
            UPDATE agent_status
            SET is_traveling = 0, last_update = datetime('now')
            WHERE user_id = ?
        `).run(user_id);

        // 2. 取消当前活跃的旅行计划
        db.prepare(`
            UPDATE travel_plans
            SET plan_status = 'cancelled', completed_at = datetime('now')
            WHERE user_id = ? AND plan_status = 'active'
        `).run(user_id);

        // 3. 删除旅行进度
        db.prepare(`
            DELETE FROM travel_progress
            WHERE user_id = ?
        `).run(user_id);

        console.log(`✅ 用户 ${user_id} 已结束旅行`);

        res.json({
            success: true,
            message: '分身已返回'
        });
    } catch (error) {
        console.error('停止旅行失败:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

router.get('/diary/:id', (req, res) => {
    try {
        const { id } = req.params;
        const db = req.app.get('db');

        const diary = db.prepare(`
            SELECT id, location_name, location_lng, location_lat, content, 
                   weather, mood, created_at
            FROM agent_diaries
            WHERE id = ?
        `).get(id);

        if (!diary) {
            return res.status(404).json({
                success: false,
                error: '日记不存在'
            });
        }

        res.json({
            success: true,
            data: diary
        });
    } catch (error) {
        console.error('获取日记失败:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

async function generateDiary(locationName) {
    const weathers = ['晴朗☀️', '多云⛅', '小雨🌧️', '阴天☁️', '微风🍃'];
    const moods = ['开心😊', '兴奋🤩', '平静😌', '惊喜😲', '放松😎'];
    
    const templates = [
        `今天来到了${locationName}，这里的风景真是令人惊叹！街道上人来人往，充满了生活的气息。我在这里品尝了当地的特色美食，感受到了不一样的文化氛围。`,
        `${locationName}给我留下了深刻的印象。漫步在古老的街巷中，每一个转角都有新的发现。当地人非常热情友好，让我感到格外温暖。`,
        `抵达${locationName}的第一天，就被这里独特的魅力所吸引。无论是建筑风格还是人文景观，都让我流连忘返。期待明天继续探索这座城市。`,
        `在${locationName}度过了充实的一天。参观了几个著名景点，拍了很多照片。这里的美景让我忘记了旅途的疲惫，只想好好享受当下。`,
        `${locationName}真是一个值得细细品味的地方。今天尝试了当地的交通工具，体验了最地道的生活方式。每一次旅行都是一次成长。`
    ];

    const content = templates[Math.floor(Math.random() * templates.length)];
    
    return {
        content: content,
        weather: weathers[Math.floor(Math.random() * weathers.length)],
        mood: moods[Math.floor(Math.random() * moods.length)]
    };
}

module.exports = router;
