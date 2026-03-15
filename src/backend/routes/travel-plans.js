const express = require('express');
const router = express.Router();
const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, '../database/myhouse.db');

// 生成旅行计划（AI）
router.post('/generate', async (req, res) => {
    try {
        const { userId, destination, travelMode, currentLocation } = req.body;
        
        if (!userId || !destination || !currentLocation) {
            return res.status(400).json({ 
                success: false, 
                error: '缺少必要参数：userId, destination, currentLocation' 
            });
        }

        console.log(`📝 收到生成旅行计划请求: 用户${userId}, ${currentLocation} → ${destination}`);

        const db = new Database(DB_PATH);
        
        // 调用生成服务
        const { generateTravelPlan } = require('../services/travel-plan-generator');
        const planData = await generateTravelPlan(
            userId, 
            destination, 
            travelMode || 'same_city', 
            currentLocation,
            db
        );
        
        db.close();
        
        console.log(`✅ 旅行计划生成成功: ${planData.estimatedDays} 天, ${planData.dailyPlans.length} 个景点`);
        
        res.json({ success: true, data: planData });
    } catch (error) {
        console.error('❌ 生成旅行计划失败:', error);
        res.status(500).json({ 
            success: false, 
            error: '生成旅行计划失败: ' + error.message 
        });
    }
});

// 创建旅行计划
router.post('/', (req, res) => {
    try {
        const { userId, destination, travelMode, estimatedDays, dailyPlans } = req.body;
        
        if (!userId || !destination || !dailyPlans) {
            return res.status(400).json({ error: '缺少必要参数' });
        }

        const db = new Database(DB_PATH);
        
        // 插入旅行计划
        const result = db.prepare(`
            INSERT INTO travel_plans (user_id, destination, travel_mode, estimated_days, daily_plans, plan_status)
            VALUES (?, ?, ?, ?, ?, 'active')
        `).run(userId, destination, travelMode, estimatedDays, JSON.stringify(dailyPlans));
        
        const planId = result.lastInsertRowid;
        
        // 初始化旅行进度（带预计完成时间）
        const firstStep = dailyPlans[0];
        const duration = 5 / 60; // 测试模式：固定5秒
        const now = new Date();
        const expectedCompleteTime = new Date(now.getTime() + 5 * 1000); // 5秒
        
        db.prepare(`
            INSERT OR REPLACE INTO travel_progress 
            (user_id, plan_id, current_day, step_index, progress_status, location, remaining_seconds, expected_complete_time)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(userId, planId, firstStep.day || 1, 0, 'traveling', firstStep.location, 5, expectedCompleteTime.toISOString());
        
        console.log(`✅ 创建旅行计划成功，预计完成时间: ${expectedCompleteTime.toISOString()}`);
        
        db.close();
        
        res.json({ 
            success: true, 
            data: { 
                id: planId,
                userId,
                destination,
                travelMode,
                estimatedDays,
                dailyPlans
            } 
        });
    } catch (error) {
        console.error('创建旅行计划失败:', error);
        res.status(500).json({ error: '创建旅行计划失败' });
    }
});

// 获取用户的旅行计划列表
router.get('/user/:userId', (req, res) => {
    try {
        const { userId } = req.params;
        const db = new Database(DB_PATH);
        
        const plans = db.prepare(`
            SELECT id, user_id as userId, destination, travel_mode as travelMode, 
                   estimated_days as estimatedDays, daily_plans as dailyPlans,
                   plan_status as status, created_at as createdAt, completed_at as completedAt
            FROM travel_plans
            WHERE user_id = ?
            ORDER BY created_at DESC
        `).all(userId);
        
        // 解析 JSON 字段
        const parsedPlans = plans.map(plan => ({
            ...plan,
            dailyPlans: JSON.parse(plan.dailyPlans)
        }));
        
        db.close();
        
        res.json({ success: true, data: parsedPlans });
    } catch (error) {
        console.error('获取旅行计划失败:', error);
        res.status(500).json({ error: '获取旅行计划失败' });
    }
});

// 获取当前活跃的旅行计划
router.get('/user/:userId/active', (req, res) => {
    try {
        const { userId } = req.params;
        const db = new Database(DB_PATH);
        
        const plan = db.prepare(`
            SELECT id, user_id as userId, destination, travel_mode as travelMode, 
                   estimated_days as estimatedDays, daily_plans as dailyPlans,
                   plan_status as status, created_at as createdAt
            FROM travel_plans
            WHERE user_id = ? AND plan_status = 'active'
            ORDER BY created_at DESC
            LIMIT 1
        `).get(userId);
        
        if (plan) {
            plan.dailyPlans = JSON.parse(plan.dailyPlans);
        }
        
        db.close();
        
        res.json({ success: true, data: plan || null });
    } catch (error) {
        console.error('获取活跃旅行计划失败:', error);
        res.status(500).json({ error: '获取活跃旅行计划失败' });
    }
});

// 更新旅行计划状态
router.put('/:planId/status', (req, res) => {
    try {
        const { planId } = req.params;
        const { status } = req.body;
        
        const db = new Database(DB_PATH);
        
        const updates = { plan_status: status };
        if (status === 'completed' || status === 'cancelled') {
            updates.completed_at = new Date().toISOString();
        }
        
        const result = db.prepare(`
            UPDATE travel_plans
            SET plan_status = ?, completed_at = ?
            WHERE id = ?
        `).run(status, updates.completed_at || null, planId);
        
        db.close();
        
        res.json({ success: true, data: { changes: result.changes } });
    } catch (error) {
        console.error('更新旅行计划状态失败:', error);
        res.status(500).json({ error: '更新旅行计划状态失败' });
    }
});

// 获取旅行进度（带自动推进功能）
router.get('/progress/:userId', async (req, res) => {
    try {
        const { userId } = req.params;
        const db = new Database(DB_PATH);
        
        let progress = db.prepare(`
            SELECT user_id as userId, plan_id as planId, current_day as currentDay,
                   step_index as stepIndex, progress_status as status, location,
                   remaining_seconds as remainingSeconds, last_update as lastUpdate,
                   expected_complete_time as expectedCompleteTime
            FROM travel_progress
            WHERE user_id = ?
        `).get(userId);
        
        if (!progress) {
            db.close();
            return res.json({ success: true, data: null });
        }
        
        // 🔥 核心逻辑：检查是否需要自动推进
        if (progress.expectedCompleteTime && progress.status === 'traveling') {
            const now = new Date();
            const expectedTime = new Date(progress.expectedCompleteTime);
            
            // 如果当前时间已超过预计完成时间，自动推进
            if (now >= expectedTime) {
                console.log(`⏰ 用户 ${userId} 的景点已完成，自动推进...`);
                
                // 获取旅行计划
                const plan = db.prepare(`
                    SELECT id, daily_plans, destination, estimated_days 
                    FROM travel_plans 
                    WHERE id = ?
                `).get(progress.planId);
                
                if (plan) {
                    const dailyPlans = JSON.parse(plan.daily_plans);
                    const currentSpot = dailyPlans[progress.stepIndex];
                    const nextIndex = progress.stepIndex + 1;
                    
                    if (nextIndex < dailyPlans.length) {
                        // 还有下一个景点
                        const nextSpot = dailyPlans[nextIndex];
                        
                        // 计算下一个景点的预计完成时间（测试模式：5秒）
                        const duration = 5 / 60; // 固定5秒
                        const nextExpectedTime = new Date(now.getTime() + 5 * 1000); // 5秒
                        
                        // 更新进度
                        db.prepare(`
                            UPDATE travel_progress 
                            SET current_day = ?, step_index = ?, location = ?, 
                                expected_complete_time = ?, last_update = datetime('now')
                            WHERE user_id = ?
                        `).run(nextSpot.day, nextIndex, nextSpot.location, nextExpectedTime.toISOString(), userId);
                        
                        console.log(`✅ 已推进到: ${nextSpot.location} (第${nextSpot.day}天)`);
                        
                        // 检查是否完成了一天（需要生成日记）
                        if (currentSpot && nextSpot.day > currentSpot.day) {
                            console.log(`📝 第${currentSpot.day}天已完成，调用AI生成日记...`);
                            
                            try {
                                // 获取当天访问的所有地点
                                const daySpots = dailyPlans.filter(spot => spot.day === currentSpot.day);
                                
                                // 获取用户记忆
                                const memories = db.prepare(`
                                    SELECT category, title, content FROM user_memories WHERE user_id = ?
                                `).all(userId);
                                
                                // 调用 AI 生成日记
                                const { generateTravelDiary } = require('../services/deepseek');
                                const diaryContent = await generateTravelDiary(
                                    memories,
                                    daySpots,
                                    plan.destination,
                                    currentSpot.day
                                );
                                
                                // 插入到 travel_diaries 表
                                db.prepare(`
                                    INSERT INTO travel_diaries (user_id, plan_id, day, destination, content, visited_places, created_at)
                                    VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
                                `).run(
                                    userId, 
                                    progress.planId, 
                                    currentSpot.day, 
                                    plan.destination, 
                                    diaryContent, 
                                    JSON.stringify(daySpots.map(s => s.location))
                                );
                                
                                console.log(`✅ 第${currentSpot.day}天日记已生成（AI）`);
                            } catch (diaryError) {
                                console.error('生成日记失败:', diaryError);
                            }
                        }
                        
                        // 返回更新后的进度
                        progress = {
                            userId,
                            planId: progress.planId,
                            currentDay: nextSpot.day,
                            stepIndex: nextIndex,
                            status: 'traveling',
                            location: nextSpot.location,
                            expectedCompleteTime: nextExpectedTime.toISOString(),
                            lastUpdate: new Date().toISOString()
                        };
                        
                    } else {
                        // 所有景点已完成
                        console.log(`🎉 用户 ${userId} 的旅行已全部完成`);
                        
                        // 生成最后一天的日记
                        try {
                            const lastDay = currentSpot.day;
                            const lastDaySpots = dailyPlans.filter(spot => spot.day === lastDay);
                            
                            // 获取用户记忆
                            const memories = db.prepare(`
                                SELECT category, title, content FROM user_memories WHERE user_id = ?
                            `).all(userId);
                            
                            // 调用 AI 生成最后一天的日记
                            const { generateFinalDayDiary } = require('../services/deepseek');
                            const diaryContent = await generateFinalDayDiary(
                                memories,
                                lastDaySpots,
                                plan.destination,
                                lastDay,
                                plan.estimated_days
                            );
                            
                            // 插入到 travel_diaries 表
                            db.prepare(`
                                INSERT INTO travel_diaries (user_id, plan_id, day, destination, content, visited_places, created_at)
                                VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
                            `).run(
                                userId, 
                                progress.planId, 
                                lastDay, 
                                plan.destination, 
                                diaryContent, 
                                JSON.stringify(lastDaySpots.map(s => s.location))
                            );
                            
                            console.log(`✅ 最后一天（第${lastDay}天）日记已生成（AI）`);
                        } catch (diaryError) {
                            console.error('生成最后一天日记失败:', diaryError);
                        }
                        
                        db.prepare(`
                            UPDATE travel_progress 
                            SET progress_status = 'all_completed', last_update = datetime('now')
                            WHERE user_id = ?
                        `).run(userId);
                        
                        db.prepare(`
                            UPDATE travel_plans 
                            SET plan_status = 'completed', completed_at = datetime('now')
                            WHERE id = ?
                        `).run(progress.planId);
                        
                        // ⭐ 同步更新 agent_status
                        db.prepare(`
                            UPDATE agent_status 
                            SET is_traveling = 0, last_update = datetime('now')
                            WHERE user_id = ?
                        `).run(userId);
                        
                        console.log(`✅ 用户 ${userId} 的 agent_status 已更新为未旅行`);
                        
                        progress.status = 'all_completed';
                    }
                }
            }
        }
        
        db.close();
        res.json({ success: true, data: progress });
        
    } catch (error) {
        console.error('获取旅行进度失败:', error);
        res.status(500).json({ error: '获取旅行进度失败' });
    }
});

// 更新旅行进度
router.put('/progress/:userId', (req, res) => {
    try {
        const { userId } = req.params;
        const { planId, currentDay, stepIndex, status, location, remainingSeconds, expectedCompleteTime } = req.body;
        
        const db = new Database(DB_PATH);
        
        const result = db.prepare(`
            INSERT OR REPLACE INTO travel_progress 
            (user_id, plan_id, current_day, step_index, progress_status, location, remaining_seconds, expected_complete_time, last_update)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
        `).run(userId, planId, currentDay, stepIndex, status, location, remainingSeconds || 0, expectedCompleteTime || null);
        
        db.close();
        
        res.json({ success: true, data: { changes: result.changes } });
    } catch (error) {
        console.error('更新旅行进度失败:', error);
        res.status(500).json({ error: '更新旅行进度失败' });
    }
});

// 删除旅行进度
router.delete('/progress/:userId', (req, res) => {
    try {
        const { userId } = req.params;
        const db = new Database(DB_PATH);
        
        const result = db.prepare(`
            DELETE FROM travel_progress WHERE user_id = ?
        `).run(userId);
        
        db.close();
        
        res.json({ success: true, data: { changes: result.changes } });
    } catch (error) {
        console.error('删除旅行进度失败:', error);
        res.status(500).json({ error: '删除旅行进度失败' });
    }
});

module.exports = router;
