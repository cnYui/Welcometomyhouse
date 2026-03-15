// API 基础URL - 前后端分离架构，指向后端7860端口
// 自动检测环境：本地开发使用 localhost，部署环境使用当前域名
const API_BASE_URL = (() => {
    // 如果是本地开发环境
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
        return 'http://localhost:7860/api';
    }
    // 部署环境：使用当前域名和端口，但 API 在同一服务器的 7860 端口
    // 或者使用相对路径（如果前后端在同一端口）
    const protocol = window.location.protocol;
    const hostname = window.location.hostname;
    // 尝试使用当前端口（如果前后端在同一端口）
    return `${protocol}//${hostname}:7860/api`;
})();

// 全局用户ID - 从localStorage获取登录用户，支持真实多用户
let USER_ID = parseInt(localStorage.getItem('current_user_id')) || null;

// 检查登录状态
function checkAuth() {
    if (!USER_ID) {
        // 未登录，跳转到登录页
        if (!window.location.pathname.includes('login.html')) {
            window.location.href = '/login.html';
        }
        return false;
    }
    return true;
}

// 获取当前用户信息
function getCurrentUser() {
    const userStr = localStorage.getItem('current_user');
    return userStr ? JSON.parse(userStr) : null;
}

// 退出登录
function logout() {
    localStorage.removeItem('current_user_id');
    localStorage.removeItem('current_user');
    localStorage.removeItem('auth_token');
    window.location.href = '/login.html';
}

// 在控制台显示当前用户（方便调试）
if (USER_ID) {
    const currentUser = getCurrentUser();
    console.log('🔐 当前登录用户:', currentUser);
    console.log('🆔 用户ID:', USER_ID);
}

// 通用工具函数

/**
 * 显示加载动画
 */
function showLoading(text = '加载中...') {
    let overlay = document.querySelector('.loading-overlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.className = 'loading-overlay';
        overlay.innerHTML = `
            <div>
                <div class="spinner"></div>
                <div class="loading-text">${text}</div>
            </div>
        `;
        document.body.appendChild(overlay);
    } else {
        // 如果overlay已存在，更新文字内容
        const loadingText = overlay.querySelector('.loading-text');
        if (loadingText) {
            loadingText.textContent = text;
        }
    }
    overlay.classList.add('active');
}

/**
 * 隐藏加载动画
 */
function hideLoading() {
    const overlay = document.querySelector('.loading-overlay');
    if (overlay) {
        overlay.classList.remove('active');
    }
}

/**
 * 显示提示信息
 */
function showToast(message, type = 'success') {
    let toast = document.querySelector('.toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.className = 'toast';
        document.body.appendChild(toast);
    }
    
    toast.textContent = message;
    toast.className = `toast ${type} show`;
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

/**
 * 页面导航（支持相对路径和绝对路径）
 */
function navigateTo(path) {
    // 如果是绝对路径（以 / 开头），转换为相对路径
    if (path.startsWith('/')) {
        // 获取当前页面的目录路径
        const currentDir = window.location.pathname.substring(0, window.location.pathname.lastIndexOf('/'));
        // 转换为相对路径
        const relativePath = path.substring(1); // 移除开头的 /
        
        // 根据路径映射到对应的 HTML 文件
        const pathMap = {
            '': 'index.html',
            'journey': 'journey.html',
            'myhouse': 'myhouse.html',
            'memory': 'memory.html',
            'world': 'world.html'
        };
        
        const targetFile = pathMap[relativePath] || relativePath;
        window.location.href = targetFile;
    } else {
        // 相对路径直接使用
        window.location.href = path;
    }
}

/**
 * API 请求封装 - 自动携带 token
 */
async function apiRequest(endpoint, options = {}) {
    try {
        const url = `${API_BASE_URL}${endpoint}`;
        
        // 获取 token
        const token = localStorage.getItem('auth_token');
        
        // 构建请求头
        const headers = {
            'Content-Type': 'application/json',
            ...options.headers
        };
        
        // 如果有 token，添加到请求头
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }
        
        const response = await fetch(url, {
            headers,
            ...options
        });

        const data = await response.json();

        // 如果返回401未授权，跳转到登录页
        if (response.status === 401) {
            console.warn('Token无效或已过期，请重新登录');
            logout();
            return;
        }

        if (!data.success) {
            throw new Error(data.error || '请求失败');
        }

        return data;
    } catch (error) {
        console.error('API请求失败:', error);
        throw error;
    }
}

/**
 * 格式化日期
 */
function formatDate(dateString) {
    const date = new Date(dateString);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}.${month}.${day}`;
}

/**
 * 格式化日期时间
 */
function formatDateTime(dateString) {
    const date = new Date(dateString);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}.${month}.${day} ${hours}:${minutes}`;
}

/**
 * 文件上传
 */
async function uploadFile(file, endpoint) {
    const formData = new FormData();
    formData.append('image', file);

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'POST',
        body: formData
    });

    const data = await response.json();
    
    if (!data.success) {
        throw new Error(data.error || '上传失败');
    }

    return data;
}

/**
 * 高德地图初始化
 */
function initAMap(containerId, options = {}) {
    return new Promise((resolve, reject) => {
        if (!window.AMap) {
            // 配置安全密钥（必须在加载JS API之前设置）
            window._AMapSecurityConfig = {
                securityJsCode: API_CONFIG.AMAP_SECURITY_CODE,
            };
            
            const script = document.createElement('script');
            script.type = 'text/javascript';
            script.src = `https://webapi.amap.com/maps?v=2.0&key=${API_CONFIG.AMAP_KEY}`;
            script.onload = () => {
                const map = new AMap.Map(containerId, {
                    zoom: 12,
                    center: [116.397428, 39.90923],
                    ...options
                });
                resolve(map);
            };
            script.onerror = reject;
            document.head.appendChild(script);
        } else {
            const map = new AMap.Map(containerId, {
                zoom: 12,
                center: [116.397428, 39.90923],
                ...options
            });
            resolve(map);
        }
    });
}

/**
 * 播放音频
 */
function playAudio(audioUrl) {
    const audio = new Audio(audioUrl);
    audio.play().catch(error => {
        console.error('音频播放失败:', error);
        showToast('音频播放失败', 'error');
    });
}

/**
 * 防抖函数
 */
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

/**
 * 节流函数
 */
function throttle(func, limit) {
    let inThrottle;
    return function(...args) {
        if (!inThrottle) {
            func.apply(this, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
}


// 显示用户信息
function showUserInfo() {
    const user = getCurrentUser();
    if (!user) return;
    
    // 检查是否已存在用户信息显示
    if (document.querySelector('.user-info')) return;
    
    // 创建用户信息面板
    const userInfoDiv = document.createElement('div');
    userInfoDiv.className = 'user-info';
    userInfoDiv.innerHTML = `
        <span class="user-avatar">${user.avatar || '👤'}</span>
        <span class="user-name">${user.nickname || user.username}</span>
        <button class="logout-btn" onclick="logout()">
            <i class="ri-logout-box-line"></i> 退出
        </button>
    `;
    document.body.appendChild(userInfoDiv);
    
    // 创建右上角触发区域
    const triggerArea = document.createElement('div');
    triggerArea.className = 'user-info-trigger';
    document.body.appendChild(triggerArea);
    
    // 创建指示器（小标签）
    const indicator = document.createElement('div');
    indicator.className = 'user-info-indicator';
    indicator.textContent = user.nickname || user.username;
    document.body.appendChild(indicator);
    
    // 鼠标移到触发区域时显示用户信息
    triggerArea.addEventListener('mouseenter', () => {
        userInfoDiv.classList.add('show');
    });
    
    // 鼠标移出用户信息面板时隐藏
    userInfoDiv.addEventListener('mouseleave', () => {
        userInfoDiv.classList.remove('show');
    });
    
    // 点击指示器也可以显示
    indicator.addEventListener('click', () => {
        userInfoDiv.classList.add('show');
        setTimeout(() => {
            userInfoDiv.classList.remove('show');
        }, 3000); // 3秒后自动隐藏
    });
    
    // 鼠标移到指示器上时显示用户信息
    indicator.addEventListener('mouseenter', () => {
        userInfoDiv.classList.add('show');
    });
}

// 页面加载时检查登录并显示用户信息
document.addEventListener('DOMContentLoaded', function() {
    if (checkAuth()) {
        showUserInfo();
    }
});
