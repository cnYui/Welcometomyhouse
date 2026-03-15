/**
 * 统一的 API 客户端
 * 提供统一的请求处理、错误处理、loading 状态管理
 */

class ApiClient {
    constructor(baseURL) {
        this.baseURL = baseURL;
        this.defaultHeaders = {
            'Content-Type': 'application/json'
        };
    }

    /**
     * 获取认证 token
     */
    getAuthToken() {
        return localStorage.getItem('auth_token');
    }

    /**
     * 获取当前用户 ID
     */
    getCurrentUserId() {
        return parseInt(localStorage.getItem('current_user_id')) || null;
    }

    /**
     * 构建完整的 URL
     */
    buildURL(endpoint) {
        // 移除开头的斜杠（如果有）
        const cleanEndpoint = endpoint.startsWith('/') ? endpoint.slice(1) : endpoint;
        return `${this.baseURL}/${cleanEndpoint}`;
    }

    /**
     * 构建请求头
     */
    buildHeaders(customHeaders = {}) {
        const headers = { ...this.defaultHeaders };
        
        // 添加认证 token
        const token = this.getAuthToken();
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }
        
        // 合并自定义头
        return { ...headers, ...customHeaders };
    }

    /**
     * 处理响应
     */
    async handleResponse(response) {
        // 检查 HTTP 状态码
        if (!response.ok) {
            const error = await response.json().catch(() => ({
                message: `HTTP Error: ${response.status} ${response.statusText}`
            }));
            throw new Error(error.message || error.error || '请求失败');
        }

        // 解析 JSON
        const data = await response.json();
        
        // 检查业务状态码
        if (data.success === false) {
            throw new Error(data.message || data.error || '操作失败');
        }

        return data;
    }

    /**
     * 处理错误
     */
    handleError(error, showAlert = true) {
        console.error('API Error:', error);
        
        // 401 未授权，跳转到登录页
        if (error.message.includes('401') || error.message.includes('Unauthorized')) {
            localStorage.removeItem('current_user_id');
            localStorage.removeItem('current_user');
            localStorage.removeItem('auth_token');
            if (!window.location.pathname.includes('login.html')) {
                window.location.href = '/login.html';
            }
            return;
        }

        // 显示错误提示
        if (showAlert && typeof window.showError === 'function') {
            window.showError(error.message);
        } else if (showAlert) {
            alert(error.message);
        }

        throw error;
    }

    /**
     * 通用请求方法
     */
    async request(endpoint, options = {}) {
        const {
            method = 'GET',
            headers = {},
            body = null,
            showLoading = false,
            showError = true,
            ...otherOptions
        } = options;

        try {
            // 显示 loading
            if (showLoading && typeof window.showLoading === 'function') {
                window.showLoading();
            }

            // 构建请求配置
            const config = {
                method,
                headers: this.buildHeaders(headers),
                ...otherOptions
            };

            // 添加请求体
            if (body) {
                if (body instanceof FormData) {
                    // FormData 不需要设置 Content-Type
                    delete config.headers['Content-Type'];
                    config.body = body;
                } else if (typeof body === 'object') {
                    config.body = JSON.stringify(body);
                } else {
                    config.body = body;
                }
            }

            // 发送请求
            const response = await fetch(this.buildURL(endpoint), config);
            const data = await this.handleResponse(response);

            return data;

        } catch (error) {
            this.handleError(error, showError);
        } finally {
            // 隐藏 loading
            if (showLoading && typeof window.hideLoading === 'function') {
                window.hideLoading();
            }
        }
    }

    /**
     * GET 请求
     */
    async get(endpoint, options = {}) {
        return this.request(endpoint, { ...options, method: 'GET' });
    }

    /**
     * POST 请求
     */
    async post(endpoint, body, options = {}) {
        return this.request(endpoint, { ...options, method: 'POST', body });
    }

    /**
     * PUT 请求
     */
    async put(endpoint, body, options = {}) {
        return this.request(endpoint, { ...options, method: 'PUT', body });
    }

    /**
     * DELETE 请求
     */
    async delete(endpoint, options = {}) {
        return this.request(endpoint, { ...options, method: 'DELETE' });
    }

    /**
     * 上传文件
     */
    async upload(endpoint, formData, options = {}) {
        return this.request(endpoint, {
            ...options,
            method: 'POST',
            body: formData
        });
    }
}

// ==================== API 模块封装 ====================

/**
 * 用户相关 API
 */
class UserAPI {
    constructor(client) {
        this.client = client;
    }

    async getCurrentUser() {
        return this.client.get('/user');
    }

    async resetUser(userId) {
        return this.client.post('/user/reset', { user_id: userId });
    }
}

/**
 * 行程相关 API
 */
class JourneyAPI {
    constructor(client) {
        this.client = client;
    }

    async getAll(userId, isPublic = null) {
        const params = new URLSearchParams({ user_id: userId });
        if (isPublic !== null) params.append('is_public', isPublic);
        return this.client.get(`/journeys?${params}`);
    }

    async getByDate(date, userId) {
        return this.client.get(`/journeys/by-date/${date}?user_id=${userId}`);
    }

    async getStats(userId) {
        return this.client.get(`/journeys/stats/${userId}`);
    }

    async create(formData) {
        return this.client.upload('/journeys', formData, { showLoading: true });
    }

    async delete(journeyId) {
        return this.client.delete(`/journeys/${journeyId}`);
    }

    async voiceToText(audioFile) {
        const formData = new FormData();
        formData.append('audio', audioFile);
        return this.client.upload('/journeys/voice-to-text', formData);
    }
}

/**
 * 电影相关 API
 */
class MovieAPI {
    constructor(client) {
        this.client = client;
    }

    async generate(journeyId, movieName, userId) {
        return this.client.post('/movies/generate', {
            journey_id: journeyId,
            movie_name: movieName,
            user_id: userId
        }, { showLoading: true });
    }

    async getUserMovies(userId) {
        return this.client.get(`/movies/user/${userId}`);
    }

    async getById(movieId) {
        return this.client.get(`/movies/${movieId}`);
    }

    async toggleFavorite(movieId) {
        return this.client.post(`/movies/${movieId}/favorite`);
    }

    async delete(movieId) {
        return this.client.delete(`/movies/${movieId}`);
    }
}

/**
 * 社交相关 API
 */
class WorldAPI {
    constructor(client) {
        this.client = client;
    }

    async getFriends(userId) {
        return this.client.get(`/world/friends/${userId}`);
    }

    async getFriendJourneys(friendId) {
        return this.client.get(`/world/friend-journeys/${friendId}`);
    }

    async addComment(journeyId, userId, content) {
        return this.client.post('/world/comments', {
            journey_id: journeyId,
            user_id: userId,
            content
        });
    }

    async getMerchantPromotions() {
        return this.client.get('/world/merchant-promotions');
    }
}

/**
 * 分身旅行相关 API
 */
class AgentTravelAPI {
    constructor(client) {
        this.client = client;
    }

    async getStatus(userId) {
        return this.client.get(`/agent-travel/status/${userId}`);
    }

    async start(userId, locationName) {
        return this.client.post('/agent-travel/start', {
            user_id: userId,
            location_name: locationName
        });
    }

    async getDiaries(userId) {
        return this.client.get(`/agent-travel/diaries/${userId}`);
    }
}

// ==================== 导出 ====================

// 创建全局 API 实例
// 自动检测环境并使用正确的 API 地址
const API_BASE_URL = (() => {
    // 优先使用全局配置
    if (window.API_CONFIG?.BACKEND_API_BASE) {
        return window.API_CONFIG.BACKEND_API_BASE;
    }
    // 自动检测
    const hostname = window.location.hostname;
    const protocol = window.location.protocol;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
        return 'http://localhost:7860/api';
    }
    return `${protocol}//${hostname}:7860/api`;
})();
const apiClient = new ApiClient(API_BASE_URL);

// 创建各模块实例
const api = {
    user: new UserAPI(apiClient),
    journey: new JourneyAPI(apiClient),
    movie: new MovieAPI(apiClient),
    world: new WorldAPI(apiClient),
    agentTravel: new AgentTravelAPI(apiClient),
    
    // 暴露原始客户端，用于自定义请求
    client: apiClient
};

// 兼容旧代码：保留 API_BASE_URL
window.API_BASE_URL = API_BASE_URL;
window.api = api;
