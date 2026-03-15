const { analyzeImage, analyzeImages } = require('./stepfun-vision');
const axios = require('axios');

// Mock axios
jest.mock('axios');

describe('StepFun Vision Service', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        // 设置环境变量
        process.env.STEPFUN_API_KEY = 'test-api-key';
        process.env.STEPFUN_API_ENDPOINT = 'https://api.stepfun.com/v1';
    });
    
    describe('analyzeImage', () => {
        test('成功分析图片', async () => {
            // Mock 成功响应
            axios.post.mockResolvedValue({
                data: {
                    choices: [{
                        message: {
                            content: '这是一张美丽的风景照片，展现了夕阳下的海滩，沙滩上有几个人在散步。'
                        }
                    }]
                }
            });
            
            const imageUrl = 'http://localhost:7860/uploads/test.jpg';
            const description = await analyzeImage(imageUrl);
            
            expect(description).toBe('这是一张美丽的风景照片，展现了夕阳下的海滩，沙滩上有几个人在散步。');
            expect(axios.post).toHaveBeenCalledTimes(1);
            expect(axios.post).toHaveBeenCalledWith(
                'https://api.stepfun.com/v1/chat/completions',
                expect.objectContaining({
                    model: 'step-1o-turbo-vision',
                    messages: expect.arrayContaining([
                        expect.objectContaining({ role: 'system' }),
                        expect.objectContaining({
                            role: 'user',
                            content: expect.arrayContaining([
                                expect.objectContaining({ type: 'text' }),
                                expect.objectContaining({
                                    type: 'image_url',
                                    image_url: {
                                        url: imageUrl,
                                        detail: 'high'
                                    }
                                })
                            ])
                        })
                    ])
                }),
                expect.objectContaining({
                    headers: expect.objectContaining({
                        'Authorization': 'Bearer test-api-key'
                    }),
                    timeout: 10000
                })
            );
        });
        
        test('API 返回空描述时使用默认值', async () => {
            axios.post.mockResolvedValue({
                data: {
                    choices: [{
                        message: {
                            content: ''
                        }
                    }]
                }
            });
            
            const description = await analyzeImage('http://localhost:7860/uploads/test.jpg');
            
            expect(description).toBe('图片内容');
        });
        
        test('超时处理', async () => {
            // Mock 超时错误
            const timeoutError = new Error('timeout of 10000ms exceeded');
            timeoutError.code = 'ECONNABORTED';
            axios.post.mockRejectedValue(timeoutError);
            
            const description = await analyzeImage('http://localhost:7860/uploads/test.jpg');
            
            expect(description).toBe('图片内容');
        });
        
        test('API 错误时使用默认描述', async () => {
            // Mock API 错误
            axios.post.mockRejectedValue({
                response: {
                    data: {
                        error: {
                            message: 'Invalid API key'
                        }
                    }
                }
            });
            
            const description = await analyzeImage('http://localhost:7860/uploads/test.jpg');
            
            expect(description).toBe('图片内容');
        });
        
        test('网络错误时使用默认描述', async () => {
            axios.post.mockRejectedValue(new Error('Network error'));
            
            const description = await analyzeImage('http://localhost:7860/uploads/test.jpg');
            
            expect(description).toBe('图片内容');
        });
        
        test('使用自定义提示词', async () => {
            axios.post.mockResolvedValue({
                data: {
                    choices: [{
                        message: {
                            content: '图片中有一只猫'
                        }
                    }]
                }
            });
            
            const customPrompt = '请描述图片中的动物';
            await analyzeImage('http://localhost:7860/uploads/cat.jpg', customPrompt);
            
            expect(axios.post).toHaveBeenCalledWith(
                expect.any(String),
                expect.objectContaining({
                    messages: expect.arrayContaining([
                        expect.objectContaining({
                            role: 'user',
                            content: expect.arrayContaining([
                                expect.objectContaining({
                                    type: 'text',
                                    text: customPrompt
                                })
                            ])
                        })
                    ])
                }),
                expect.any(Object)
            );
        });
    });
    
    describe('analyzeImages', () => {
        test('批量分析多张图片', async () => {
            axios.post
                .mockResolvedValueOnce({
                    data: {
                        choices: [{
                            message: { content: '第一张图片描述' }
                        }]
                    }
                })
                .mockResolvedValueOnce({
                    data: {
                        choices: [{
                            message: { content: '第二张图片描述' }
                        }]
                    }
                });
            
            const imageUrls = [
                'http://localhost:7860/uploads/img1.jpg',
                'http://localhost:7860/uploads/img2.jpg'
            ];
            
            const results = await analyzeImages(imageUrls);
            
            expect(results).toHaveLength(2);
            expect(results[0]).toEqual({
                url: imageUrls[0],
                description: '第一张图片描述'
            });
            expect(results[1]).toEqual({
                url: imageUrls[1],
                description: '第二张图片描述'
            });
            expect(axios.post).toHaveBeenCalledTimes(2);
        });
        
        test('批量分析时部分失败', async () => {
            axios.post
                .mockResolvedValueOnce({
                    data: {
                        choices: [{
                            message: { content: '第一张图片描述' }
                        }]
                    }
                })
                .mockRejectedValueOnce(new Error('API error'));
            
            const imageUrls = [
                'http://localhost:7860/uploads/img1.jpg',
                'http://localhost:7860/uploads/img2.jpg'
            ];
            
            const results = await analyzeImages(imageUrls);
            
            expect(results).toHaveLength(2);
            expect(results[0].description).toBe('第一张图片描述');
            expect(results[1].description).toBe('图片内容'); // 失败时使用默认值
        });
    });
});
