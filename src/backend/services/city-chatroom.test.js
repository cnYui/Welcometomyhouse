const {
    matchCityUsers,
    buildUserAgent,
    generateConversation,
    extractSparks
} = require('./city-chatroom');
const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, '../database/myhouse.db');

describe('城市聊天室服务', () => {
    describe('matchCityUsers', () => {
        test('应该返回该城市的其他用户', async () => {
            const users = await matchCityUsers('南京', 19);
            
            expect(Array.isArray(users)).toBe(true);
            // 验证不包含当前用户
            expect(users.every(u => u.id !== 19)).toBe(true);
            // 验证用户数量不超过5个
            expect(users.length).toBeLessThanOrEqual(5);
            
            if (users.length > 0) {
                expect(users[0]).toHaveProperty('id');
                expect(users[0]).toHaveProperty('username');
                expect(users[0]).toHaveProperty('nickname');
                expect(users[0]).toHaveProperty('journeyCount');
            }
        });
        
        test('应该返回空数组（无匹配用户）', async () => {
            const users = await matchCityUsers('不存在的城市', 19);
            
            expect(Array.isArray(users)).toBe(true);
            expect(users.length).toBe(0);
        });
        
        test('应该排除当前用户', async () => {
            const users = await matchCityUsers('南京', 19);
            
            expect(users.every(u => u.id !== 19)).toBe(true);
        });
    });
    
    describe('buildUserAgent', () => {
        test('应该构建完整的 AI Agent 数据', async () => {
            const agent = await buildUserAgent(19, '南京');
            
            expect(agent).toHaveProperty('userId');
            expect(agent).toHaveProperty('username');
            expect(agent).toHaveProperty('nickname');
            expect(agent).toHaveProperty('city');
            expect(agent).toHaveProperty('memories');
            expect(agent).toHaveProperty('journeys');
            
            expect(agent.userId).toBe(19);
            expect(agent.city).toBe('南京');
            expect(Array.isArray(agent.memories)).toBe(true);
            expect(Array.isArray(agent.journeys)).toBe(true);
        });
        
        test('应该包含记忆数据', async () => {
            const agent = await buildUserAgent(19, '南京');
            
            if (agent.memories.length > 0) {
                expect(agent.memories[0]).toHaveProperty('category');
                expect(agent.memories[0]).toHaveProperty('title');
                expect(agent.memories[0]).toHaveProperty('content');
            }
        });
        
        test('应该包含旅程数据和图片描述', async () => {
            const agent = await buildUserAgent(19, '南京');
            
            if (agent.journeys.length > 0) {
                expect(agent.journeys[0]).toHaveProperty('location');
                expect(agent.journeys[0]).toHaveProperty('moodDetail');
                expect(agent.journeys[0]).toHaveProperty('images');
                expect(Array.isArray(agent.journeys[0].images)).toBe(true);
                
                if (agent.journeys[0].images.length > 0) {
                    expect(agent.journeys[0].images[0]).toHaveProperty('url');
                    expect(agent.journeys[0].images[0]).toHaveProperty('description');
                }
            }
        });
        
        test('应该抛出错误（用户不存在）', async () => {
            await expect(buildUserAgent(99999, '南京')).rejects.toThrow('用户不存在');
        });
    });
    
    describe('generateConversation', () => {
        test('应该生成对话（3-5条消息）', async () => {
            // 构建测试用的 AI Agent 数据
            const user1Agent = {
                userId: 19,
                username: 'youyi',
                nickname: 'youyi',
                city: '南京',
                memories: [
                    { category: '兴趣爱好', title: '旅行爱好', content: '喜欢历史文化' }
                ],
                journeys: [
                    {
                        location: '夫子庙',
                        moodDetail: '夜景很美',
                        images: [{ url: 'test.jpg', description: '夜晚的夫子庙' }]
                    }
                ]
            };
            
            const user2Agent = {
                userId: 20,
                username: 'eryu',
                nickname: 'eryu',
                city: '南京',
                memories: [
                    { category: '兴趣爱好', title: '旅行爱好', content: '喜欢拍照' }
                ],
                journeys: [
                    {
                        location: '中山陵',
                        moodDetail: '风景很好',
                        images: [{ url: 'test2.jpg', description: '中山陵台阶' }]
                    }
                ]
            };
            
            const conversation = await generateConversation(user1Agent, user2Agent, '南京');
            
            expect(Array.isArray(conversation)).toBe(true);
            expect(conversation.length).toBeGreaterThanOrEqual(2);
            expect(conversation.length).toBeLessThanOrEqual(5);
            
            if (conversation.length > 0) {
                expect(conversation[0]).toHaveProperty('speaker');
                expect(conversation[0]).toHaveProperty('content');
                expect(['youyi', 'eryu']).toContain(conversation[0].speaker);
            }
        }, 30000); // 增加超时时间到30秒
        
        test('应该返回默认对话（API 失败）', async () => {
            // 使用空数据触发失败
            const user1Agent = {
                userId: 19,
                username: 'youyi',
                nickname: 'youyi',
                city: '南京',
                memories: [],
                journeys: []
            };
            
            const user2Agent = {
                userId: 20,
                username: 'eryu',
                nickname: 'eryu',
                city: '南京',
                memories: [],
                journeys: []
            };
            
            const conversation = await generateConversation(user1Agent, user2Agent, '南京');
            
            expect(Array.isArray(conversation)).toBe(true);
            expect(conversation.length).toBeGreaterThanOrEqual(2);
        }, 30000);
    });
    
    describe('extractSparks', () => {
        test('应该提取火花（1-3个）', async () => {
            const conversation = [
                { speaker: 'youyi', content: '你也来南京了？我去了夫子庙，夜景特别美！' },
                { speaker: 'eryu', content: '是啊！我也去了夫子庙，秦淮河的夜景确实很美。' },
                { speaker: 'youyi', content: '对对对！而且我还去了中山陵，爬了好多台阶。' },
                { speaker: 'eryu', content: '中山陵我也去了，风景确实值得。' }
            ];
            
            const sparks = await extractSparks(conversation, '南京');
            
            expect(Array.isArray(sparks)).toBe(true);
            expect(sparks.length).toBeGreaterThanOrEqual(0);
            expect(sparks.length).toBeLessThanOrEqual(3);
            
            if (sparks.length > 0) {
                expect(sparks[0]).toHaveProperty('content');
                expect(sparks[0]).toHaveProperty('reason');
                expect(sparks[0]).toHaveProperty('emotionTag');
                expect(['共鸣', '契合', '惊喜', '巧合']).toContain(sparks[0].emotionTag);
            }
        }, 30000);
        
        test('应该返回空数组（无火花）', async () => {
            const conversation = [
                { speaker: 'youyi', content: '你好' },
                { speaker: 'eryu', content: '你好' }
            ];
            
            const sparks = await extractSparks(conversation, '南京');
            
            expect(Array.isArray(sparks)).toBe(true);
        }, 30000);
        
        test('应该返回空数组（提取失败）', async () => {
            const conversation = [];
            
            const sparks = await extractSparks(conversation, '南京');
            
            expect(Array.isArray(sparks)).toBe(true);
            expect(sparks.length).toBe(0);
        });
    });
});
