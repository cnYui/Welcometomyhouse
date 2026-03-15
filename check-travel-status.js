const { initDatabase } = require('./src/backend/database/init');
const db = initDatabase();

console.log('='.repeat(60));
console.log('检查用户旅行状态');
console.log('='.repeat(60));

// 查询 eryu 和 wyr 的用户信息
const users = db.prepare(`
    SELECT id, username, nickname 
    FROM users 
    WHERE username IN ('eryu', 'wyr')
`).all();

console.log('\n找到的用户:');
users.forEach(user => {
    console.log(`  - ${user.username} (ID: ${user.id}, 昵称: ${user.nickname})`);
});

console.log('\n' + '='.repeat(60));
console.log('agent_status 表数据');
console.log('='.repeat(60));

users.forEach(user => {
    const status = db.prepare(`
        SELECT * FROM agent_status WHERE user_id = ?
    `).get(user.id);
    
    console.log(`\n用户: ${user.username} (ID: ${user.id})`);
    if (status) {
        console.log(`  location_name: ${status.location_name}`);
        console.log(`  is_traveling: ${status.is_traveling} ${status.is_traveling === 1 ? '✈️ (正在旅行)' : '🏠 (未旅行)'}`);
        console.log(`  last_update: ${status.last_update}`);
    } else {
        console.log('  ❌ 没有 agent_status 记录');
    }
});

console.log('\n' + '='.repeat(60));
console.log('travel_plans 表数据');
console.log('='.repeat(60));

users.forEach(user => {
    const plans = db.prepare(`
        SELECT * FROM travel_plans WHERE user_id = ?
    `).all(user.id);
    
    console.log(`\n用户: ${user.username} (ID: ${user.id})`);
    if (plans.length > 0) {
        plans.forEach((plan, index) => {
            console.log(`  计划 ${index + 1}:`);
            console.log(`    destination: ${plan.destination}`);
            console.log(`    travel_mode: ${plan.travel_mode}`);
            console.log(`    plan_status: ${plan.plan_status}`);
            console.log(`    created_at: ${plan.created_at}`);
        });
    } else {
        console.log('  ❌ 没有旅行计划');
    }
});

console.log('\n' + '='.repeat(60));
console.log('agent_diaries 表数据');
console.log('='.repeat(60));

users.forEach(user => {
    const diaries = db.prepare(`
        SELECT COUNT(*) as count FROM agent_diaries WHERE user_id = ?
    `).get(user.id);
    
    console.log(`\n用户: ${user.username} (ID: ${user.id})`);
    console.log(`  日记数量: ${diaries.count}`);
    
    if (diaries.count > 0) {
        const latestDiary = db.prepare(`
            SELECT * FROM agent_diaries 
            WHERE user_id = ? 
            ORDER BY created_at DESC 
            LIMIT 1
        `).get(user.id);
        
        console.log(`  最新日记:`);
        console.log(`    location_name: ${latestDiary.location_name}`);
        console.log(`    created_at: ${latestDiary.created_at}`);
    }
});

console.log('\n' + '='.repeat(60));
console.log('修复建议');
console.log('='.repeat(60));

users.forEach(user => {
    const status = db.prepare(`
        SELECT * FROM agent_status WHERE user_id = ?
    `).get(user.id);
    
    if (status && status.is_traveling === 1) {
        console.log(`\n用户 ${user.username} (ID: ${user.id}) 需要修复:`);
        console.log(`  当前状态: is_traveling = 1 (正在旅行)`);
        console.log(`  建议操作: 将 is_traveling 设置为 0`);
        console.log(`  SQL: UPDATE agent_status SET is_traveling = 0 WHERE user_id = ${user.id};`);
    }
});

db.close();
