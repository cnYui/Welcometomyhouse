const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, 'myhouse.db');
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

function initDatabase() {
    try {
        // 确保数据库目录存在
        const dbDir = path.dirname(DB_PATH);
        if (!fs.existsSync(dbDir)) {
            fs.mkdirSync(dbDir, { recursive: true });
        }

        // 创建或打开数据库
        const db = new Database(DB_PATH);
        
        // 启用外键约束（SQLite默认不启用）
        db.pragma('foreign_keys = ON');
        console.log('✅ 外键约束已启用');
        
        // 读取并执行 schema
        const schema = fs.readFileSync(SCHEMA_PATH, 'utf8');
        db.exec(schema);
        
        console.log('✅ 数据库初始化成功');
        return db;
    } catch (error) {
        console.error('❌ 数据库初始化失败:', error);
        throw error;
    }
}

module.exports = { initDatabase };
