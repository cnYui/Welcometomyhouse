/**
 * 统一配置管理模块
 * 从环境变量加载配置，提供默认值
 */

require('dotenv').config();

const config = {
    // 服务器配置
    server: {
        host: process.env.HOST || '0.0.0.0',
        port: parseInt(process.env.PORT) || 7860,
        nodeEnv: process.env.NODE_ENV || 'development',
        isDevelopment: process.env.NODE_ENV !== 'production',
        isProduction: process.env.NODE_ENV === 'production'
    },

    // 数据库配置
    database: {
        path: process.env.DATABASE_PATH || './src/backend/database/myhouse.db'
    },

    // 文件上传配置
    upload: {
        path: process.env.UPLOAD_PATH || './src/backend/uploads',
        maxFileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024, // 10MB
        allowedImageTypes: ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'],
        allowedAudioTypes: ['audio/mpeg', 'audio/wav', 'audio/webm']
    },

    // AI 服务配置
    ai: {
        // StepFun API
        stepfun: {
            apiKey: process.env.STEPFUN_API_KEY,
            baseURL: process.env.STEPFUN_BASE_URL || 'https://api.stepfun.com/v1',
            models: {
                vision: 'step-3-medium',
                tts: 'step-tts-2',
                imageEdit: 'step-1x-medium'
            }
        },

        // 豆包 API
        doubao: {
            apiKey: process.env.DOUBAO_API_KEY,
            baseURL: process.env.DOUBAO_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3',
            models: {
                seedream: 'doubao-seedream-4.5'
            }
        },

        // DeepSeek API
        deepseek: {
            apiKey: process.env.DEEPSEEK_API_KEY,
            baseURL: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/v1',
            model: 'deepseek-reasoner'
        },

        // ModelScope
        modelscope: {
            token: process.env.MODELSCOPE_TOKEN,
            baseURL: 'https://api-inference.modelscope.cn/api/v1'
        }
    },

    // 地图服务配置
    map: {
        amap: {
            apiKey: process.env.AMAP_API_KEY,
            securityJsCode: process.env.AMAP_SECURITY_JS_CODE,
            webServiceKey: process.env.AMAP_WEB_SERVICE_KEY
        }
    },

    // OAuth 配置
    oauth: {
        secondme: {
            clientId: process.env.SECONDME_CLIENT_ID,
            clientSecret: process.env.SECONDME_CLIENT_SECRET,
            apiBase: process.env.SECONDME_API_BASE || 'https://api.mindverse.com/gate/lab',
            oauthURL: process.env.SECONDME_OAUTH_URL || 'https://go.second.me/oauth/'
        }
    },

    // CORS 配置
    cors: {
        origin: process.env.CORS_ORIGIN || '*',
        credentials: true
    },

    // 日志配置
    logging: {
        level: process.env.LOG_LEVEL || 'info',
        enableConsole: process.env.ENABLE_CONSOLE_LOG !== 'false'
    }
};

/**
 * 验证必需的配置项
 */
function validateConfig() {
    const required = [
        { key: 'ai.stepfun.apiKey', name: 'STEPFUN_API_KEY' },
        { key: 'map.amap.apiKey', name: 'AMAP_API_KEY' }
    ];

    const missing = [];

    required.forEach(({ key, name }) => {
        const value = key.split('.').reduce((obj, k) => obj?.[k], config);
        if (!value) {
            missing.push(name);
        }
    });

    if (missing.length > 0) {
        console.warn('⚠️  缺少以下必需的环境变量:');
        missing.forEach(name => console.warn(`   - ${name}`));
        console.warn('   请在 .env 文件中配置这些变量');
    }

    return missing.length === 0;
}

/**
 * 获取配置值（支持嵌套路径）
 * @example get('ai.stepfun.apiKey')
 */
function get(path, defaultValue = undefined) {
    return path.split('.').reduce((obj, key) => obj?.[key], config) ?? defaultValue;
}

/**
 * 检查是否为开发环境
 */
function isDevelopment() {
    return config.server.isDevelopment;
}

/**
 * 检查是否为生产环境
 */
function isProduction() {
    return config.server.isProduction;
}

module.exports = {
    config,
    validateConfig,
    get,
    isDevelopment,
    isProduction
};
