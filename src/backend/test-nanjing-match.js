const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'database/myhouse.db');
const db = new Database(DB_PATH);

console.log('\n=== 测试南京城市匹配 ===\n');

// 查询南京的所有公开行程
const city = '南京';
const normalizedCity = city.replace(/市$/, '');

console.log(`查询城市: ${city}`);
console.log(`标准化城市名: ${normalizedCity}\n`);

const journeys = db.prepare(`
    SELECT 
        j.id,
        j.user_id,
        j.city,
        j.location_name,
        j.is_public,
        u.username,
        u.nickname
    FROM journeys j
    JOIN users u ON j.user_id = u.id
    WHERE (j.city = ? OR j.city = ? || '市' OR j.city LIKE ? || '%')
        AND j.is_public = 1
    ORDER BY j.created_at DESC
`).all(normalizedCity, normalizedCity, normalizedCity);

console.log(`找到 ${journeys.length} 条公开行程:\n`);
journeys.forEach(j => {
    console.log(`  - ID: ${j.id}, 用户: ${j.nickname || j.username} (ID: ${j.user_id}), 城市: ${j.city}, 地点: ${j.location_name}`);
});

// 测试匹配用户（排除用户19）
const currentUserId = 19;
console.log(`\n排除当前用户 (ID: ${currentUserId})，匹配其他用户:\n`);

const users = db.prepare(`
    SELECT DISTINCT 
        u.id,
        u.username,
        u.nickname,
        u.avatar,
        COUNT(j.id) as journey_count
    FROM users u
    INNER JOIN journeys j ON u.id = j.user_id
    WHERE (j.city = ? OR j.city = ? || '市' OR j.city LIKE ? || '%')
        AND j.is_public = 1
        AND u.id != ?
    GROUP BY u.id
    ORDER BY j.created_at DESC
    LIMIT 5
`).all(normalizedCity, normalizedCity, normalizedCity, currentUserId);

console.log(`匹配到 ${users.length} 个用户:\n`);
users.forEach(u => {
    console.log(`  - ID: ${u.id}, 昵称: ${u.nickname || u.username}, 行程数: ${u.journey_count}`);
});

// 检查用户记忆
console.log(`\n检查用户记忆:\n`);
users.forEach(u => {
    const memories = db.prepare(`
        SELECT category, title, content
        FROM user_memories
        WHERE user_id = ?
        ORDER BY created_at DESC
        LIMIT 3
    `).all(u.id);
    
    console.log(`用户 ${u.nickname || u.username} (ID: ${u.id}) 的记忆: ${memories.length} 条`);
    memories.forEach(m => {
        console.log(`    - ${m.category}: ${m.title}`);
    });
});

db.close();
console.log('\n✅ 测试完成\n');
