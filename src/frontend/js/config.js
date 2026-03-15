/**
 * 前端配置文件
 * 只包含公开的配置信息，不包含敏感的 API keys
 * 敏感信息应该通过后端 API 调用
 */

const FrontendConfig = {
    // 后端 API 地址
    api: {
        baseURL: (() => {
            const hostname = window.location.hostname;
            const protocol = window.location.protocol;
            // 本地开发环境
            if (hostname === 'localhost' || hostname === '127.0.0.1') {
                return 'http://localhost:7860/api';
            }
            // 部署环境：使用当前域名的 7860 端口
            return `${protocol}//${hostname}:7860/api`;
        })()
    },

    // 高德地图配置（前端使用的 JavaScript API Key 是公开的）
    map: {
        amapKey: 'eff8ab024dd806b392d1216eb0f7abdb',
        amapSecurityCode: 'a096728c5e8eadaf7b4c2d88b2ea9f26',
        defaultCenter: [116.397428, 39.90923], // 北京
        defaultZoom: 12
    },

    // OAuth 配置（客户端 ID 是公开的）
    oauth: {
        secondme: {
            clientId: '1fd10355-ad04-43b1-a479-5a868b505130',
            oauthURL: 'https://go.second.me/oauth/',
            redirectURI: `${window.location.origin}/auth-callback.html`
        }
    },

    // 上传配置
    upload: {
        maxImageSize: 10 * 1024 * 1024, // 10MB
        maxAudioSize: 5 * 1024 * 1024,  // 5MB
        allowedImageTypes: ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'],
        allowedAudioTypes: ['audio/mpeg', 'audio/wav', 'audio/webm']
    },

    // UI 配置
    ui: {
        loadingDelay: 300, // loading 显示延迟（毫秒）
        toastDuration: 3000, // 提示消息显示时长（毫秒）
        pageSize: 20 // 分页大小
    },

    // 功能开关
    features: {
        enableVoiceInput: true,
        enableAgentTravel: true,
        enableSocialFeatures: true,
        enableMovieGeneration: true
    }
};

// 兼容旧代码
window.API_CONFIG = {
    BACKEND_API_BASE: FrontendConfig.api.baseURL,
    AMAP_KEY: FrontendConfig.map.amapKey,
    AMAP_SECURITY_CODE: FrontendConfig.map.amapSecurityCode,
    SECONDME_CLIENT_ID: FrontendConfig.oauth.secondme.clientId,
    SECONDME_OAUTH_URL: FrontendConfig.oauth.secondme.oauthURL
};

// 导出配置
window.FrontendConfig = FrontendConfig;
