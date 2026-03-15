const express = require('express');
const router = express.Router();
const { analyzeImage } = require('../services/stepfun-vision');
const { authMiddleware } = require('../middleware/auth');

/**
 * POST /api/images/analyze
 * 分析图片并返回描述（支持缓存）
 */
router.post('/analyze', authMiddleware, async (req, res) => {
    try {
        const { imageUrl, journeyId, prompt } = req.body;
        const db = req.app.get('db');
        
        if (!imageUrl) {
            return res.status(400).json({
                success: false,
                error: '缺少 imageUrl 参数'
            });
        }
        
        console.log(`🖼️  收到图片分析请求: ${imageUrl.substring(0, 50)}...`);
        
        // 1. 检查缓存：查询是否已有该图片的描述
        const cached = db.prepare(`
            SELECT description, model, created_at 
            FROM image_descriptions 
            WHERE image_url = ?
        `).get(imageUrl);
        
        if (cached) {
            console.log('✅ 缓存命中，直接返回已有描述');
            return res.json({
                success: true,
                data: {
                    description: cached.description,
                    model: cached.model,
                    cached: true,
                    cachedAt: cached.created_at
                }
            });
        }
        
        // 2. 缓存未命中：调用 StepFun API 分析图片
        console.log('📡 缓存未命中，调用 StepFun API...');
        const description = await analyzeImage(imageUrl, prompt);
        
        // 3. 保存描述到数据库
        if (journeyId) {
            try {
                db.prepare(`
                    INSERT INTO image_descriptions (journey_id, image_url, description, model)
                    VALUES (?, ?, ?, ?)
                `).run(journeyId, imageUrl, description, 'step-1o-turbo-vision');
                
                console.log('✅ 图片描述已保存到数据库');
            } catch (error) {
                // 如果是唯一性约束错误（图片URL已存在），忽略
                if (error.message.includes('UNIQUE constraint')) {
                    console.log('ℹ️  图片描述已存在，跳过保存');
                } else {
                    console.error('❌ 保存图片描述失败:', error);
                }
            }
        }
        
        res.json({
            success: true,
            data: {
                description,
                model: 'step-1o-turbo-vision',
                cached: false
            }
        });
        
    } catch (error) {
        console.error('❌ 图片分析失败:', error);
        res.status(500).json({
            success: false,
            error: error.message || '图片分析失败'
        });
    }
});

/**
 * POST /api/images/batch-analyze
 * 批量分析图片（异步处理）
 */
router.post('/batch-analyze', authMiddleware, async (req, res) => {
    try {
        const { images, journeyId } = req.body;
        const db = req.app.get('db');
        
        if (!images || !Array.isArray(images) || images.length === 0) {
            return res.status(400).json({
                success: false,
                error: '缺少 images 参数或格式错误'
            });
        }
        
        console.log(`🖼️  收到批量图片分析请求: ${images.length} 张图片`);
        
        // 立即返回响应，异步处理图片分析
        res.json({
            success: true,
            message: `已接收 ${images.length} 张图片，正在后台处理...`,
            data: {
                count: images.length,
                processing: true
            }
        });
        
        // 异步处理图片分析
        (async () => {
            for (const imageUrl of images) {
                try {
                    // 检查缓存
                    const cached = db.prepare(`
                        SELECT description FROM image_descriptions WHERE image_url = ?
                    `).get(imageUrl);
                    
                    if (cached) {
                        console.log(`✅ 图片已有描述（缓存）: ${imageUrl.substring(0, 50)}...`);
                        continue;
                    }
                    
                    // 调用 API 分析
                    const description = await analyzeImage(imageUrl);
                    
                    // 保存到数据库
                    if (journeyId) {
                        try {
                            db.prepare(`
                                INSERT INTO image_descriptions (journey_id, image_url, description, model)
                                VALUES (?, ?, ?, ?)
                            `).run(journeyId, imageUrl, description, 'step-1o-turbo-vision');
                            
                            console.log(`✅ 图片描述已保存: ${imageUrl.substring(0, 50)}...`);
                        } catch (error) {
                            if (!error.message.includes('UNIQUE constraint')) {
                                console.error('❌ 保存图片描述失败:', error);
                            }
                        }
                    }
                } catch (error) {
                    console.error(`❌ 分析图片失败: ${imageUrl}`, error);
                }
            }
            
            console.log('✅ 批量图片分析完成');
        })();
        
    } catch (error) {
        console.error('❌ 批量图片分析失败:', error);
        res.status(500).json({
            success: false,
            error: error.message || '批量图片分析失败'
        });
    }
});

/**
 * GET /api/images/descriptions/:journeyId
 * 获取某个 journey 的所有图片描述
 */
router.get('/descriptions/:journeyId', authMiddleware, async (req, res) => {
    try {
        const { journeyId } = req.params;
        const db = req.app.get('db');
        
        const descriptions = db.prepare(`
            SELECT id, image_url, description, model, created_at
            FROM image_descriptions
            WHERE journey_id = ?
            ORDER BY created_at ASC
        `).all(journeyId);
        
        res.json({
            success: true,
            data: descriptions
        });
        
    } catch (error) {
        console.error('❌ 获取图片描述失败:', error);
        res.status(500).json({
            success: false,
            error: error.message || '获取图片描述失败'
        });
    }
});

module.exports = router;
