// 修复脚本：为所有正在旅行的旅行添加 expected_complete_time
const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'myhouse.db');

function fixExpectedTime() {
    console.log('🔧 开始修复 expected_complete_time...\n');
    
    const db = new Database(DB_PATH);
    
    try {
        // 查询所有正在旅行的进度（没有 expected_complete_time 的）
        const progressList = db.prepare(`
            SELECT user_id, plan_id, current_day, step_index, progress_status, location, expected_complete_time
            FROM travel_progress
            WHERE progress_status = 'traveling'
        `).all();
        
        if (progressList.length === 0) {
            console.log('❌ 没有找到正在旅行的进度');
            db.close();
            return;
        }
        
        console.log(`📋 找到 ${progressList.length} 个旅行进度:\n`);
        
        progressList.forEach(progress => {
            // 获取用户信息
            const user = db.prepare('SELECT username, nickname FROM users WHERE id = ?').get(progress.user_id);
            const userName = user ? (user.nickname || user.username) : `用户${progress.user_id}`;
            
            console.log(`👤 ${userName} (ID: ${progress.user_id}):`);
            console.log(`   当前位置: ${progress.location}`);
            console.log(`   第 ${progress.current_day} 天，景点 ${progress.step_index}`);
            console.log(`   当前 expected_complete_time: ${progress.expected_complete_time}`);
            
            if (progress.expected_complete_time) {
                console.log(`   ✅ 已有 expected_complete_time，跳过`);
                console.log('');
                return;
            }
            
            // 计算 expected_complete_time（测试模式：1分钟后）
            const now = new Date();
            const duration = 1; // 固定1分钟
            const expectedCompleteTime = new Date(now.getTime() + duration * 60 * 1000);
            const isoString = expectedCompleteTime.toISOString();
            
            console.log(`   🔧 设置为: ${isoString}`);
            
            // 更新数据库
            const result = db.prepare(`
                UPDATE travel_progress
                SET expected_complete_time = ?, last_update = datetime('now')
                WHERE user_id = ? AND progress_status = 'traveling'
            `).run(isoString, progress.user_id);
            
            console.log(`   📊 更新结果: changes = ${result.changes}`);
            
            if (result.changes > 0) {
                // 验证更新
                const updated = db.prepare(`
                    SELECT expected_complete_time 
                    FROM travel_progress 
                    WHERE user_id = ?
                `).get(progress.user_id);
                
                console.log(`   ✅ 验证: ${updated.expected_complete_time}`);
            } else {
                console.log(`   ❌ 更新失败`);
            }
            console.log('');
        });
        
        db.close();
        console.log('✅ 修复完成！\n');
        
    } catch (error) {
        console.error('❌ 修复失败:', error);
        db.close();
        process.exit(1);
    }
}

// 执行修复
fixExpectedTime();
