// 直接查询 expected_complete_time 字段
const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'myhouse.db');

const db = new Database(DB_PATH);

console.log('📋 查询所有旅行进度的 expected_complete_time:\n');

const progressList = db.prepare(`
    SELECT tp.user_id, u.username, u.nickname, tp.location, 
           tp.expected_complete_time, tp.last_update, tp.progress_status
    FROM travel_progress tp
    JOIN users u ON tp.user_id = u.id
`).all();

progressList.forEach(p => {
    const userName = p.nickname || p.username;
    console.log(`👤 ${userName} (ID: ${p.user_id})`);
    console.log(`   位置: ${p.location}`);
    console.log(`   状态: ${p.progress_status}`);
    console.log(`   expected_complete_time: ${p.expected_complete_time}`);
    console.log(`   last_update: ${p.last_update}`);
    console.log('');
});

db.close();
