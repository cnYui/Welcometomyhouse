// 测试倒计时机制 - 使用 child_process 调用 sqlite3
const { execSync } = require('child_process');
const path = require('path');

const DB_PATH = path.join(__dirname, 'src/backend/database/myhouse.db');

console.log('🧪 ========== 倒计时机制测试 ==========\n');

function query(sql) {
  try {
    const result = execSync(`sqlite3 "${DB_PATH}" "${sql}"`, { encoding: 'utf-8' });
    return result.trim();
  } catch (error) {
    console.error('查询失败:', error.message);
    return '';
  }
}

// 1. 查看当前正在旅行的用户
console.log('1️⃣ 查看正在旅行的用户:');
const travelingUsersQuery = `
SELECT 
  u.id, u.username, u.nickname,
  a.is_traveling, a.location_name, a.destination,
  tp.id as plan_id, tp.estimated_days, tp.plan_status,
  tprog.current_day, tprog.step_index, tprog.progress_status,
  tprog.location, tprog.expected_complete_time,
  datetime('now') as current_time
FROM users u
LEFT JOIN agent_status a ON u.id = a.user_id
LEFT JOIN travel_plans tp ON u.id = tp.user_id AND tp.plan_status = 'active'
LEFT JOIN travel_progress tprog ON u.id = tprog.user_id
WHERE a.is_traveling = 1;
`;

const travelingUsersResult = query(travelingUsersQuery);
if (!travelingUsersResult) {
  console.log('   ❌ 没有用户正在旅行\n');
} else {
  const lines = travelingUsersResult.split('\n');
  lines.forEach(line => {
    const parts = line.split('|');
    if (parts.length >= 14) {
      const [id, username, nickname, is_traveling, location_name, destination, 
             plan_id, estimated_days, plan_status, current_day, step_index, 
             progress_status, location, expected_complete_time, current_time] = parts;
      
      console.log(`   👤 用户: ${nickname} (${username})`);
      console.log(`      📍 位置: ${location_name} → ${destination}`);
      console.log(`      📋 计划ID: ${plan_id}, 状态: ${plan_status}`);
      console.log(`      🚶 进度: 第${current_day}天, 景点${parseInt(step_index) + 1}, 状态: ${progress_status}`);
      console.log(`      📍 当前景点: ${location}`);
      console.log(`      ⏰ 预计完成时间: ${expected_complete_time}`);
      console.log(`      🕐 当前时间: ${current_time}`);
      
      // 计算剩余时间
      if (expected_complete_time) {
        const now = new Date(current_time);
        const expectedTime = new Date(expected_complete_time);
        const remainingMs = expectedTime - now;
        const remainingSeconds = Math.floor(remainingMs / 1000);
        
        if (remainingSeconds > 0) {
          const mins = Math.floor(remainingSeconds / 60);
          const secs = remainingSeconds % 60;
          console.log(`      ⏱️  剩余时间: ${mins}分${secs}秒`);
        } else {
          console.log(`      ⏱️  剩余时间: 已过期 (${Math.abs(remainingSeconds)}秒前)`);
        }
      }
      console.log('');
    }
  });
}

console.log('\n✅ 测试完成');
console.log('\n📝 倒计时机制说明:');
console.log('   1. 前端基于 expected_complete_time 计算剩余时间');
console.log('   2. 前端每秒递减 remainingSeconds，更新显示');
console.log('   3. 倒计时结束时，前端调用后端 API 获取最新进度');
console.log('   4. 后端检查 expected_complete_time，如果已过期则自动推进');
console.log('   5. 前端每30秒定期轮询，确保状态同步');
console.log('   6. 关闭页面后，后端继续基于 expected_complete_time 自动推进');
console.log('   7. 重新打开页面时，从 expected_complete_time 重新计算剩余时间\n');
