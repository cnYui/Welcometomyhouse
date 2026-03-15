const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, 'myhouse.db');
const db = new Database(DB_PATH);

console.log('=== 检查数据库表结构 ===\n');

// 查询所有表
const tables = db.prepare(`
    SELECT name FROM sqlite_master 
    WHERE type='table' 
    ORDER BY name
`).all();

console.log('📊 数据库中的表：');
tables.forEach(table => {
    console.log(`  - ${table.name}`);
});

// 检查是否有 travel_plans 表
const hasTravelPlans = tables.some(t => t.name === 'travel_plans');
const hasTravelProgress = tables.some(t => t.name === 'travel_progress');

console.log('\n✅ 检查结果：');
console.log(`  travel_plans 表: ${hasTravelPlans ? '存在' : '不存在'}`);
console.log(`  travel_progress 表: ${hasTravelProgress ? '存在' : '不存在'}`);

if (hasTravelPlans) {
    console.log('\n📋 travel_plans 表结构：');
    const columns = db.prepare(`PRAGMA table_info(travel_plans)`).all();
    columns.forEach(col => {
        console.log(`  ${col.name} (${col.type})`);
    });
}

if (hasTravelProgress) {
    console.log('\n⏱️ travel_progress 表结构：');
    const columns = db.prepare(`PRAGMA table_info(travel_progress)`).all();
    columns.forEach(col => {
        console.log(`  ${col.name} (${col.type})`);
    });
}

// 查询用户状态
console.log('\n\n👥 用户状态（agent_status）：');
const users = db.prepare(`
    SELECT 
        u.id,
        u.username,
        u.nickname,
        a.location_name,
        a.is_traveling,
        a.last_update
    FROM users u
    LEFT JOIN agent_status a ON u.id = a.user_id
    WHERE u.username IN ('youyi', 'wyr', 'eryu')
    ORDER BY u.id
`).all();

users.forEach(user => {
    console.log(`\n${user.username} (ID: ${user.id}):`);
    console.log(`  出发地: ${user.location_name || '未设置'}`);
    console.log(`  旅行状态: ${user.is_traveling === 1 ? '🧳 旅行中' : '🏠 在家'}`);
    console.log(`  最后更新: ${user.last_update || '无'}`);
});

db.close();
