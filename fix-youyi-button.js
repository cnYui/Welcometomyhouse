// 修复 youyi 用户的按钮显示问题
const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'src/backend/database/myhouse.db');

console.log('🔧 ========== 修复 youyi 用户状态 ==========\n');

const db = new Database(DB_PATH);

const userId = 19; // youyi

console.log('📋 修复步骤:\n');

// 1. 确保 is_traveling = 0
console.log('1️⃣ 设置 agent_status.is_traveling = 0');
const result1 = db.prepare(`
    UPDATE agent_status 
    SET is_traveling = 0, last_update = datetime('now')
    WHERE user_id = ?
`).run(userId);
console.log(`   ✅ 更新了 ${result1.changes} 条记录\n`);

// 2. 完成所有活跃的旅行计划
console.log('2️⃣ 完成所有活跃的旅行计划');
const result2 = db.prepare(`
    UPDATE travel_plans 
    SET plan_status = 'completed', completed_at = datetime('now')
    WHERE user_id = ? AND plan_status = 'active'
`).run(userId);
console.log(`   ✅ 更新了 ${result2.changes} 条记录\n`);

// 3. 删除旅行进度
console.log('3️⃣ 删除旅行进度记录');
const result3 = db.prepare(`
    DELETE FROM travel_progress WHERE user_id = ?
`).run(userId);
console.log(`   ✅ 删除了 ${result3.changes} 条记录\n`);

// 4. 验证结果
console.log('4️⃣ 验证修复结果:');
const agentStatus = db.prepare(`
    SELECT is_traveling, location_name FROM agent_status WHERE user_id = ?
`).get(userId);

if (agentStatus) {
    console.log(`   📍 is_traveling: ${agentStatus.is_traveling} ${agentStatus.is_traveling === 0 ? '✅' : '❌'}`);
    console.log(`   📍 location_name: ${agentStatus.location_name}`);
} else {
    console.log('   ❌ 没有找到 agent_status 记录');
}

const activePlans = db.prepare(`
    SELECT COUNT(*) as count FROM travel_plans WHERE user_id = ? AND plan_status = 'active'
`).get(userId);
console.log(`   📋 活跃的旅行计划: ${activePlans.count} ${activePlans.count === 0 ? '✅' : '❌'}`);

const progressCount = db.prepare(`
    SELECT COUNT(*) as count FROM travel_progress WHERE user_id = ?
`).get(userId);
console.log(`   📊 旅行进度记录: ${progressCount.count} ${progressCount.count === 0 ? '✅' : '❌'}`);

db.close();

console.log('\n✅ 修复完成！');
console.log('\n📝 下一步:');
console.log('   1. 刷新 Agent Travel 页面');
console.log('   2. 应该显示"开始旅行"按钮');
console.log('   3. 如果还是显示"结束旅程"，请清除浏览器缓存（localStorage.clear()）\n');
