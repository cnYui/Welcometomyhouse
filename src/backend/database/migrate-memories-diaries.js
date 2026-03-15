const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, 'myhouse.db');

function runMigration() {
    try {
        const db = new Database(DB_PATH);
        
        // 读取并执行迁移脚本
        const migrationPath = path.join(__dirname, 'migrations', 'add_memories_diaries.sql');
        const migration = fs.readFileSync(migrationPath, 'utf8');
        
        db.exec(migration);
        
        console.log('✅ 数据库迁移成功：添加记忆和日记表');
        
        // 验证表结构
        console.log('\n📋 user_memories 表结构：');
        const memoryColumns = db.prepare(`PRAGMA table_info(user_memories)`).all();
        memoryColumns.forEach(col => {
            console.log(`  ${col.name} (${col.type})`);
        });
        
        console.log('\n📖 travel_diaries 表结构：');
        const diaryColumns = db.prepare(`PRAGMA table_info(travel_diaries)`).all();
        diaryColumns.forEach(col => {
            console.log(`  ${col.name} (${col.type})`);
        });
        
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
