const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'myhouse.db');
const db = new Database(dbPath);

// 统计数据
const withImage = db.prepare('SELECT COUNT(*) as count FROM journeys WHERE user_id != 1 AND image_url IS NOT NULL').get();
const withoutImage = db.prepare('SELECT COUNT(*) as count FROM journeys WHERE user_id != 1 AND image_url IS NULL').get();

console.log('📊 模拟好友记录统计:');
console.log(`  带图片记录: ${withImage.count} 条`);
console.log(`  不带图记录: ${withoutImage.count} 条`);
console.log(`  总计: ${withImage.count + withoutImage.count} 条`);

// 查看带图记录示例
const sample = db.prepare(`
    SELECT j.title, j.location_name, j.image_url, u.nickname 
    FROM journeys j 
    JOIN users u ON j.user_id = u.id 
    WHERE j.user_id != 1 AND j.image_url IS NOT NULL 
    ORDER BY j.created_at DESC
    LIMIT 11
`).all();

console.log('\n📸 带图记录列表:');
sample.forEach((r, i) => {
    console.log(`  ${i + 1}. ${r.nickname} - ${r.title} (${r.location_name})`);
});

db.close();
