require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDatabase } = require('./database/init');
const { seedMockFriendData } = require('./database/seed-mock-data');
const { seedMerchantData } = require('./database/seed-merchant-data');
const { authMiddleware } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 7860;

// 初始化数据库
const db = initDatabase();
app.set('db', db);

// 生成模拟数据（已禁用 - 2026-03-07）
// 注释原因：只保留真实用户数据（youyi, eryu, wyr），不再生成模拟好友数据
/*
try {
    console.log('🌟 检查并生成模拟数据...');
    seedMockFriendData();
} catch (error) {
    console.log('⚠️ 模拟好友数据生成跳过（可能已存在）:', error.message);
}

try {
    seedMerchantData();
} catch (error) {
    console.log('⚠️ 模拟商家数据生成跳过（可能已存在）:', error.message);
}
*/

// 中间件 - 配置CORS允许跨域访问
// 支持本地开发和部署环境
const allowedOrigins = [
    'http://localhost:3100',
    'http://localhost:3101', 
    'http://localhost:3102',
    'http://127.0.0.1:3100',
    // 添加部署环境的域名（支持任意端口）
    /^http:\/\/47\.117\.246\.30:\d+$/,
    /^https:\/\/47\.117\.246\.30:\d+$/,
    // 支持魔搭创空间域名
    /^https?:\/\/.*\.modelscope\.cn$/
];

app.use(cors({
    origin: function(origin, callback) {
        // 允许没有 origin 的请求（如 Postman、服务器端请求）
        if (!origin) return callback(null, true);
        
        // 检查是否在允许列表中
        const isAllowed = allowedOrigins.some(allowed => {
            if (typeof allowed === 'string') {
                return origin === allowed;
            } else if (allowed instanceof RegExp) {
                return allowed.test(origin);
            }
            return false;
        });
        
        if (isAllowed) {
            callback(null, true);
        } else {
            console.log('⚠️ CORS blocked origin:', origin);
            callback(null, true); // 开发阶段允许所有来源，生产环境可以改为 callback(new Error('Not allowed by CORS'))
        }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 静态文件服务 - 提供上传文件和资源文件
// uploads 目录在 src/backend/uploads
// 为静态文件添加CORS头，允许前端跨域访问
app.use('/uploads', (req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
        return res.sendStatus(200);
    }
    next();
}, express.static(path.join(__dirname, 'uploads')));

app.use('/assets', (req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
        return res.sendStatus(200);
    }
    next();
}, express.static(path.join(__dirname, '../../assets')));

// API 路由
app.use('/api/auth', require('./routes/auth'));
app.use('/api/journeys', require('./routes/journey'));
app.use('/api/movies', require('./routes/movie'));
app.use('/api/world', require('./routes/world'));
app.use('/api/agent-travel', require('./routes/agent-travel'));
app.use('/api/travel-plans', authMiddleware, require('./routes/travel-plans'));
app.use('/api/memories', authMiddleware, require('./routes/memories'));
app.use('/api/diaries', authMiddleware, require('./routes/diaries'));
app.use('/api/secondme', require('./routes/secondme'));
app.use('/api/images', require('./routes/images'));
app.use('/api/chatrooms', authMiddleware, require('./routes/chatrooms'));
app.use('/api/sparks', authMiddleware, require('./routes/sparks'));

// 健康检查
app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        message: 'Welcome to my house API is running',
        timestamp: new Date().toISOString()
    });
});

// 获取默认用户信息
app.get('/api/user', (req, res) => {
    try {
        const user = db.prepare('SELECT * FROM users WHERE id = 1').get();
        res.json({ success: true, data: user });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// 获取所有用户
app.get('/api/users', (req, res) => {
    try {
        const users = db.prepare('SELECT * FROM users').all();
        res.json({ success: true, data: users });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// 创建新用户
app.post('/api/users', (req, res) => {
    try {
        const { username, nickname, avatar } = req.body;
        
        if (!username) {
            return res.status(400).json({ 
                success: false, 
                error: '用户名不能为空' 
            });
        }

        // 检查用户名是否已存在
        const existingUser = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
        if (existingUser) {
            return res.status(409).json({ 
                success: false, 
                error: '用户名已存在',
                code: 'USERNAME_EXISTS'
            });
        }

        const result = db.prepare(`
            INSERT INTO users (username, nickname, avatar, created_at)
            VALUES (?, ?, ?, datetime('now'))
        `).run(username, nickname || username, avatar || null);

        const newUser = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);

        res.json({ 
            success: true, 
            data: newUser,
            message: '用户创建成功'
        });
    } catch (error) {
        console.error('创建用户失败:', error);
        // 识别 UNIQUE constraint 错误
        if (error.message.includes('UNIQUE constraint')) {
            return res.status(409).json({ 
                success: false, 
                error: '用户名已存在',
                code: 'USERNAME_EXISTS'
            });
        }
        res.status(500).json({ success: false, error: error.message });
    }
});

// 创建 agent（设置用户旅行状态）
app.post('/api/agents', (req, res) => {
    try {
        const { userId, name, currentLocation } = req.body;

        if (!userId) {
            return res.status(400).json({ success: false, error: '用户ID不能为空' });
        }

        // 检查用户是否存在
        const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
        if (!user) {
            return res.status(404).json({ success: false, error: '用户不存在' });
        }

        // 更新或插入 agent_status
        const existingAgent = db.prepare('SELECT * FROM agent_status WHERE user_id = ?').get(userId);

        if (existingAgent) {
            // 更新现有记录
            db.prepare(`
                UPDATE agent_status 
                SET location_name = ?, is_traveling = 1, last_update = datetime('now')
                WHERE user_id = ?
            `).run(currentLocation?.name || null, userId);
        } else {
            // 插入新记录
            db.prepare(`
                INSERT INTO agent_status (user_id, location_name, is_traveling, last_update)
                VALUES (?, ?, 1, datetime('now'))
            `).run(userId, currentLocation?.name || null);
        }

        // 返回更新后的 agent 数据
        const agent = db.prepare(`
            SELECT u.id, u.username, u.nickname, u.avatar, u.created_at,
                   a.location_name, a.is_traveling, a.last_update
            FROM users u
            LEFT JOIN agent_status a ON u.id = a.user_id
            WHERE u.id = ?
        `).get(userId);

        res.json({ success: true, data: agent, message: 'Agent创建成功' });
    } catch (error) {
        console.error('创建Agent失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 获取所有 agents
app.get('/api/agents', (req, res) => {
    try {
        const agents = db.prepare(`
            SELECT u.id, u.username, u.nickname, u.avatar, u.created_at,
                   a.location_name, a.is_traveling, a.last_update
            FROM users u
            LEFT JOIN agent_status a ON u.id = a.user_id
        `).all();

        res.json({ success: true, data: agents });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// 获取正在旅行的 agents（必须在 /:id 之前）
app.get('/api/agents/traveling', (req, res) => {
    try {
        const travelingAgents = db.prepare(`
            SELECT u.id, u.username, u.nickname, u.avatar,
                   a.location_name, a.last_update,
                   tp.destination, tp.travel_mode
            FROM users u
            INNER JOIN agent_status a ON u.id = a.user_id
            LEFT JOIN travel_plans tp ON u.id = tp.user_id AND tp.plan_status = 'active'
            WHERE a.is_traveling = 1
        `).all();

        res.json({ success: true, data: travelingAgents });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// 获取指定用户的agent信息
app.get('/api/agents/user/:userId', (req, res) => {
    try {
        const { userId } = req.params;
        
        const agent = db.prepare(`
            SELECT u.id, u.username, u.nickname, u.avatar, u.created_at,
                   a.location_name, a.is_traveling, a.last_update
            FROM users u
            LEFT JOIN agent_status a ON u.id = a.user_id
            WHERE u.id = ?
        `).get(userId);

        if (!agent) {
            return res.status(404).json({ success: false, error: '用户不存在' });
        }

        res.json({ success: true, data: agent });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// 添加缺失的 agent API 路由
app.get('/api/agents/:id', (req, res) => {
    try {
        const { id } = req.params;
        
        const agent = db.prepare(`
            SELECT u.id, u.username, u.nickname, u.avatar, u.created_at,
                   a.location_name, a.is_traveling, a.last_update
            FROM users u
            LEFT JOIN agent_status a ON u.id = a.user_id
            WHERE u.id = ?
        `).get(id);

        if (!agent) {
            return res.status(404).json({ success: false, error: 'Agent不存在' });
        }

        res.json({ success: true, data: agent });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/agents/:id/travel', (req, res) => {
    try {
        const { id } = req.params;
        const { destination } = req.body;

        if (!destination) {
            return res.status(400).json({ success: false, error: '目的地不能为空' });
        }

        // 更新 agent_status
        const result = db.prepare(`
            UPDATE agent_status 
            SET is_traveling = 1, last_update = datetime('now')
            WHERE user_id = ?
        `).run(id);

        if (result.changes === 0) {
            return res.status(404).json({ success: false, error: 'Agent不存在' });
        }

        res.json({ success: true, message: '开始旅行' });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/agents/:id/stop-travel', (req, res) => {
    try {
        const { id } = req.params;

        // 更新 agent_status
        const result = db.prepare(`
            UPDATE agent_status 
            SET is_traveling = 0, last_update = datetime('now')
            WHERE user_id = ?
        `).run(id);

        if (result.changes === 0) {
            return res.status(404).json({ success: false, error: 'Agent不存在' });
        }

        res.json({ success: true, message: '结束旅行' });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

app.put('/api/agents/:id/status', (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        // status 可以是 'idle' 或 'traveling'
        const is_traveling = status === 'traveling' ? 1 : 0;

        const result = db.prepare(`
            UPDATE agent_status 
            SET is_traveling = ?, last_update = datetime('now')
            WHERE user_id = ?
        `).run(is_traveling, id);

        if (result.changes === 0) {
            return res.status(404).json({ success: false, error: 'Agent不存在' });
        }

        res.json({ success: true, message: '状态更新成功' });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// 重置用户所有数据
app.post('/api/user/reset', authMiddleware, (req, res) => {
    try {
        const user_id = req.userId; // 从token中获取
        
        console.log(`🗑️ 开始重置用户 ${user_id} 的所有数据...`);
        
        // 级联删除所有数据
        const commentsDeleted = db.prepare('DELETE FROM comments WHERE journey_id IN (SELECT id FROM journeys WHERE user_id = ?)').run(user_id);
        console.log(`  删除了 ${commentsDeleted.changes} 条评论`);
        
        const moviesDeleted = db.prepare('DELETE FROM movies WHERE user_id = ?').run(user_id);
        console.log(`  删除了 ${moviesDeleted.changes} 条大片`);
        
        const journeysDeleted = db.prepare('DELETE FROM journeys WHERE user_id = ?').run(user_id);
        console.log(`  删除了 ${journeysDeleted.changes} 条行程记录`);
        
        console.log(`✅ 用户数据重置完成`);
        
        res.json({ 
            success: true, 
            message: '所有数据已清空',
            deleted: {
                journeys: journeysDeleted.changes,
                movies: moviesDeleted.changes,
                comments: commentsDeleted.changes
            }
        });
    } catch (error) {
        console.error('重置数据失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 前端路由已移除 - 前端独立运行在3000端口

// 404 处理
app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: '页面不存在'
    });
});

// 错误处理中间件
app.use((err, req, res, next) => {
    console.error('服务器错误:', err);
    res.status(500).json({
        success: false,
        error: err.message || '服务器内部错误'
    });
});

// 启动服务器（监听所有网络接口）
const HOST = process.env.HOST || '0.0.0.0';
app.listen(PORT, HOST, () => {
    console.log(`
╔═══════════════════════════════════════════════════╗
║                                                   ║
║   🏠 Welcome to my house - 欢迎来到,我的主场        ║
║                                                   ║
║   🚀 服务器已启动                                   ║
║   📍 地址: http://${HOST}:${PORT}                  ║
║   📊 数据库: SQLite                                 ║
║   🤖 AI服务: 已就绪                                  ║
║                                                   ║
╚═══════════════════════════════════════════════════╝
    `);
    
    // 🔥 启动旅行进度自动推进定时任务
    startTravelProgressAutoAdvance();
});

// 🔥 旅行进度自动推进定时任务
function startTravelProgressAutoAdvance() {
    console.log('⏰ 启动旅行进度自动推进定时任务（每30秒检查一次）');
    
    // 立即执行一次
    checkAndAdvanceTravelProgress();
    
    // 每30秒执行一次
    setInterval(() => {
        checkAndAdvanceTravelProgress();
    }, 30000);
}

async function checkAndAdvanceTravelProgress() {
    try {
        // 获取所有正在旅行的用户
        const travelingUsers = db.prepare(`
            SELECT 
                tprog.user_id, 
                tprog.plan_id, 
                tprog.step_index,
                tprog.expected_complete_time,
                tprog.progress_status,
                tp.daily_plans,
                tp.destination,
                tp.estimated_days
            FROM travel_progress tprog
            INNER JOIN travel_plans tp ON tprog.plan_id = tp.id
            WHERE tprog.progress_status = 'traveling'
              AND tprog.expected_complete_time IS NOT NULL
        `).all();
        
        if (travelingUsers.length === 0) {
            return; // 没有正在旅行的用户
        }
        
        const now = new Date();
        let advancedCount = 0;
        
        for (const user of travelingUsers) {
            const expectedTime = new Date(user.expected_complete_time);
            
            // 检查是否已过期
            if (now >= expectedTime) {
                console.log(`⏰ 用户 ${user.user_id} 的景点已过期，自动推进...`);
                
                const dailyPlans = JSON.parse(user.daily_plans);
                const currentSpot = dailyPlans[user.step_index];
                const nextIndex = user.step_index + 1;
                
                if (nextIndex < dailyPlans.length) {
                    // 还有下一个景点
                    const nextSpot = dailyPlans[nextIndex];
                    
                    // 计算下一个景点的预计完成时间（测试模式：5秒）
                    const duration = 5 / 60; // 5秒 = 5/60 分钟
                    const nextExpectedTime = new Date(now.getTime() + 5 * 1000); // 5秒
                    
                    // 更新进度
                    db.prepare(`
                        UPDATE travel_progress 
                        SET current_day = ?, step_index = ?, location = ?, 
                            expected_complete_time = ?, last_update = datetime('now')
                        WHERE user_id = ?
                    `).run(nextSpot.day, nextIndex, nextSpot.location, nextExpectedTime.toISOString(), user.user_id);
                    
                    console.log(`✅ 用户 ${user.user_id} 已推进到: ${nextSpot.location} (第${nextSpot.day}天)`);
                    advancedCount++;
                    
                    // 检查是否完成了一天（需要生成日记）
                    if (currentSpot && nextSpot.day > currentSpot.day) {
                        console.log(`📝 用户 ${user.user_id} 第${currentSpot.day}天已完成，调用AI生成日记...`);
                        
                        try {
                            // 获取当天访问的所有地点
                            const daySpots = dailyPlans.filter(spot => spot.day === currentSpot.day);
                            
                            // 获取用户记忆
                            const memories = db.prepare(`
                                SELECT category, title, content FROM user_memories WHERE user_id = ?
                            `).all(user.user_id);
                            
                            // 调用 AI 生成日记
                            const { generateTravelDiary } = require('./services/deepseek');
                            const diaryContent = await generateTravelDiary(
                                memories,
                                daySpots,
                                user.destination,
                                currentSpot.day
                            );
                            
                            // 插入到 travel_diaries 表
                            db.prepare(`
                                INSERT INTO travel_diaries (user_id, plan_id, day, destination, content, visited_places, created_at)
                                VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
                            `).run(
                                user.user_id, 
                                user.plan_id, 
                                currentSpot.day, 
                                user.destination, 
                                diaryContent, 
                                JSON.stringify(daySpots.map(s => s.location))
                            );
                            
                            console.log(`✅ 用户 ${user.user_id} 第${currentSpot.day}天日记已生成（AI）`);
                        } catch (diaryError) {
                            console.error('生成日记失败:', diaryError);
                        }
                    }
                    
                } else {
                    // 所有景点已完成
                    console.log(`🎉 用户 ${user.user_id} 的旅行已全部完成`);
                    
                    // 生成最后一天的日记
                    try {
                        const lastDay = currentSpot.day;
                        const lastDaySpots = dailyPlans.filter(spot => spot.day === lastDay);
                        
                        // 获取用户记忆
                        const memories = db.prepare(`
                            SELECT category, title, content FROM user_memories WHERE user_id = ?
                        `).all(user.user_id);
                        
                        // 调用 AI 生成最后一天的日记
                        const { generateFinalDayDiary } = require('./services/deepseek');
                        const diaryContent = await generateFinalDayDiary(
                            memories,
                            lastDaySpots,
                            user.destination,
                            lastDay,
                            user.estimated_days
                        );
                        
                        // 插入到 travel_diaries 表
                        db.prepare(`
                            INSERT INTO travel_diaries (user_id, plan_id, day, destination, content, visited_places, created_at)
                            VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
                        `).run(
                            user.user_id, 
                            user.plan_id, 
                            lastDay, 
                            user.destination, 
                            diaryContent, 
                            JSON.stringify(lastDaySpots.map(s => s.location))
                        );
                        
                        console.log(`✅ 用户 ${user.user_id} 最后一天（第${lastDay}天）日记已生成（AI）`);
                    } catch (diaryError) {
                        console.error('生成最后一天日记失败:', diaryError);
                    }
                    
                    db.prepare(`
                        UPDATE travel_progress 
                        SET progress_status = 'all_completed', last_update = datetime('now')
                        WHERE user_id = ?
                    `).run(user.user_id);
                    
                    db.prepare(`
                        UPDATE travel_plans 
                        SET plan_status = 'completed', completed_at = datetime('now')
                        WHERE id = ?
                    `).run(user.plan_id);
                    
                    // ⭐ 同步更新 agent_status
                    db.prepare(`
                        UPDATE agent_status 
                        SET is_traveling = 0, last_update = datetime('now')
                        WHERE user_id = ?
                    `).run(user.user_id);
                    
                    console.log(`✅ 用户 ${user.user_id} 的 agent_status 已更新为未旅行`);
                    
                    advancedCount++;
                }
            }
        }
        
        if (advancedCount > 0) {
            console.log(`✅ 自动推进完成，共推进 ${advancedCount} 个用户`);
        }
        
    } catch (error) {
        console.error('❌ 自动推进失败:', error);
    }
}

// 优雅关闭
process.on('SIGINT', () => {
    console.log('\n正在关闭服务器...');
    db.close();
    process.exit(0);
});
