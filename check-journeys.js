const Database = require('./src/backend/node_modules/better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'src/backend/database/myhouse.db');
const db = new Database(DB_PATH);

console.log('='.repeat(80));
console.log('📊 Journeys 表详细分析');
console.log('='.repeat(80));

// 1. 总记录数
const total = db.prepare('SELECT COUNT(*) as count FROM journeys').get();
console.log(`\n总记录数: ${total.count}`);

// 2. 按用户统计
console.log('\n📈 按用户统计:');
const byUser = db.prepare(`
    SELECT user_id, COUNT(*) as count
    FROM journeys
    GROUP BY user_id
    ORDER BY count DESC
`).all();

byUser.forEach(row => {
    const user = db.prepare('SELECT username, nickname FROM users WHERE id = ?').get(row.user_id);
    console.log(`  用户 ${row.user_id} (${user?.username || '未知'}): ${row.count} 条记录`);
});

// 3. 按日期统计（最近的记录）
console.log('\n📅 最近10条记录:');
const recent = db.prepare(`
    SELECT id, user_id, title, location_name, visit_time, created_at
    FROM journeys
    ORDER BY created_at DESC
    LIMIT 10
`).all();

recent.forEach(row => {
    console.log(`  ID ${row.id}: 用户${row.user_id} - ${row.title} (${row.location_name}) - ${row.created_at}`);
});

// 4. 按日期统计（最早的记录）
console.log('\n📅 最早10条记录:');
const oldest = db.prepare(`
    SELECT id, user_id, title, location_name, visit_time, created_at
    FROM journeys
    ORDER BY created_at ASC
    LIMIT 10
`).all();

oldest.forEach(row => {
    console.log(`  ID ${row.id}: 用户${row.user_id} - ${row.title} (${row.location_name}) - ${row.created_at}`);
});

// 5. 检查是否有重复数据
console.log('\n🔍 检查可能的重复数据:');
const duplicates = db.prepare(`
    SELECT user_id, title, location_name, visit_time, COUNT(*) as count
    FROM journeys
    GROUP BY user_id, title, location_name, visit_time
    HAVING count > 1
    ORDER BY count DESC
    LIMIT 10
`).all();

if (duplicates.length > 0) {
    console.log('  发现重复记录:');
    duplicates.forEach(row => {
        console.log(`    用户${row.user_id} - ${row.title} (${row.location_name}): ${row.count} 条重复`);
    });
} else {
    console.log('  ✅ 未发现明显重复记录');
}

// 6. 按创建日期统计
console.log('\n📊 按创建日期统计:');
const byDate = db.prepare(`
    SELECT DATE(created_at) as date, COUNT(*) as count
    FROM journeys
    GROUP BY DATE(created_at)
    ORDER BY date DESC
    LIMIT 10
`).all();

byDate.forEach(row => {
    console.log(`  ${row.date}: ${row.count} 条记录`);
});

db.close();
console.log('\n' + '='.repeat(80));
