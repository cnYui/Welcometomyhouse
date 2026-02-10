// API 基础URL
const API_BASE_URL = window.location.origin + '/api';

// 全局用户ID (默认用户)
const USER_ID = 1;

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
 * 页面导航
 */
function navigateTo(path) {
    window.location.href = path;
}

/**
 * API 请求封装
 */
async function apiRequest(endpoint, options = {}) {
    try {
        const url = `${API_BASE_URL}${endpoint}`;
        const response = await fetch(url, {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });

        const data = await response.json();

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
                securityJsCode: 'a096728c5e8eadaf7b4c2d88b2ea9f26',
            };
            
            const script = document.createElement('script');
            script.type = 'text/javascript';
            script.src = `https://webapi.amap.com/maps?v=2.0&key=eff8ab024dd806b392d1216eb0f7abdb`;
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
