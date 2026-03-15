// 清理脚本：手动清理 youyi 的旅行数据
const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'myhouse.db');

function cleanupTravel() {
    console.log('🧹 清理 youyi 的旅行数据\n');
    
    const db = new Database(DB_PATH);
    
    try {
        // 查询 youyi 的用户ID
        const user = db.prepare('SELECT id, username, nickname FROM users WHERE username = ?').get('youyi');
        
        if (!user) {
            console.log('❌ 找不到 youyi 用户');
            db.close();
            return;
        }
        
        const userId = user.id;
        const userName = user.nickname || user.username;
        
        console.log(`👤 用户: ${userName} (ID: ${userId})\n`);
        
        // 1. 取消活跃的旅行计划
        console.log('📋 取消活跃的旅行计划...');
        const result1 = db.prepare(`
            UPDATE travel_plans
            SET plan_status = 'cancelled', completed_at = datetime('now')
            WHERE user_id = ? AND plan_status = 'active'
        `).run(userId);
        console.log(`   ✅ 更新了 ${result1.changes} 条记录\n`);
        
        // 2. 删除旅行进度
        console.log('⏱️ 删除旅行进度...');
        const result2 = db.prepare(`
            DELETE FROM travel_progress
            WHERE user_id = ?
        `).run(userId);
        console.log(`   ✅ 删除了 ${result2.changes} 条记录\n`);
        
        // 3. 确保 agent 状态为空闲
        console.log('🤖 确保 Agent 状态为空闲...');
        const result3 = db.prepare(`
            UPDATE agent_status
            SET is_traveling = 0, last_update = datetime('now')
            WHERE user_id = ?
        `).run(userId);
        console.log(`   ✅ 更新了 ${result3.changes} 条记录\n`);
        
        console.log('✅ 清理完成！\n');
        
        // 验证结果
        console.log('📊 验证结果:');
        const activePlans = db.prepare(`
            SELECT COUNT(*) as count FROM travel_plans 
            WHERE user_id = ? AND plan_status = 'active'
        `).get(userId).count;
        
        const progressCount = db.prepare(`
            SELECT COUNT(*) as count FROM travel_progress 
            WHERE user_id = ?
        `).get(userId).count;
        
        const agent = db.prepare(`
            SELECT is_traveling FROM agent_status 
            WHERE user_id = ?
        `).get(userId);
        
        console.log(`   活跃旅行计划: ${activePlans} 个`);
        console.log(`   旅行进度记录: ${progressCount} 条`);
        console.log(`   Agent 旅行状态: ${agent?.is_traveling === 1 ? '旅行中' : '空闲'}\n`);
        
        if (activePlans === 0 && progressCount === 0 && agent?.is_traveling === 0) {
            console.log('✅ 数据已完全清理，状态一致！');
        } else {
            console.log('⚠️ 数据可能还有残留');
        }
        
        db.close();
        
    } catch (error) {
        console.error('❌ 清理失败:', error);
        db.close();
        process.exit(1);
    }
}

// 执行清理
cleanupTravel();
