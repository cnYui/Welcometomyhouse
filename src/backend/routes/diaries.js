const express = require('express');
const router = express.Router();
const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, '../database/myhouse.db');

// 获取用户的所有日记
router.get('/user/:userId', (req, res) => {
    try {
        const { userId } = req.params;
        const db = new Database(DB_PATH);
        
        const diaries = db.prepare(`
            SELECT 
                id, 
                user_id as userId, 
                plan_id as planId,
                day, 
                destination, 
                content, 
                visited_places as visitedPlaces,
                image_url as imageUrl,
                created_at as createdAt
            FROM travel_diaries
            WHERE user_id = ?
            ORDER BY created_at DESC
        `).all(userId);
        
        // 解析 visitedPlaces JSON
        const parsedDiaries = diaries.map(diary => ({
            ...diary,
            visitedPlaces: diary.visitedPlaces ? JSON.parse(diary.visitedPlaces) : []
        }));
        
        db.close();
        
        res.json({ success: true, data: parsedDiaries });
    } catch (error) {
        console.error('获取日记失败:', error);
        res.status(500).json({ error: '获取日记失败' });
    }
});

// 创建日记
router.post('/', (req, res) => {
    try {
        const { userId, planId, day, destination, content, visitedPlaces, imageUrl } = req.body;
        
        if (!userId || !destination || !content) {
            return res.status(400).json({ error: '缺少必要参数' });
        }

        const db = new Database(DB_PATH);
        
        const result = db.prepare(`
            INSERT INTO travel_diaries (user_id, plan_id, day, destination, content, visited_places, image_url)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(
            userId, 
            planId || null, 
            day || null, 
            destination, 
            content, 
            visitedPlaces ? JSON.stringify(visitedPlaces) : null,
            imageUrl || null
        );
        
        const diary = db.prepare(`
            SELECT 
                id, 
                user_id as userId, 
                plan_id as planId,
                day, 
                destination, 
                content, 
                visited_places as visitedPlaces,
                image_url as imageUrl,
                created_at as createdAt
            FROM travel_diaries
            WHERE id = ?
        `).get(result.lastInsertRowid);
        
        // 解析 visitedPlaces
        if (diary.visitedPlaces) {
            diary.visitedPlaces = JSON.parse(diary.visitedPlaces);
        }
        
        db.close();
        
        res.json({ success: true, data: diary });
    } catch (error) {
        console.error('创建日记失败:', error);
        res.status(500).json({ error: '创建日记失败' });
    }
});

// 更新日记图片
router.put('/:diaryId/image', (req, res) => {
    try {
        const { diaryId } = req.params;
        const { imageUrl } = req.body;
        
        if (!imageUrl) {
            return res.status(400).json({ error: '缺少图片URL' });
        }

        const db = new Database(DB_PATH);
        
        const result = db.prepare(`
            UPDATE travel_diaries
            SET image_url = ?
            WHERE id = ?
        `).run(imageUrl, diaryId);
        
        if (result.changes === 0) {
            db.close();
            return res.status(404).json({ error: '日记不存在' });
        }
        
        const diary = db.prepare(`
            SELECT 
                id, 
                user_id as userId, 
                plan_id as planId,
                day, 
                destination, 
                content, 
                visited_places as visitedPlaces,
                image_url as imageUrl,
                created_at as createdAt
            FROM travel_diaries
            WHERE id = ?
        `).get(diaryId);
        
        if (diary.visitedPlaces) {
            diary.visitedPlaces = JSON.parse(diary.visitedPlaces);
        }
        
        db.close();
        
        res.json({ success: true, data: diary });
    } catch (error) {
        console.error('更新日记图片失败:', error);
        res.status(500).json({ error: '更新日记图片失败' });
    }
});

// 删除日记
router.delete('/:diaryId', (req, res) => {
    try {
        const { diaryId } = req.params;
        const db = new Database(DB_PATH);
        
        const result = db.prepare(`
            DELETE FROM travel_diaries WHERE id = ?
        `).run(diaryId);
        
        db.close();
        
        res.json({ success: true, data: { changes: result.changes } });
    } catch (error) {
        console.error('删除日记失败:', error);
        res.status(500).json({ error: '删除日记失败' });
    }
});

// 生成日记图片（AI）
router.post('/:diaryId/generate-image', async (req, res) => {
    try {
        const { diaryId } = req.params;
        const db = new Database(DB_PATH);
        
        // 获取日记信息
        const diary = db.prepare(`
            SELECT content, destination, visited_places
            FROM travel_diaries
            WHERE id = ?
        `).get(diaryId);
        
        if (!diary) {
            db.close();
            return res.status(404).json({ error: '日记不存在' });
        }
        
        console.log(`🎨 开始为日记 ${diaryId} 生成图片...`);
        
        // 调用 StepFun 生成图片
        const { generateTravelImage } = require('../services/stepfun');
        const visitedPlaces = diary.visited_places ? JSON.parse(diary.visited_places) : [];
        
        const imageUrl = await generateTravelImage(
            diary.content,
            diary.destination,
            visitedPlaces
        );
        
        if (!imageUrl) {
            db.close();
            return res.status(500).json({ error: '图片生成失败' });
        }
        
        // 更新数据库
        db.prepare(`
            UPDATE travel_diaries
            SET image_url = ?
            WHERE id = ?
        `).run(imageUrl, diaryId);
        
        // 获取更新后的日记
        const updatedDiary = db.prepare(`
            SELECT 
                id, 
                user_id as userId, 
                plan_id as planId,
                day, 
                destination, 
                content, 
                visited_places as visitedPlaces,
                image_url as imageUrl,
                created_at as createdAt
            FROM travel_diaries
            WHERE id = ?
        `).get(diaryId);
        
        if (updatedDiary.visitedPlaces) {
            updatedDiary.visitedPlaces = JSON.parse(updatedDiary.visitedPlaces);
        }
        
        db.close();
        
        console.log(`✅ 日记 ${diaryId} 的图片已生成`);
        
        res.json({ success: true, data: updatedDiary });
    } catch (error) {
        console.error('生成日记图片失败:', error);
        res.status(500).json({ error: '生成日记图片失败: ' + error.message });
    }
});

// 检查日记是否已生成
router.get('/check/:userId/:planId/:day', (req, res) => {
    try {
        const { userId, planId, day } = req.params;
        const db = new Database(DB_PATH);
        
        const diary = db.prepare(`
            SELECT id
            FROM travel_diaries
            WHERE user_id = ? AND plan_id = ? AND day = ?
        `).get(userId, planId, day);
        
        db.close();
        
        res.json({ success: true, data: { exists: !!diary } });
    } catch (error) {
        console.error('检查日记失败:', error);
        res.status(500).json({ error: '检查日记失败' });
    }
});

module.exports = router;
