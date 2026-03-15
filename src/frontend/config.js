// API 配置文件 - 前后端分离架构
// 前端运行在 3000 端口，后端运行在 7860 端口

const API_CONFIG = {
    // 高德地图配置
    AMAP_KEY: 'eff8ab024dd806b392d1216eb0f7abdb',
    AMAP_SECURITY_CODE: 'a096728c5e8eadaf7b4c2d88b2ea9f26',
    
    // DeepSeek API
    DEEPSEEK_API_KEY: 'sk-6bfef9d6ffc541a1b994002c3a656884',
    DEEPSEEK_API_ENDPOINT: 'https://api.deepseek.com/v1',
    DEEPSEEK_MODEL: 'deepseek-reasoner',
    
    // StepFun API
    STEPFUN_API_KEY: 'bqljX3l0oHvdrAfI2BlJskQ4lwR2clR7uDiFo4kBPtZkNFuw5aeFdqK3gL3qJl6F',
    STEPFUN_API_ENDPOINT: 'https://api.stepfun.com/v1',
    
    // SecondMe OAuth
    SECONDME_CLIENT_ID: '1fd10355-ad04-43b1-a479-5a868b505130',
    SECONDME_CLIENT_SECRET: 'ac32984bf4152a822720b299009cdd252fafc0f6e0594ffade427a3a7e592de4',
    SECONDME_API_BASE: 'https://api.mindverse.com/gate/lab',
    SECONDME_OAUTH_URL: 'https://go.second.me/oauth/',
    
    // 后端 API (前后端分离 - 后端运行在7860端口)
    // 自动检测环境：本地开发使用 localhost，部署环境使用当前域名
    BACKEND_API_BASE: (() => {
        if (typeof window !== 'undefined') {
            const hostname = window.location.hostname;
            const protocol = window.location.protocol;
            // 本地开发环境
            if (hostname === 'localhost' || hostname === '127.0.0.1') {
                return 'http://localhost:7860/api';
            }
            // 部署环境：使用当前域名的 7860 端口
            return `${protocol}//${hostname}:7860/api`;
        }
        // Node.js 环境默认值
        return 'http://localhost:7860/api';
    })()
};

// 如果在浏览器环境中，尝试从全局配置覆盖
if (typeof window !== 'undefined' && window.APP_CONFIG) {
    Object.assign(API_CONFIG, window.APP_CONFIG);
}
