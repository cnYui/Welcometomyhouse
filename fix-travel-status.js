const { initDatabase } = require('./src/backend/database/init');
const db = initDatabase();

console.log('='.repeat(60));
console.log('修复用户旅行状态');
console.log('='.repeat(60));

// 查询需要修复的用户
const usersToFix = ['eryu', 'wyr'];

usersToFix.forEach(username => {
    const user = db.prepare(`
        SELECT id, username, nickname 
        FROM users 
        WHERE username = ?
    `).get(username);
    
    if (!user) {
        console.log(`\n❌ 用户 ${username} 不存在`);
        return;
    }
    
    console.log(`\n用户: ${user.username} (ID: ${user.id})`);
    
    // 检查当前状态
    const currentStatus = db.prepare(`
        SELECT * FROM agent_status WHERE user_id = ?
    `).get(user.id);
    
    if (currentStatus) {
        console.log(`  当前状态: is_traveling = ${currentStatus.is_traveling}`);
        
        if (currentStatus.is_traveling === 1) {
            // 更新状态为未旅行
            db.prepare(`
                UPDATE agent_status 
                SET is_traveling = 0, 
                    last_update = datetime('now')
                WHERE user_id = ?
            `).run(user.id);
            
            console.log(`  ✅ 已更新: is_traveling = 0`);
            
            // 将所有 active 的旅行计划设置为 completed
            const activePlans = db.prepare(`
                SELECT id, destination FROM travel_plans 
                WHERE user_id = ? AND plan_status = 'active'
            `).all(user.id);
            
            if (activePlans.length > 0) {
                console.log(`  找到 ${activePlans.length} 个活跃的旅行计划:`);
                activePlans.forEach(plan => {
                    db.prepare(`
                        UPDATE travel_plans 
                        SET plan_status = 'completed'
                        WHERE id = ?
                    `).run(plan.id);
                    console.log(`    ✅ 计划 "${plan.destination}" 已设置为 completed`);
                });
            }
        } else {
            console.log(`  ℹ️ 状态已经是未旅行，无需修复`);
        }
    } else {
        console.log(`  ❌ 没有 agent_status 记录`);
    }
});

console.log('\n' + '='.repeat(60));
console.log('验证修复结果');
console.log('='.repeat(60));

usersToFix.forEach(username => {
    const user = db.prepare(`
        SELECT id, username FROM users WHERE username = ?
    `).get(username);
    
    if (!user) return;
    
    const status = db.prepare(`
        SELECT * FROM agent_status WHERE user_id = ?
    `).get(user.id);
    
    const activePlans = db.prepare(`
        SELECT COUNT(*) as count FROM travel_plans 
        WHERE user_id = ? AND plan_status = 'active'
    `).get(user.id);
    
    console.log(`\n用户: ${user.username} (ID: ${user.id})`);
    console.log(`  is_traveling: ${status?.is_traveling} ${status?.is_traveling === 0 ? '🏠 (未旅行)' : '✈️ (正在旅行)'}`);
    console.log(`  活跃计划数: ${activePlans.count}`);
    console.log(`  状态: ${status?.is_traveling === 0 && activePlans.count === 0 ? '✅ 正常' : '⚠️ 需要检查'}`);
});

console.log('\n' + '='.repeat(60));
console.log('修复完成！');
console.log('='.repeat(60));

db.close();
