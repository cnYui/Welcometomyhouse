const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'myhouse.db');
const db = new Database(DB_PATH);

console.log('\n=== 检查日记生成状态 ===\n');

// 1. 检查当前旅行进度
console.log('📍 当前旅行进度:');
const progress = db.prepare(`
    SELECT tp.user_id, tp.plan_id, tp.current_day, tp.step_index, 
           tp.progress_status, tp.expected_complete_time,
           t.destination, t.estimated_days
    FROM travel_progress tp
    JOIN travel_plans t ON tp.plan_id = t.id
`).all();

progress.forEach(p => {
    console.log(`  用户${p.user_id}: 计划${p.plan_id} - ${p.destination}`);
    console.log(`    当前: 第${p.current_day}天, 景点索引${p.step_index}, 状态: ${p.progress_status}`);
    console.log(`    预计完成: ${p.expected_complete_time}`);
    console.log(`    当前时间: ${new Date().toISOString()}`);
    
    if (p.expected_complete_time) {
        const expected = new Date(p.expected_complete_time);
        const now = new Date();
        const diff = (expected - now) / 1000;
        console.log(`    距离完成: ${Math.round(diff)}秒 ${diff < 0 ? '(已超时，应该自动推进)' : ''}`);
    }
    console.log('');
});

// 2. 检查 travel_diaries 表
console.log('\n📔 travel_diaries 表中的日记:');
const travelDiaries = db.prepare(`
    SELECT id, user_id, plan_id, day, destination, 
           substr(content, 1, 50) as content_preview,
           created_at
    FROM travel_diaries
    ORDER BY created_at DESC
`).all();

console.log(`  总数: ${travelDiaries.length}条`);
travelDiaries.forEach(d => {
    console.log(`  [${d.id}] 用户${d.user_id} - 计划${d.plan_id} - 第${d.day}天`);
    console.log(`      ${d.content_preview}...`);
    console.log(`      创建时间: ${d.created_at}`);
});

// 3. 检查 agent_diaries 表（旧表）
console.log('\n📕 agent_diaries 表中的日记:');
const agentDiaries = db.prepare(`
    SELECT id, user_id, day, 
           substr(content, 1, 50) as content_preview,
           created_at
    FROM agent_diaries
    ORDER BY created_at DESC
`).all();

console.log(`  总数: ${agentDiaries.length}条`);
agentDiaries.forEach(d => {
    console.log(`  [${d.id}] 用户${d.user_id} - 第${d.day}天`);
    console.log(`      ${d.content_preview}...`);
    console.log(`      创建时间: ${d.created_at}`);
});

db.close();
console.log('\n=== 检查完成 ===\n');
