const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'myhouse.db');
const db = new Database(DB_PATH);

console.log('📊 检查 youyi (ID: 19) 的旅行日记...\n');

// 检查日记
const diaries = db.prepare('SELECT * FROM agent_diaries WHERE user_id = 19 ORDER BY created_at DESC').all();
console.log('日记数量:', diaries.length);

if (diaries.length > 0) {
    console.log('\n日记列表:');
    diaries.forEach(d => {
        console.log('\n-------------------');
        console.log('ID:', d.id);
        console.log('Day:', d.day);
        console.log('目的地:', d.destination);
        console.log('内容:', d.content?.substring(0, 50) + '...');
        console.log('创建时间:', d.created_at);
    });
} else {
    console.log('\n❌ 没有找到任何日记');
}

// 检查旅行进度
const progress = db.prepare('SELECT * FROM travel_progress WHERE user_id = 19').get();
console.log('\n📍 旅行进度:');
console.log(JSON.stringify(progress, null, 2));

db.close();
