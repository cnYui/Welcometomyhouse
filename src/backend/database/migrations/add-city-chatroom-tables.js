const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, '../myhouse.db');

/**
 * 数据库迁移：添加城市聊天室相关表
 * 
 * 变更内容：
 * 1. 为 journeys 表添加 city 字段
 * 2. 创建 image_descriptions 表（存储图片的 AI 描述）
 * 3. 创建 conversation_sparks 表（存储对话火花）
 * 4. 创建相关索引
 */
function migrate() {
    console.log('🔄 开始数据库迁移：添加城市聊天室相关表...');
    
    const db = new Database(DB_PATH);
    
    try {
        // 开启事务
        db.exec('BEGIN TRANSACTION');
        
        // 1. 为 journeys 表添加 city 字段
        console.log('  📝 为 journeys 表添加 city 字段...');
        try {
            db.exec(`ALTER TABLE journeys ADD COLUMN city TEXT`);
            console.log('  ✅ city 字段添加成功');
        } catch (error) {
            if (error.message.includes('duplicate column name')) {
                console.log('  ℹ️  city 字段已存在，跳过');
            } else {
                throw error;
            }
        }
        
        // 2. 创建 image_descriptions 表
        console.log('  📝 创建 image_descriptions 表...');
        db.exec(`
            CREATE TABLE IF NOT EXISTS image_descriptions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                journey_id INTEGER NOT NULL,
                image_url TEXT NOT NULL,
                description TEXT NOT NULL,
                model TEXT DEFAULT 'step-1o-turbo-vision',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (journey_id) REFERENCES journeys(id),
                UNIQUE(image_url)
            )
        `);
        console.log('  ✅ image_descriptions 表创建成功');
        
        // 3. 创建 conversation_sparks 表
        console.log('  📝 创建 conversation_sparks 表...');
        db.exec(`
            CREATE TABLE IF NOT EXISTS conversation_sparks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                other_user_id INTEGER NOT NULL,
                city TEXT NOT NULL,
                conversation_data TEXT NOT NULL,
                spark_content TEXT NOT NULL,
                spark_reason TEXT,
                emotion_tag TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id),
                FOREIGN KEY (other_user_id) REFERENCES users(id)
            )
        `);
        console.log('  ✅ conversation_sparks 表创建成功');
        
        // 4. 创建索引
        console.log('  📝 创建索引...');
        
        // journeys 表索引
        db.exec(`CREATE INDEX IF NOT EXISTS idx_journeys_city ON journeys(city)`);
        db.exec(`CREATE INDEX IF NOT EXISTS idx_journeys_city_public ON journeys(city, is_public)`);
        
        // image_descriptions 表索引
        db.exec(`CREATE INDEX IF NOT EXISTS idx_image_descriptions_journey_id ON image_descriptions(journey_id)`);
        db.exec(`CREATE INDEX IF NOT EXISTS idx_image_descriptions_image_url ON image_descriptions(image_url)`);
        
        // conversation_sparks 表索引
        db.exec(`CREATE INDEX IF NOT EXISTS idx_conversation_sparks_user_id ON conversation_sparks(user_id)`);
        db.exec(`CREATE INDEX IF NOT EXISTS idx_conversation_sparks_created_at ON conversation_sparks(created_at)`);
        
        console.log('  ✅ 索引创建成功');
        
        // 提交事务
        db.exec('COMMIT');
        
        console.log('✅ 数据库迁移完成！');
        
        // 验证表结构
        console.log('\n📊 验证表结构...');
        
        // 验证 journeys 表
        const journeysInfo = db.pragma('table_info(journeys)');
        const hasCityField = journeysInfo.some(col => col.name === 'city');
        console.log(`  journeys.city 字段: ${hasCityField ? '✅' : '❌'}`);
        
        // 验证 image_descriptions 表
        const imageDescExists = db.prepare(`
            SELECT name FROM sqlite_master 
            WHERE type='table' AND name='image_descriptions'
        `).get();
        console.log(`  image_descriptions 表: ${imageDescExists ? '✅' : '❌'}`);
        
        // 验证 conversation_sparks 表
        const sparksExists = db.prepare(`
            SELECT name FROM sqlite_master 
            WHERE type='table' AND name='conversation_sparks'
        `).get();
        console.log(`  conversation_sparks 表: ${sparksExists ? '✅' : '❌'}`);
        
        // 验证索引
        const indexes = db.prepare(`
            SELECT name FROM sqlite_master 
            WHERE type='index' AND (
                name LIKE 'idx_journeys_city%' OR
                name LIKE 'idx_image_descriptions%' OR
                name LIKE 'idx_conversation_sparks%'
            )
        `).all();
        console.log(`  索引数量: ${indexes.length}/6`);
        
        db.close();
        
        return true;
        
    } catch (error) {
        // 回滚事务
        db.exec('ROLLBACK');
        db.close();
        
        console.error('❌ 数据库迁移失败:', error);
        throw error;
    }
}

// 如果直接运行此脚本，执行迁移
if (require.main === module) {
    try {
        migrate();
        process.exit(0);
    } catch (error) {
        console.error('迁移失败:', error);
        process.exit(1);
    }
}

module.exports = { migrate };
