// 测试脚本：验证结束旅程功能
const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'myhouse.db');

function testEndTravel() {
    console.log('🧪 测试结束旅程功能\n');
    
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
        
        // 1. 查询旅行计划状态
        console.log('📋 旅行计划状态:');
        const plans = db.prepare(`
            SELECT id, destination, plan_status, created_at, completed_at
            FROM travel_plans
            WHERE user_id = ?
            ORDER BY created_at DESC
            LIMIT 3
        `).all(userId);
        
        if (plans.length === 0) {
            console.log('   （无旅行计划）\n');
        } else {
            plans.forEach(plan => {
                console.log(`   - ${plan.destination}: ${plan.plan_status}`);
                if (plan.completed_at) {
                    console.log(`     完成时间: ${plan.completed_at}`);
                }
            });
            console.log('');
        }
        
        // 2. 查询旅行进度
        console.log('⏱️ 旅行进度:');
        const progress = db.prepare(`
            SELECT plan_id, current_day, step_index, location, progress_status, expected_complete_time
            FROM travel_progress
            WHERE user_id = ?
        `).get(userId);
        
        if (!progress) {
            console.log('   （无进行中的旅行）\n');
        } else {
            console.log(`   计划ID: ${progress.plan_id}`);
            console.log(`   第 ${progress.current_day} 天`);
            console.log(`   景点索引: ${progress.step_index}`);
            console.log(`   当前位置: ${progress.location}`);
            console.log(`   状态: ${progress.progress_status}`);
            console.log(`   预计完成: ${progress.expected_complete_time}\n`);
        }
        
        // 3. 查询 agent 状态
        console.log('🤖 Agent 状态:');
        const agent = db.prepare(`
            SELECT is_traveling, location_name, last_update
            FROM agent_status
            WHERE user_id = ?
        `).get(userId);
        
        if (!agent) {
            console.log('   （无 agent 记录）\n');
        } else {
            console.log(`   is_traveling: ${agent.is_traveling}`);
            console.log(`   location_name: ${agent.location_name || '（无）'}`);
            console.log(`   last_update: ${agent.last_update}\n`);
        }
        
        // 4. 总结
        console.log('📊 状态总结:');
        const activePlans = plans.filter(p => p.plan_status === 'active').length;
        const hasProgress = !!progress;
        const isTraveling = agent?.is_traveling === 1;
        
        console.log(`   活跃旅行计划: ${activePlans} 个`);
        console.log(`   旅行进度记录: ${hasProgress ? '存在' : '不存在'}`);
        console.log(`   Agent 旅行状态: ${isTraveling ? '旅行中' : '空闲'}\n`);
        
        // 5. 验证一致性
        console.log('✅ 一致性检查:');
        const isConsistent = (activePlans === 0 && !hasProgress && !isTraveling) ||
                            (activePlans > 0 && hasProgress && isTraveling);
        
        if (isConsistent) {
            console.log('   ✅ 数据一致！');
            if (activePlans === 0) {
                console.log('   状态: 用户未在旅行');
            } else {
                console.log('   状态: 用户正在旅行');
            }
        } else {
            console.log('   ❌ 数据不一致！');
            console.log(`   - 活跃计划: ${activePlans > 0 ? '有' : '无'}`);
            console.log(`   - 进度记录: ${hasProgress ? '有' : '无'}`);
            console.log(`   - Agent状态: ${isTraveling ? '旅行中' : '空闲'}`);
        }
        
        db.close();
        
    } catch (error) {
        console.error('❌ 测试失败:', error);
        db.close();
        process.exit(1);
    }
}

// 执行测试
testEndTravel();
