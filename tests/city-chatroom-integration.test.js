const request = require('supertest');
const express = require('express');
const Database = require('better-sqlite3');
const path = require('path');

// 导入路由
const chatroomsRouter = require('../src/backend/routes/chatrooms');
const sparksRouter = require('../src/backend/routes/sparks');
const imagesRouter = require('../src/backend/routes/images');
const journeyRouter = require('../src/backend/routes/journey');

const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, '../src/backend/database/myhouse.db');

// 创建测试应用
const app = express();
app.use(express.json());
app.use('/api/chatrooms', chatroomsRouter);
app.use('/api/sparks', sparksRouter);
app.use('/api/images', imagesRouter);
app.use('/api/journey', journeyRouter);

/**
 * 集成测试：城市聊天室和火花功能完整流程
 * 测试从发布记忆到生成火花的完整流程
 */

describe('城市聊天室和火花功能 - 集成测试', () => {
    
    let testUserId;
    let testCity;
    let testJourneyId;
    
    beforeAll(() => {
        // 设置测试数据
        testUserId = 19;
        testCity = '南京';
        
        // 确保测试用户存在
        const db = new Database(DB_PATH);
        const user = db.prepare('SELECT id FROM users WHERE id = ?').get(testUserId);
        
        if (!user) {
            console.warn('⚠️ 测试用户不存在，某些测试可能会失败');
        }
        
        db.close();
    });
    
    /**
     * 测试 1: 完整流程集成测试
     * 流程：发布记忆 → 图片理解 → 匹配用户 → 生成对话 → 提取火花 → 保存火花
     */
    describe('完整流程集成测试', () => {
        
        test('应该完成从匹配用户到保存火花的完整流程', async () => {
            // Step 1: 匹配城市用户
            console.log('📍 Step 1: 匹配城市用户');
            const matchResponse = await request(app)
                .post('/api/chatrooms/match')
                .send({
                    city: testCity,
                    userId: testUserId
                });
            
            expect(matchResponse.status).toBe(200);
            expect(matchResponse.body.success).toBe(true);
            expect(matchResponse.body.data).toHaveProperty('hasUsers');
            expect(matchResponse.body.data).toHaveProperty('users');
            
            const hasUsers = matchResponse.body.data.hasUsers;
            const matchedUsers = matchResponse.body.data.users;
            
            console.log(`✅ 匹配结果: ${hasUsers ? `找到 ${matchedUsers.length} 个用户` : '无匹配用户'}`);
            
            if (!hasUsers || matchedUsers.length === 0) {
                console.log('⚠️ 没有匹配的用户，跳过后续测试');
                return;
            }
            
            // 验证匹配用户数据
            expect(matchedUsers.length).toBeGreaterThan(0);
            expect(matchedUsers.length).toBeLessThanOrEqual(5);
            matchedUsers.forEach(user => {
                expect(user).toHaveProperty('id');
                expect(user).toHaveProperty('username');
                expect(user).toHaveProperty('nickname');
                expect(user.id).not.toBe(testUserId); // 不包含当前用户
            });
            
            // Step 2: 生成对话和提取火花
            console.log('💬 Step 2: 生成对话和提取火花');
            const otherUserIds = matchedUsers.map(u => u.id).slice(0, 2); // 最多取2个用户
            
            const conversationResponse = await request(app)
                .post('/api/chatrooms/generate-conversations')
                .send({
                    city: testCity,
                    userId: testUserId,
                    otherUserIds: otherUserIds
                });
            
            expect(conversationResponse.status).toBe(200);
            expect(conversationResponse.body.success).toBe(true);
            expect(conversationResponse.body.data).toHaveProperty('conversations');
            
            const conversations = conversationResponse.body.data.conversations;
            expect(Array.isArray(conversations)).toBe(true);
            expect(conversations.length).toBeGreaterThan(0);
            
            console.log(`✅ 生成了 ${conversations.length} 个对话`);
            
            // 验证对话数据
            conversations.forEach(conv => {
                expect(conv).toHaveProperty('otherUser');
                expect(conv).toHaveProperty('messages');
                expect(conv).toHaveProperty('sparks');
                
                // 验证消息格式
                expect(Array.isArray(conv.messages)).toBe(true);
                expect(conv.messages.length).toBeGreaterThanOrEqual(2);
                expect(conv.messages.length).toBeLessThanOrEqual(5);
                
                conv.messages.forEach(msg => {
                    expect(msg).toHaveProperty('speaker');
                    expect(msg).toHaveProperty('content');
                    expect(typeof msg.speaker).toBe('string');
                    expect(typeof msg.content).toBe('string');
                });
                
                // 验证火花格式
                expect(Array.isArray(conv.sparks)).toBe(true);
                expect(conv.sparks.length).toBeLessThanOrEqual(3);
                
                conv.sparks.forEach(spark => {
                    expect(spark).toHaveProperty('content');
                    expect(spark).toHaveProperty('reason');
                    expect(spark).toHaveProperty('emotionTag');
                    expect(['共鸣', '契合', '惊喜', '巧合']).toContain(spark.emotionTag);
                });
                
                console.log(`  - 与 ${conv.otherUser.nickname} 的对话: ${conv.messages.length} 条消息, ${conv.sparks.length} 个火花`);
            });
            
            // Step 3: 保存火花到数据库
            console.log('💾 Step 3: 保存火花到数据库');
            
            for (const conv of conversations) {
                if (conv.sparks.length > 0) {
                    for (const spark of conv.sparks) {
                        const saveResponse = await request(app)
                            .post('/api/sparks')
                            .send({
                                userId: testUserId,
                                otherUserId: conv.otherUser.id,
                                city: testCity,
                                conversation: conv.messages,
                                spark: spark
                            });
                        
                        expect(saveResponse.status).toBe(200);
                        expect(saveResponse.body.success).toBe(true);
                        expect(saveResponse.body.data).toHaveProperty('sparkId');
                    }
                }
            }
            
            console.log('✅ 火花保存成功');
            
            // Step 4: 查询用户火花列表
            console.log('📋 Step 4: 查询用户火花列表');
            
            const sparksResponse = await request(app)
                .get(`/api/sparks/user/${testUserId}`);
            
            expect(sparksResponse.status).toBe(200);
            expect(sparksResponse.body.success).toBe(true);
            expect(sparksResponse.body.data).toHaveProperty('sparks');
            expect(Array.isArray(sparksResponse.body.data.sparks)).toBe(true);
            
            const savedSparks = sparksResponse.body.data.sparks;
            console.log(`✅ 查询到 ${savedSparks.length} 个火花`);
            
            // 验证火花数据完整性
            savedSparks.forEach(spark => {
                expect(spark).toHaveProperty('id');
                expect(spark).toHaveProperty('other_user_id');
                expect(spark).toHaveProperty('other_user_nickname');
                expect(spark).toHaveProperty('city');
                expect(spark).toHaveProperty('spark_content');
                expect(spark).toHaveProperty('spark_reason');
                expect(spark).toHaveProperty('emotion_tag');
                expect(spark).toHaveProperty('created_at');
            });
            
            console.log('✅ 完整流程测试通过');
            
        }, 120000); // 2分钟超时
        
        test('应该正确处理无匹配用户的场景', async () => {
            const response = await request(app)
                .post('/api/chatrooms/match')
                .send({
                    city: '不存在的城市_测试',
                    userId: testUserId
                });
            
            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data.hasUsers).toBe(false);
            expect(response.body.data.users.length).toBe(0);
            expect(response.body.data.message).toBe('这里还未有人踏足过，你是第一位');
        });
        
        test('应该正确处理 API 错误', async () => {
            // 测试缺少必需参数
            const response = await request(app)
                .post('/api/chatrooms/match')
                .send({
                    city: testCity
                    // 缺少 userId
                });
            
            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
            expect(response.body.error).toContain('缺少必需参数');
        });
    });
    
    /**
     * 测试 2: 数据一致性验证
     * 验证每个步骤的数据正确性
     */
    describe('数据一致性验证', () => {
        
        test('匹配的用户应该在数据库中存在', async () => {
            const response = await request(app)
                .post('/api/chatrooms/match')
                .send({
                    city: testCity,
                    userId: testUserId
                });
            
            if (response.body.data.hasUsers) {
                const matchedUsers = response.body.data.users;
                const db = new Database(DB_PATH);
                
                matchedUsers.forEach(user => {
                    const dbUser = db.prepare('SELECT id FROM users WHERE id = ?').get(user.id);
                    expect(dbUser).toBeTruthy();
                    expect(dbUser.id).toBe(user.id);
                });
                
                db.close();
            }
        });
        
        test('生成的对话应该包含正确的用户名', async () => {
            const matchResponse = await request(app)
                .post('/api/chatrooms/match')
                .send({
                    city: testCity,
                    userId: testUserId
                });
            
            if (matchResponse.body.data.hasUsers && matchResponse.body.data.users.length > 0) {
                const otherUserIds = matchResponse.body.data.users.map(u => u.id).slice(0, 1);
                
                const convResponse = await request(app)
                    .post('/api/chatrooms/generate-conversations')
                    .send({
                        city: testCity,
                        userId: testUserId,
                        otherUserIds: otherUserIds
                    });
                
                if (convResponse.body.success && convResponse.body.data.conversations.length > 0) {
                    const conversation = convResponse.body.data.conversations[0];
                    const db = new Database(DB_PATH);
                    
                    const currentUser = db.prepare('SELECT username FROM users WHERE id = ?').get(testUserId);
                    const otherUser = db.prepare('SELECT username FROM users WHERE id = ?').get(conversation.otherUser.id);
                    
                    db.close();
                    
                    // 验证对话中的 speaker 是正确的用户名
                    conversation.messages.forEach(msg => {
                        expect([currentUser.username, otherUser.username]).toContain(msg.speaker);
                    });
                }
            }
        }, 60000);
        
        test('保存的火花应该能够正确查询', async () => {
            const db = new Database(DB_PATH);
            
            // 查询数据库中的火花
            const sparks = db.prepare(`
                SELECT * FROM conversation_sparks
                WHERE user_id = ?
                ORDER BY created_at DESC
                LIMIT 5
            `).all(testUserId);
            
            db.close();
            
            // 通过 API 查询火花
            const response = await request(app)
                .get(`/api/sparks/user/${testUserId}`);
            
            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            
            const apiSparks = response.body.data.sparks;
            
            // 验证数量一致
            expect(apiSparks.length).toBeGreaterThanOrEqual(Math.min(sparks.length, 5));
        });
    });
    
    /**
     * 测试 3: 性能和限制验证
     */
    describe('性能和限制验证', () => {
        
        test('匹配用户数量不应超过 5 个', async () => {
            const response = await request(app)
                .post('/api/chatrooms/match')
                .send({
                    city: testCity,
                    userId: testUserId
                });
            
            expect(response.status).toBe(200);
            expect(response.body.data.users.length).toBeLessThanOrEqual(5);
        });
        
        test('对话消息数量应该在 2-5 条之间', async () => {
            const matchResponse = await request(app)
                .post('/api/chatrooms/match')
                .send({
                    city: testCity,
                    userId: testUserId
                });
            
            if (matchResponse.body.data.hasUsers && matchResponse.body.data.users.length > 0) {
                const otherUserIds = matchResponse.body.data.users.map(u => u.id).slice(0, 1);
                
                const convResponse = await request(app)
                    .post('/api/chatrooms/generate-conversations')
                    .send({
                        city: testCity,
                        userId: testUserId,
                        otherUserIds: otherUserIds
                    });
                
                if (convResponse.body.success && convResponse.body.data.conversations.length > 0) {
                    convResponse.body.data.conversations.forEach(conv => {
                        expect(conv.messages.length).toBeGreaterThanOrEqual(2);
                        expect(conv.messages.length).toBeLessThanOrEqual(5);
                    });
                }
            }
        }, 60000);
        
        test('火花数量应该在 0-3 个之间', async () => {
            const matchResponse = await request(app)
                .post('/api/chatrooms/match')
                .send({
                    city: testCity,
                    userId: testUserId
                });
            
            if (matchResponse.body.data.hasUsers && matchResponse.body.data.users.length > 0) {
                const otherUserIds = matchResponse.body.data.users.map(u => u.id).slice(0, 1);
                
                const convResponse = await request(app)
                    .post('/api/chatrooms/generate-conversations')
                    .send({
                        city: testCity,
                        userId: testUserId,
                        otherUserIds: otherUserIds
                    });
                
                if (convResponse.body.success && convResponse.body.data.conversations.length > 0) {
                    convResponse.body.data.conversations.forEach(conv => {
                        expect(conv.sparks.length).toBeGreaterThanOrEqual(0);
                        expect(conv.sparks.length).toBeLessThanOrEqual(3);
                    });
                }
            }
        }, 60000);
    });
});
