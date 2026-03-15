const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, 'myhouse.db');
const db = new Database(DB_PATH);

console.log('=== 查询 wyr 用户信息 ===\n');

// 查询用户基本信息
const user = db.prepare(`
    SELECT 
        u.id,
        u.username,
        u.nickname,
        u.avatar,
        u.bio,
        u.created_at
    FROM users u
    WHERE u.username = 'wyr'
`).get();

if (!user) {
    console.log('❌ 未找到用户 wyr');
    db.close();
    process.exit(1);
}

console.log('👤 用户基本信息：');
console.log('─'.repeat(60));
console.log(`用户ID: ${user.id}`);
console.log(`用户名: ${user.username}`);
console.log(`昵称: ${user.nickname}`);
console.log(`头像: ${user.avatar}`);
console.log(`简介: ${user.bio || '无'}`);
console.log(`注册时间: ${user.created_at}`);

// 查询agent状态
const agentStatus = db.prepare(`
    SELECT 
        location_name,
        is_traveling,
        last_update
    FROM agent_status
    WHERE user_id = ?
`).get(user.id);

console.log('\n📍 出发地信息（agent_status）：');
console.log('─'.repeat(60));
if (agentStatus) {
    console.log(`出发地: ${agentStatus.location_name || '未设置'}`);
    console.log(`旅行状态: ${agentStatus.is_traveling === 1 ? '🧳 旅行中' : '🏠 在家'}`);
    console.log(`最后更新: ${agentStatus.last_update}`);
} else {
    console.log('❌ 未设置出发地');
}

// 查询旅行计划
const plans = db.prepare(`
    SELECT 
        id,
        destination,
        travel_mode,
        estimated_days,
        plan_status,
        created_at
    FROM travel_plans
    WHERE user_id = ?
    ORDER BY created_at DESC
`).all(user.id);

console.log('\n📋 旅行计划：');
console.log('─'.repeat(60));
if (plans.length === 0) {
    console.log('无旅行计划');
} else {
    plans.forEach((plan, index) => {
        console.log(`\n计划 ${index + 1}:`);
        console.log(`  ID: ${plan.id}`);
        console.log(`  目的地: ${plan.destination}`);
        console.log(`  出行方式: ${plan.travel_mode}`);
        console.log(`  预计天数: ${plan.estimated_days} 天`);
        console.log(`  状态: ${plan.plan_status}`);
        console.log(`  创建时间: ${plan.created_at}`);
    });
}

// 查询旅行进度
const progress = db.prepare(`
    SELECT 
        p.plan_id,
        p.current_day,
        p.step_index,
        p.progress_status,
        p.location,
        p.remaining_seconds,
        p.last_update,
        t.destination
    FROM travel_progress p
    LEFT JOIN travel_plans t ON p.plan_id = t.id
    WHERE p.user_id = ?
`).get(user.id);

console.log('\n⏱️ 旅行进度：');
console.log('─'.repeat(60));
if (progress) {
    console.log(`目的地: ${progress.destination}`);
    console.log(`当前第 ${progress.current_day} 天`);
    console.log(`景点索引: ${progress.step_index}`);
    console.log(`当前位置: ${progress.location}`);
    console.log(`进度状态: ${progress.progress_status}`);
    console.log(`剩余时间: ${Math.floor(progress.remaining_seconds / 60)} 分 ${progress.remaining_seconds % 60} 秒`);
    console.log(`最后更新: ${progress.last_update}`);
} else {
    console.log('无进度记录');
}

console.log('\n' + '='.repeat(60));

db.close();
