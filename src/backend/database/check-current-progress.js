const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'myhouse.db');
const db = new Database(DB_PATH);

console.log('\n=== 当前旅行进度详情 ===\n');

// 获取用户19的详细信息
const userId = 19;
const progress = db.prepare(`
    SELECT * FROM travel_progress WHERE user_id = ?
`).get(userId);

console.log('📍 用户19的进度:');
console.log(progress);

// 获取旅行计划
const plan = db.prepare(`
    SELECT * FROM travel_plans WHERE id = ?
`).get(progress.plan_id);

console.log('\n📋 旅行计划:');
console.log(`  ID: ${plan.id}`);
console.log(`  目的地: ${plan.destination}`);
console.log(`  预计天数: ${plan.estimated_days}`);

const dailyPlans = JSON.parse(plan.daily_plans);
console.log(`\n🗺️ 每日计划 (共${dailyPlans.length}个景点):`);
dailyPlans.forEach((spot, index) => {
    const current = index === progress.step_index ? ' ← 当前位置' : '';
    console.log(`  [${index}] 第${spot.day}天 - ${spot.location}${current}`);
});

// 检查是否有该计划的日记
console.log('\n📔 该计划的日记:');
const diaries = db.prepare(`
    SELECT * FROM travel_diaries WHERE plan_id = ? ORDER BY day
`).all(progress.plan_id);

if (diaries.length === 0) {
    console.log('  ❌ 还没有生成任何日记');
} else {
    diaries.forEach(d => {
        console.log(`  ✅ 第${d.day}天: ${d.content.substring(0, 50)}...`);
    });
}

db.close();
console.log('\n=== 检查完成 ===\n');
