const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, 'myhouse.db');
const db = new Database(DB_PATH);

console.log('=== 查询用户旅行状态 ===\n');

// 查询用户基本信息和agent状态
const users = db.prepare(`
    SELECT 
        u.id,
        u.username,
        u.nickname,
        a.location_name as start_location,
        a.is_traveling,
        a.last_update
    FROM users u
    LEFT JOIN agent_status a ON u.id = a.user_id
    WHERE u.username IN ('youyi', 'wyr', 'eryu')
    ORDER BY u.id
`).all();

console.log('📊 用户基本信息和状态：');
console.log('─'.repeat(80));
users.forEach(user => {
    console.log(`用户ID: ${user.id}`);
    console.log(`用户名: ${user.username} (${user.nickname})`);
    console.log(`出发地: ${user.start_location || '未设置'}`);
    console.log(`旅行状态: ${user.is_traveling === 1 ? '🧳 旅行中' : '🏠 在家'}`);
    console.log(`最后更新: ${user.last_update || '无'}`);
    console.log('─'.repeat(80));
});

// 查询旅行计划
console.log('\n📋 旅行计划：');
console.log('─'.repeat(80));
users.forEach(user => {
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
    
    console.log(`\n${user.username} (ID: ${user.id}):`);
    if (plans.length === 0) {
        console.log('  无旅行计划');
    } else {
        plans.forEach((plan, index) => {
            console.log(`  计划 ${index + 1}:`);
            console.log(`    目的地: ${plan.destination}`);
            console.log(`    出行方式: ${plan.travel_mode}`);
            console.log(`    预计天数: ${plan.estimated_days} 天`);
            console.log(`    状态: ${plan.plan_status}`);
            console.log(`    创建时间: ${plan.created_at}`);
        });
    }
});

// 查询旅行进度
console.log('\n\n⏱️ 旅行进度：');
console.log('─'.repeat(80));
users.forEach(user => {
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
    
    console.log(`\n${user.username} (ID: ${user.id}):`);
    if (!progress) {
        console.log('  无进度记录');
    } else {
        console.log(`  目的地: ${progress.destination}`);
        console.log(`  当前第 ${progress.current_day} 天`);
        console.log(`  景点索引: ${progress.step_index}`);
        console.log(`  当前位置: ${progress.location}`);
        console.log(`  进度状态: ${progress.progress_status}`);
        console.log(`  剩余时间: ${Math.floor(progress.remaining_seconds / 60)} 分 ${progress.remaining_seconds % 60} 秒`);
        console.log(`  最后更新: ${progress.last_update}`);
    }
});

console.log('\n' + '='.repeat(80));

db.close();
