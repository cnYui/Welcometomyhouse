const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'myhouse.db');
const db = new Database(dbPath);

console.log('🔍 检查心情匹配情况:\n');

// 查看一些记录的心情和心情感想
const samples = db.prepare(`
    SELECT j.title, j.mood, j.mood_detail, u.nickname 
    FROM journeys j 
    JOIN users u ON j.user_id = u.id 
    WHERE j.user_id != 1 
    ORDER BY j.created_at DESC
    LIMIT 10
`).all();

samples.forEach((r, i) => {
    console.log(`${i + 1}. ${r.nickname} - ${r.title}`);
    console.log(`   心情: ${r.mood}`);
    console.log(`   感想: ${r.mood_detail}`);
    console.log('');
});

db.close();
