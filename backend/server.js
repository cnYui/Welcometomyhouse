require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDatabase } = require('./database/init');
const { seedMockFriendData } = require('./database/seed-mock-data');
const { seedMerchantData } = require('./database/seed-merchant-data');

const app = express();
const PORT = process.env.PORT || 3000;

// 初始化数据库
const db = initDatabase();
app.set('db', db);

// 生成模拟数据（所有环境都生成，用于演示）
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

// 中间件
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 静态文件服务
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(express.static(path.join(__dirname, '../frontend')));

// API 路由
app.use('/api/journeys', require('./routes/journey'));
app.use('/api/movies', require('./routes/movie'));
app.use('/api/world', require('./routes/world'));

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

// 重置用户所有数据
app.post('/api/user/reset', (req, res) => {
    try {
        const { user_id = 1 } = req.body;
        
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

// 前端路由 - 返回对应的HTML页面
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

app.get('/journey', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/journey.html'));
});

app.get('/myhouse', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/myhouse.html'));
});

app.get('/memory', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/memory.html'));
});

app.get('/world', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/world.html'));
});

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
});

// 优雅关闭
process.on('SIGINT', () => {
    console.log('\n正在关闭服务器...');
    db.close();
    process.exit(0);
});
