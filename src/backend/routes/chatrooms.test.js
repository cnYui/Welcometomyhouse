const request = require('supertest');
const express = require('express');
const chatroomsRouter = require('./chatrooms');

// 创建测试应用
const app = express();
app.use(express.json());
app.use('/api/chatrooms', chatroomsRouter);

describe('城市聊天室 API', () => {
    describe('POST /api/chatrooms/match', () => {
        test('应该返回匹配的用户列表', async () => {
            const response = await request(app)
                .post('/api/chatrooms/match')
                .send({
                    city: '南京',
                    userId: 19
                });
            
            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data).toHaveProperty('hasUsers');
            expect(response.body.data).toHaveProperty('users');
            expect(Array.isArray(response.body.data.users)).toBe(true);
        });
        
        test('应该返回空状态（无匹配用户）', async () => {
            const response = await request(app)
                .post('/api/chatrooms/match')
                .send({
                    city: '不存在的城市',
                    userId: 19
                });
            
            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data.hasUsers).toBe(false);
            expect(response.body.data.users.length).toBe(0);
            expect(response.body.data.message).toBe('这里还未有人踏足过，你是第一位');
        });
        
        test('应该返回 400（缺少参数）', async () => {
            const response = await request(app)
                .post('/api/chatrooms/match')
                .send({
                    city: '南京'
                    // 缺少 userId
                });
            
            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
            expect(response.body.error).toContain('缺少必需参数');
        });
    });
    
    describe('POST /api/chatrooms/generate-conversations', () => {
        test('应该生成对话和火花', async () => {
            // 先匹配用户
            const matchResponse = await request(app)
                .post('/api/chatrooms/match')
                .send({
                    city: '南京',
                    userId: 19
                });
            
            if (matchResponse.body.data.hasUsers && matchResponse.body.data.users.length > 0) {
                const otherUserIds = matchResponse.body.data.users.map(u => u.id).slice(0, 2);
                
                const response = await request(app)
                    .post('/api/chatrooms/generate-conversations')
                    .send({
                        city: '南京',
                        userId: 19,
                        otherUserIds: otherUserIds
                    });
                
                expect(response.status).toBe(200);
                expect(response.body.success).toBe(true);
                expect(response.body.data).toHaveProperty('conversations');
                expect(Array.isArray(response.body.data.conversations)).toBe(true);
                
                if (response.body.data.conversations.length > 0) {
                    const conv = response.body.data.conversations[0];
                    expect(conv).toHaveProperty('otherUser');
                    expect(conv).toHaveProperty('messages');
                    expect(conv).toHaveProperty('sparks');
                    expect(Array.isArray(conv.messages)).toBe(true);
                    expect(Array.isArray(conv.sparks)).toBe(true);
                }
            } else {
                console.log('⚠️ 跳过测试：没有匹配的用户');
            }
        }, 60000); // 增加超时时间到60秒
        
        test('应该返回 400（缺少参数）', async () => {
            const response = await request(app)
                .post('/api/chatrooms/generate-conversations')
                .send({
                    city: '南京',
                    userId: 19
                    // 缺少 otherUserIds
                });
            
            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
            expect(response.body.error).toContain('缺少必需参数');
        });
        
        test('应该返回 400（otherUserIds 不是数组）', async () => {
            const response = await request(app)
                .post('/api/chatrooms/generate-conversations')
                .send({
                    city: '南京',
                    userId: 19,
                    otherUserIds: 20 // 不是数组
                });
            
            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
            expect(response.body.error).toContain('缺少必需参数');
        });
    });
});
