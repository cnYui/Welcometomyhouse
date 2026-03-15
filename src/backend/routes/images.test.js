const request = require('supertest');
const express = require('express');
const imagesRouter = require('./images');
const { analyzeImage } = require('../services/stepfun-vision');

// Mock dependencies
jest.mock('../services/stepfun-vision');
jest.mock('../middleware/auth', () => ({
    authMiddleware: (req, res, next) => {
        req.userId = 19; // Mock user ID
        next();
    }
}));

describe('Images API', () => {
    let app;
    let mockDb;
    
    beforeEach(() => {
        app = express();
        app.use(express.json());
        
        // Mock database
        mockDb = {
            prepare: jest.fn()
        };
        app.set('db', mockDb);
        
        app.use('/api/images', imagesRouter);
        
        jest.clearAllMocks();
    });
    
    describe('POST /api/images/analyze', () => {
        test('新图片分析成功', async () => {
            // Mock 数据库查询（缓存未命中）
            mockDb.prepare.mockReturnValueOnce({
                get: jest.fn().mockReturnValue(null)
            });
            
            // Mock 数据库插入
            mockDb.prepare.mockReturnValueOnce({
                run: jest.fn().mockReturnValue({ lastInsertRowid: 1 })
            });
            
            // Mock StepFun API
            analyzeImage.mockResolvedValue('这是一张美丽的风景照片');
            
            const response = await request(app)
                .post('/api/images/analyze')
                .send({
                    imageUrl: 'http://localhost:7860/uploads/test.jpg',
                    journeyId: 123
                });
            
            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data.description).toBe('这是一张美丽的风景照片');
            expect(response.body.data.cached).toBe(false);
            expect(analyzeImage).toHaveBeenCalledWith('http://localhost:7860/uploads/test.jpg', undefined);
        });
        
        test('缓存命中直接返回', async () => {
            // Mock 数据库查询（缓存命中）
            mockDb.prepare.mockReturnValueOnce({
                get: jest.fn().mockReturnValue({
                    description: '缓存的图片描述',
                    model: 'step-1o-turbo-vision',
                    created_at: '2026-03-08 10:00:00'
                })
            });
            
            const response = await request(app)
                .post('/api/images/analyze')
                .send({
                    imageUrl: 'http://localhost:7860/uploads/test.jpg',
                    journeyId: 123
                });
            
            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data.description).toBe('缓存的图片描述');
            expect(response.body.data.cached).toBe(true);
            expect(analyzeImage).not.toHaveBeenCalled();
        });
        
        test('缺少 imageUrl 参数', async () => {
            const response = await request(app)
                .post('/api/images/analyze')
                .send({});
            
            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
            expect(response.body.error).toBe('缺少 imageUrl 参数');
        });
        
        test('使用自定义提示词', async () => {
            mockDb.prepare.mockReturnValueOnce({
                get: jest.fn().mockReturnValue(null)
            });
            
            mockDb.prepare.mockReturnValueOnce({
                run: jest.fn().mockReturnValue({ lastInsertRowid: 1 })
            });
            
            analyzeImage.mockResolvedValue('图片中有一只猫');
            
            const response = await request(app)
                .post('/api/images/analyze')
                .send({
                    imageUrl: 'http://localhost:7860/uploads/cat.jpg',
                    journeyId: 123,
                    prompt: '请描述图片中的动物'
                });
            
            expect(response.status).toBe(200);
            expect(analyzeImage).toHaveBeenCalledWith(
                'http://localhost:7860/uploads/cat.jpg',
                '请描述图片中的动物'
            );
        });
    });
    
    describe('POST /api/images/batch-analyze', () => {
        test('批量分析图片', async () => {
            const response = await request(app)
                .post('/api/images/batch-analyze')
                .send({
                    images: [
                        'http://localhost:7860/uploads/img1.jpg',
                        'http://localhost:7860/uploads/img2.jpg'
                    ],
                    journeyId: 123
                });
            
            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data.count).toBe(2);
            expect(response.body.data.processing).toBe(true);
        });
        
        test('缺少 images 参数', async () => {
            const response = await request(app)
                .post('/api/images/batch-analyze')
                .send({});
            
            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
        });
        
        test('images 参数格式错误', async () => {
            const response = await request(app)
                .post('/api/images/batch-analyze')
                .send({
                    images: 'not-an-array'
                });
            
            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
        });
    });
    
    describe('GET /api/images/descriptions/:journeyId', () => {
        test('获取 journey 的所有图片描述', async () => {
            mockDb.prepare.mockReturnValueOnce({
                all: jest.fn().mockReturnValue([
                    {
                        id: 1,
                        image_url: 'http://localhost:7860/uploads/img1.jpg',
                        description: '第一张图片描述',
                        model: 'step-1o-turbo-vision',
                        created_at: '2026-03-08 10:00:00'
                    },
                    {
                        id: 2,
                        image_url: 'http://localhost:7860/uploads/img2.jpg',
                        description: '第二张图片描述',
                        model: 'step-1o-turbo-vision',
                        created_at: '2026-03-08 10:05:00'
                    }
                ])
            });
            
            const response = await request(app)
                .get('/api/images/descriptions/123');
            
            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data).toHaveLength(2);
            expect(response.body.data[0].description).toBe('第一张图片描述');
        });
    });
});
