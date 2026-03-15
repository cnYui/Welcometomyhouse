const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, 'myhouse.db');

function runMigration() {
    try {
        const db = new Database(DB_PATH);
        
        // 读取并执行迁移脚本
        const migrationPath = path.join(__dirname, 'migrations', 'add_travel_plans.sql');
        const migration = fs.readFileSync(migrationPath, 'utf8');
        
        db.exec(migration);
        
        console.log('✅ 数据库迁移成功：添加旅行计划表');
        db.close();
    } catch (error) {
        console.error('❌ 数据库迁移失败:', error);
        throw error;
    }
}

// 如果直接运行此脚本
if (require.main === module) {
    runMigration();
}

module.exports = { runMigration };
