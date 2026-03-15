// 检查 youyi 用户的旅行状态
const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'src/backend/database/myhouse.db');

console.log('🔍 ========== 检查 youyi 用户状态 ==========\n');

const db = new Database(DB_PATH);

// 1. 查看用户基本信息
console.log('1️⃣ 用户基本信息:');
const user = db.prepare(`
    SELECT id, username, nickname FROM users WHERE username = 'youyi'
`).get();

if (!user) {
    console.log('   ❌ 用户不存在');
    db.close();
    process.exit(1);
}

console.log(`   👤 用户: ${user.nickname} (${user.username}), ID: ${user.id}\n`);

// 2. 查看 agent_status
console.log('2️⃣ Agent 状态:');
const agentStatus = db.prepare(`
    SELECT 
        user_id,
        is_traveling,
        location_name,
        destination,
        last_update
    FROM agent_status
    WHERE user_id = ?
`).get(user.id);

if (agentStatus) {
    console.log(`   📍 is_traveling: ${agentStatus.is_traveling}`);
    console.log(`   📍 location_name: ${agentStatus.location_name || '无'}`);
    console.log(`   📍 destination: ${agentStatus.destination || '无'}`);
    console.log(`   🕐 last_update: ${agentStatus.last_update}\n`);
} else {
    console.log('   ❌ 没有 agent_status 记录\n');
}

// 3. 查看活跃的旅行计划
console.log('3️⃣ 活跃的旅行计划:');
const activePlan = db.prepare(`
    SELECT 
        id,
        destination,
        travel_mode,
        estimated_days,
        plan_status,
        created_at,
        completed_at
    FROM travel_plans
    WHERE user_id = ? AND plan_status = 'active'
`).get(user.id);

if (activePlan) {
    console.log(`   📋 计划ID: ${activePlan.id}`);
    console.log(`   📍 目的地: ${activePlan.destination}`);
    console.log(`   🚗 出行方式: ${activePlan.travel_mode}`);
    console.log(`   📅 预计天数: ${activePlan.estimated_days}`);
    console.log(`   ✅ 状态: ${activePlan.plan_status}`);
    console.log(`   🕐 创建时间: ${activePlan.created_at}\n`);
} else {
    console.log('   ❌ 没有活跃的旅行计划\n');
}

// 4. 查看旅行进度
console.log('4️⃣ 旅行进度:');
const progress = db.prepare(`
    SELECT 
        plan_id,
        current_day,
        step_index,
        progress_status,
        location,
        expected_complete_time,
        last_update
    FROM travel_progress
    WHERE user_id = ?
`).get(user.id);

if (progress) {
    console.log(`   📋 计划ID: ${progress.plan_id}`);
    console.log(`   📅 当前天数: 第${progress.current_day}天`);
    console.log(`   📍 景点索引: ${progress.step_index}`);
    console.log(`   ✅ 状态: ${progress.progress_status}`);
    console.log(`   📍 当前景点: ${progress.location}`);
    console.log(`   ⏰ 预计完成时间: ${progress.expected_complete_time}`);
    console.log(`   🕐 最后更新: ${progress.last_update}\n`);
} else {
    console.log('   ❌ 没有旅行进度记录\n');
}

// 5. 查看所有旅行计划（包括已完成的）
console.log('5️⃣ 所有旅行计划:');
const allPlans = db.prepare(`
    SELECT 
        id,
        destination,
        plan_status,
        created_at,
        completed_at
    FROM travel_plans
    WHERE user_id = ?
    ORDER BY created_at DESC
    LIMIT 5
`).all(user.id);

if (allPlans.length > 0) {
    allPlans.forEach((plan, index) => {
        console.log(`   ${index + 1}. 计划ID: ${plan.id}, 目的地: ${plan.destination}, 状态: ${plan.plan_status}, 创建: ${plan.created_at}`);
    });
    console.log('');
} else {
    console.log('   ❌ 没有任何旅行计划\n');
}

// 6. 诊断问题
console.log('6️⃣ 问题诊断:');

if (agentStatus && agentStatus.is_traveling === 1) {
    console.log('   ⚠️  agent_status.is_traveling = 1 (正在旅行)');
    
    if (!activePlan) {
        console.log('   ❌ 但是没有活跃的旅行计划！');
        console.log('   💡 建议：将 is_traveling 设置为 0');
    }
    
    if (!progress) {
        console.log('   ❌ 但是没有旅行进度记录！');
        console.log('   💡 建议：将 is_traveling 设置为 0');
    }
    
    if (progress && progress.progress_status === 'all_completed') {
        console.log('   ❌ 旅行进度显示已完成，但 is_traveling 仍为 1！');
        console.log('   💡 建议：将 is_traveling 设置为 0');
    }
} else if (agentStatus && agentStatus.is_traveling === 0) {
    console.log('   ✅ agent_status.is_traveling = 0 (未在旅行)');
    
    if (activePlan) {
        console.log('   ⚠️  但是有活跃的旅行计划！');
        console.log('   💡 建议：将计划状态改为 completed');
    }
    
    if (progress && progress.progress_status === 'traveling') {
        console.log('   ⚠️  但是旅行进度显示正在旅行！');
        console.log('   💡 建议：删除旅行进度记录');
    }
}

db.close();

console.log('\n✅ 检查完成');
