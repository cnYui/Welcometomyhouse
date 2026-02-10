const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { analyzeMovieStyle, generateSpeech } = require('../services/stepfun');
const { generateMoviePosterLocal } = require('../services/imageProcessor');
const { smartEditImage } = require('../services/aiImageEditor');

// 生成电影大片
router.post('/generate', async (req, res) => {
    try {
        const { journey_id, movie_name, user_id = 1 } = req.body;

        if (!journey_id || !movie_name) {
            return res.status(400).json({
                success: false,
                error: '缺少必要参数: journey_id 和 movie_name'
            });
        }

        const db = req.app.get('db');

        // 获取行程记录
        const journey = db.prepare('SELECT * FROM journeys WHERE id = ?').get(journey_id);
        
        if (!journey) {
            return res.status(404).json({ success: false, error: '行程不存在' });
        }

        console.log('🎬 开始生成电影大片...');
        console.log('📍 行程:', journey.title);
        console.log('🎞️ 影视作品:', movie_name);

        // 获取本地图片路径
        const uploadDir = process.env.UPLOAD_PATH || './uploads';
        const imagePath = path.join(uploadDir, path.basename(journey.image_url));
        
        if (!fs.existsSync(imagePath)) {
            throw new Error('原始图片不存在: ' + imagePath);
        }
        
        // 将图片转换为base64
        const imageBuffer = fs.readFileSync(imagePath);
        const imageBase64 = imageBuffer.toString('base64');
        console.log('📸 图片已转换为base64格式');

        // Step 1: 使用 step-3 多模态模型分析影视风格（结合图片和文字）
        console.log('🤖 Step 1: 使用step-3分析影视风格（包含图片分析）...');
        const styleAnalysis = await analyzeMovieStyle(journey, movie_name, imageBase64);
        console.log('✅ 风格分析完成:', styleAnalysis);

        // Step 2: 使用AI图片编辑模型生成大片
        console.log('🖼️ Step 2: 生成电影大片图...');
        
        let processedImageBuffer = null;
        let usedMethod = 'AI';
        
        // 尝试使用AI模型编辑
        try {
            processedImageBuffer = await smartEditImage(
                imagePath,
                styleAnalysis,
                styleAnalysis.subtitles
            );
        } catch (error) {
            console.log('⚠️ AI编辑失败，将使用本地处理');
            processedImageBuffer = null;
        }
        
        // 如果AI编辑失败，使用本地Sharp处理
        if (!processedImageBuffer) {
            console.log('🎨 使用本地图片处理引擎（Sharp + 拉伸式字幕）...');
            usedMethod = '本地Sharp';
            processedImageBuffer = await generateMoviePosterLocal(
                imagePath,
                styleAnalysis,
                styleAnalysis.subtitles
            );
        }

        // 保存生成的图片
        const filename = `movie_${uuidv4()}.jpg`;
        const localPath = path.join(uploadDir, filename);
        fs.writeFileSync(localPath, processedImageBuffer);
        const savedImageUrl = `/uploads/${filename}`;

        console.log(`✅ 大片图生成完成（使用: ${usedMethod}）`);

        // Step 3: 使用 step-tts-2 生成语音（优先使用电影情绪基调）
        console.log('🎤 Step 3: 生成语音朗读（匹配电影情绪）...');
        const speechText = styleAnalysis.subtitles.join('。');
        const voiceEmotion = styleAnalysis.voice_emotion || styleAnalysis.movie_emotion || journey.mood;
        const audioBuffer = await generateSpeech(speechText, journey.mood, voiceEmotion);

        // 保存音频文件
        const audioFilename = `audio_${uuidv4()}.mp3`;
        const audioPath = path.join(uploadDir, audioFilename);
        fs.writeFileSync(audioPath, audioBuffer);
        const audioUrl = `/uploads/${audioFilename}`;

        console.log('✅ 语音生成完成');

        // 保存到数据库
        const result = db.prepare(`
            INSERT INTO movies (
                journey_id, user_id, movie_name, movie_style,
                original_image, generated_image, subtitle, audio_url, voice_emotion
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            journey_id,
            user_id,
            movie_name,
            styleAnalysis.movie_style,
            journey.image_url,
            savedImageUrl,
            styleAnalysis.subtitles.join(' / '),
            audioUrl,
            voiceEmotion  // 使用电影情绪基调
        );

        const movie = db.prepare('SELECT * FROM movies WHERE id = ?').get(result.lastInsertRowid);

        console.log('🎉 电影大片生成完成!');

        res.json({
            success: true,
            data: {
                ...movie,
                style_analysis: styleAnalysis
            }
        });
    } catch (error) {
        console.error('❌ 生成电影大片失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 获取用户所有大片
router.get('/user/:user_id', (req, res) => {
    try {
        const { user_id } = req.params;
        const db = req.app.get('db');

        const movies = db.prepare(`
            SELECT m.*, j.title as journey_title, j.location_name, j.visit_time
            FROM movies m
            JOIN journeys j ON m.journey_id = j.id
            WHERE m.user_id = ?
            ORDER BY m.created_at DESC
        `).all(user_id);

        res.json({ success: true, data: movies });
    } catch (error) {
        console.error('获取大片列表失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 获取大片详情
router.get('/:id', (req, res) => {
    try {
        const { id } = req.params;
        const db = req.app.get('db');

        const movie = db.prepare(`
            SELECT m.*, j.title as journey_title, j.location_name, j.visit_time,
                   j.description, j.mood, j.mood_detail
            FROM movies m
            JOIN journeys j ON m.journey_id = j.id
            WHERE m.id = ?
        `).get(id);

        if (!movie) {
            return res.status(404).json({ success: false, error: '大片不存在' });
        }

        res.json({ success: true, data: movie });
    } catch (error) {
        console.error('获取大片详情失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 切换收藏状态
router.post('/:id/favorite', (req, res) => {
    try {
        const { id } = req.params;
        const db = req.app.get('db');

        // 首先添加is_favorite列（如果不存在）
        try {
            db.prepare('ALTER TABLE movies ADD COLUMN is_favorite INTEGER DEFAULT 0').run();
        } catch (e) {
            // 列已存在，忽略错误
        }

        // 获取当前状态
        const movie = db.prepare('SELECT is_favorite FROM movies WHERE id = ?').get(id);
        
        if (!movie) {
            return res.status(404).json({ success: false, error: '大片不存在' });
        }

        // 切换状态
        const newStatus = movie.is_favorite ? 0 : 1;
        db.prepare('UPDATE movies SET is_favorite = ? WHERE id = ?').run(newStatus, id);

        res.json({ 
            success: true, 
            is_favorite: newStatus,
            message: newStatus ? '已收藏' : '已取消收藏'
        });
    } catch (error) {
        console.error('切换收藏状态失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 删除大片
router.delete('/:id', (req, res) => {
    try {
        const { id } = req.params;
        const db = req.app.get('db');

        // 获取大片信息,删除关联文件
        const movie = db.prepare('SELECT * FROM movies WHERE id = ?').get(id);
        
        if (movie) {
            const uploadDir = process.env.UPLOAD_PATH || './uploads';
            
            // 删除生成的图片
            if (movie.generated_image) {
                const imagePath = path.join(uploadDir, path.basename(movie.generated_image));
                if (fs.existsSync(imagePath)) {
                    fs.unlinkSync(imagePath);
                }
            }
            
            // 删除音频文件
            if (movie.audio_url) {
                const audioPath = path.join(uploadDir, path.basename(movie.audio_url));
                if (fs.existsSync(audioPath)) {
                    fs.unlinkSync(audioPath);
                }
            }
        }

        db.prepare('DELETE FROM movies WHERE id = ?').run(id);

        res.json({ success: true, message: '大片已删除' });
    } catch (error) {
        console.error('删除大片失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
