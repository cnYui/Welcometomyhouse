// 查询 youyi 用户的旅行日记
const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'myhouse.db');

function checkYouyiDiaries() {
    console.log('📋 查询 youyi 的旅行日记...\n');
    
    const db = new Database(DB_PATH);
    
    try {
        // 1. 查找 youyi 用户
        const user = db.prepare(`
            SELECT id, username, nickname 
            FROM users 
            WHERE username = 'youyi'
        `).get();
        
        if (!user) {
            console.log('❌ 未找到用户 youyi');
            db.close();
            return;
        }
        
        console.log(`✅ 找到用户: ${user.nickname} (ID: ${user.id})\n`);
        
        // 2. 查询旅行日记
        const diaries = db.prepare(`
            SELECT id, plan_id, day, destination, content, visited_places, image_url, created_at
            FROM travel_diaries
            WHERE user_id = ?
            ORDER BY created_at DESC
        `).all(user.id);
        
        if (diaries.length === 0) {
            console.log('📭 youyi 还没有旅行日记\n');
        } else {
            console.log(`📚 找到 ${diaries.length} 篇旅行日记:\n`);
            
            diaries.forEach((diary, index) => {
                console.log(`${'='.repeat(60)}`);
                console.log(`日记 #${index + 1}`);
                console.log(`${'='.repeat(60)}`);
                console.log(`ID: ${diary.id}`);
                console.log(`计划ID: ${diary.plan_id}`);
                console.log(`第 ${diary.day} 天`);
                console.log(`目的地: ${diary.destination}`);
                console.log(`创建时间: ${diary.created_at}`);
                console.log(`\n📝 日记内容:`);
                console.log(diary.content || '(无内容)');
                
                if (diary.visited_places) {
                    console.log(`\n📍 游览景点:`);
                    console.log(diary.visited_places);
                }
                
                if (diary.image_url) {
                    console.log(`\n🖼️ 图片: ${diary.image_url}`);
                }
                
                console.log('\n');
            });
        }
        
        // 3. 查询旅行计划
        const plans = db.prepare(`
            SELECT id, destination, travel_mode, estimated_days, plan_status, created_at
            FROM travel_plans
            WHERE user_id = ?
            ORDER BY created_at DESC
        `).all(user.id);
        
        if (plans.length > 0) {
            console.log(`\n🗺️ 旅行计划 (${plans.length} 个):\n`);
            plans.forEach((plan, index) => {
                console.log(`${index + 1}. ${plan.destination} (${plan.travel_mode})`);
                console.log(`   状态: ${plan.plan_status}`);
                console.log(`   预计天数: ${plan.estimated_days} 天`);
                console.log(`   创建时间: ${plan.created_at}\n`);
            });
        }
        
        // 4. 查询旅行进度
        const progress = db.prepare(`
            SELECT plan_id, current_day, step_index, progress_status, location, 
                   expected_complete_time, last_update
            FROM travel_progress
            WHERE user_id = ?
        `).get(user.id);
        
        if (progress) {
            console.log(`\n⏱️ 当前旅行进度:\n`);
            console.log(`计划ID: ${progress.plan_id}`);
            console.log(`第 ${progress.current_day} 天`);
            console.log(`景点索引: ${progress.step_index}`);
            console.log(`当前位置: ${progress.location}`);
            console.log(`状态: ${progress.progress_status}`);
            console.log(`预计完成时间: ${progress.expected_complete_time || '(未设置)'}`);
            console.log(`最后更新: ${progress.last_update}\n`);
        }
        
        db.close();
        
    } catch (error) {
        console.error('❌ 查询失败:', error);
        db.close();
    }
}

// 执行查询
checkYouyiDiaries();
