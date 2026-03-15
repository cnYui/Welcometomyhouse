const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, 'myhouse.db');
const db = new Database(DB_PATH);

console.log('=== 重建旅行计划表 ===\n');

try {
    // 删除旧表
    console.log('🗑️ 删除旧表...');
    db.exec('DROP TABLE IF EXISTS travel_plans');
    db.exec('DROP TABLE IF EXISTS travel_progress');
    db.exec('DROP TABLE IF EXISTS travel_timers');
    console.log('✅ 旧表已删除');

    // 创建新表
    console.log('\n📦 创建新表...');
    
    db.exec(`
        CREATE TABLE travel_plans (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            destination TEXT NOT NULL,
            travel_mode TEXT NOT NULL,
            estimated_days INTEGER NOT NULL,
            daily_plans TEXT NOT NULL,
            plan_status TEXT DEFAULT 'active',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            completed_at DATETIME,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    `);
    console.log('✅ travel_plans 表已创建');

    db.exec(`
        CREATE TABLE travel_progress (
            user_id INTEGER PRIMARY KEY,
            plan_id INTEGER NOT NULL,
            current_day INTEGER NOT NULL,
            step_index INTEGER NOT NULL,
            progress_status TEXT NOT NULL,
            location TEXT NOT NULL,
            remaining_seconds INTEGER DEFAULT 0,
            last_update DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id),
            FOREIGN KEY (plan_id) REFERENCES travel_plans(id)
        )
    `);
    console.log('✅ travel_progress 表已创建');

    // 验证表结构
    console.log('\n📋 验证 travel_plans 表结构：');
    const planColumns = db.prepare(`PRAGMA table_info(travel_plans)`).all();
    planColumns.forEach(col => {
        console.log(`  ${col.name} (${col.type})`);
    });

    console.log('\n⏱️ 验证 travel_progress 表结构：');
    const progressColumns = db.prepare(`PRAGMA table_info(travel_progress)`).all();
    progressColumns.forEach(col => {
        console.log(`  ${col.name} (${col.type})`);
    });

    console.log('\n✅ 表重建成功！');
    
} catch (error) {
    console.error('❌ 重建失败:', error);
} finally {
    db.close();
}
