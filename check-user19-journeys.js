const Database = require('./src/backend/node_modules/better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, 'src/backend/database/myhouse.db');
const db = new Database(DB_PATH);

console.log('='.repeat(80));
console.log('检查用户19 (youyi) 的所有记录');
console.log('='.repeat(80));

// 查询用户19的所有记录
const journeys = db.prepare(`
    SELECT id, title, location_name, image_url, created_at
    FROM journeys
    WHERE user_id = 19
    ORDER BY created_at DESC
`).all();

console.log(`\n找到 ${journeys.length} 条记录:\n`);

journeys.forEach((journey, index) => {
    console.log(`${index + 1}. ID: ${journey.id}`);
    console.log(`   标题: ${journey.title}`);
    console.log(`   地点: ${journey.location_name}`);
    console.log(`   图片路径: ${journey.image_url || '无'}`);
    console.log(`   创建时间: ${journey.created_at}`);
    
    // 检查文件是否存在
    if (journey.image_url) {
        const filePath = path.join(__dirname, 'src/backend', journey.image_url);
        const exists = fs.existsSync(filePath);
        console.log(`   文件存在: ${exists ? '✅ 是' : '❌ 否'}`);
        if (!exists) {
            console.log(`   期望路径: ${filePath}`);
        }
    }
    console.log('');
});

db.close();
