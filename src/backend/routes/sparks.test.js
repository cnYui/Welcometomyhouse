const request = require('supertest');
const express = require('express');
const sparksRouter = require('./sparks');
const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, '../database/myhouse.db');

// 创建测试应用
const app = express();
app.use(express.json());
app.use('/api/sparks', sparksRouter);

describe('火花 API', () => {
    let testSparkId;
    
    describe('POST /api/sparks', () => {
        test('应该保存火花', async () => {
            const response = await request(app)
                .post('/api/sparks')
                .send({
                    userId: 19,
                    otherUserId: 20,
                    city: '南京',
                    conversationData: JSON.stringify([
                        { speaker: 'youyi', content: '你好' },
                        { speaker: 'eryu', content: '你好' }
                    ]),
                    sparkContent: '测试火花内容',
                    sparkReason: '测试原因',
                    emotionTag: '共鸣'
                });
            
            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data).toHaveProperty('id');
            
            testSparkId = response.body.data.id;
        });
        
        test('应该返回 400（缺少参数）', async () => {
            const response = await request(app)
                .post('/api/sparks')
                .send({
                    userId: 19,
                    otherUserId: 20
                    // 缺少其他参数
                });
            
            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
            expect(response.body.error).toContain('缺少必需参数');
        });
    });
    
    describe('GET /api/sparks/user/:userId', () => {
        test('应该返回用户的火花列表', async () => {
            const response = await request(app)
                .get('/api/sparks/user/19');
            
            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(Array.isArray(response.body.data)).toBe(true);
            
            if (response.body.data.length > 0) {
                const spark = response.body.data[0];
                expect(spark).toHaveProperty('id');
                expect(spark).toHaveProperty('otherUser');
                expect(spark).toHaveProperty('city');
                expect(spark).toHaveProperty('sparkContent');
                expect(spark).toHaveProperty('emotionTag');
                expect(spark).toHaveProperty('createdAt');
            }
        });
        
        test('应该返回空数组（用户无火花）', async () => {
            const response = await request(app)
                .get('/api/sparks/user/99999');
            
            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(Array.isArray(response.body.data)).toBe(true);
            expect(response.body.data.length).toBe(0);
        });
    });
    
    describe('GET /api/sparks/:sparkId', () => {
        test('应该返回火花详情', async () => {
            if (!testSparkId) {
                console.log('⚠️ 跳过测试：没有测试火花 ID');
                return;
            }
            
            const response = await request(app)
                .get(`/api/sparks/${testSparkId}`);
            
            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data).toHaveProperty('id');
            expect(response.body.data).toHaveProperty('otherUser');
            expect(response.body.data).toHaveProperty('city');
            expect(response.body.data).toHaveProperty('sparkContent');
            expect(response.body.data).toHaveProperty('conversationData');
        });
        
        test('应该返回 404（火花不存在）', async () => {
            const response = await request(app)
                .get('/api/sparks/99999');
            
            expect(response.status).toBe(404);
            expect(response.body.success).toBe(false);
            expect(response.body.error).toContain('火花不存在');
        });
    });
    
    // 清理测试数据
    afterAll(() => {
        if (testSparkId) {
            try {
                const db = new Database(DB_PATH);
                db.prepare('DELETE FROM conversation_sparks WHERE id = ?').run(testSparkId);
                db.close();
                console.log(`🧹 清理测试火花: id=${testSparkId}`);
            } catch (error) {
                console.error('清理测试数据失败:', error);
            }
        }
    });
});
