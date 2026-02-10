// My Memory页面JavaScript

let allMovies = [];
let currentFilter = 'all';
let selectedMovie = null;

// 页面加载
document.addEventListener('DOMContentLoaded', async () => {
    try {
        await loadMovies();
    } catch (error) {
        console.error('页面初始化失败:', error);
        showToast('页面加载失败', 'error');
    }
});

/**
 * 加载所有大片
 */
async function loadMovies() {
    try {
        const response = await apiRequest(`/movies/user/${USER_ID}`);
        allMovies = response.data;

        // 更新统计信息
        updateStats();

        // 显示画廊
        displayGallery(allMovies);
    } catch (error) {
        console.error('加载大片失败:', error);
        const gallery = document.getElementById('galleryGrid');
        gallery.innerHTML = `
            <div class="empty-gallery">
                <div class="empty-icon"><i class="ri-emotion-sad-line"></i></div>
                <p class="empty-text">加载失败</p>
            </div>
        `;
    }
}

/**
 * 更新统计信息
 */
function updateStats() {
    document.getElementById('totalMovies').textContent = allMovies.length;
    
    // 统计不同地点数量
    const locations = new Set(allMovies.map(m => m.location_name));
    document.getElementById('totalLocations').textContent = locations.size;

    // 添加数字动画
    animateNumber('totalMovies', 0, allMovies.length, 1000);
    animateNumber('totalLocations', 0, locations.size, 1000);
}

/**
 * 数字滚动动画
 */
function animateNumber(elementId, start, end, duration) {
    const element = document.getElementById(elementId);
    const range = end - start;
    const increment = range / (duration / 16);
    let current = start;

    const timer = setInterval(() => {
        current += increment;
        if ((increment > 0 && current >= end) || (increment < 0 && current <= end)) {
            current = end;
            clearInterval(timer);
        }
        element.textContent = Math.floor(current);
    }, 16);
}

/**
 * 显示画廊
 */
function displayGallery(movies) {
    const gallery = document.getElementById('galleryGrid');

    if (movies.length === 0) {
        gallery.innerHTML = `
            <div class="empty-gallery">
                <div class="empty-icon"><i class="ri-film-line"></i></div>
                <p class="empty-text">暂无大片记录</p>
                <p style="font-size: 16px; color: #999; margin-top: 15px;">
                    去<a href="/myhouse" style="color: #2E5BFF;">一键My House</a>生成你的第一个大片
                </p>
            </div>
        `;
        return;
    }

    gallery.innerHTML = movies.map(movie => `
        <div class="memory-card" onclick="showMovieDetail(${movie.id})" style="position: relative;">
            <img src="${movie.generated_image}" class="memory-image" alt="${movie.movie_name}">
            <div class="play-icon">
                <i class="ri-play-fill"></i>
            </div>
            <button class="memory-favorite-btn ${movie.is_favorite ? 'active' : ''}" 
                    onclick="event.stopPropagation(); toggleFavorite(${movie.id})"
                    title="${movie.is_favorite ? '取消收藏' : '收藏'}">
                <i class="ri-heart-${movie.is_favorite ? 'fill' : 'line'}"></i>
            </button>
            <button class="memory-delete-btn" onclick="event.stopPropagation(); deleteMovie(${movie.id})">
                <i class="ri-delete-bin-line"></i>
            </button>
            <div class="memory-info">
                <div class="memory-title">${movie.journey_title || '未命名'}</div>
                <div class="memory-meta">
                    <i class="ri-map-pin-line"></i> ${movie.location_name}
                </div>
                <div class="memory-meta">
                    <i class="ri-calendar-line"></i> ${formatDate(movie.visit_time)}
                </div>
                <div class="memory-movie">
                    <i class="ri-movie-line"></i> ${movie.movie_name}
                </div>
            </div>
        </div>
    `).join('');
}

/**
 * 切换收藏状态
 */
async function toggleFavorite(movieId) {
    try {
        const response = await apiRequest(`/movies/${movieId}/favorite`, {
            method: 'POST'
        });

        if (response.success) {
            // 更新本地数据
            const movie = allMovies.find(m => m.id === movieId);
            if (movie) {
                movie.is_favorite = response.is_favorite;
            }

            // 重新渲染当前筛选
            filterMovies(currentFilter);
            
            showToast(response.message, 'success');
        }
    } catch (error) {
        console.error('切换收藏失败:', error);
        showToast('操作失败: ' + error.message, 'error');
    }
}

/**
 * 删除大片
 */
async function deleteMovie(movieId) {
    if (!confirm('确定要删除这个大片吗？')) {
        return;
    }
    
    try {
        showLoading('正在删除...');
        
        await apiRequest(`/movies/${movieId}`, {
            method: 'DELETE'
        });
        
        hideLoading();
        showToast('删除成功', 'success');
        
        // 刷新画廊
        await loadMovies();
    } catch (error) {
        hideLoading();
        console.error('删除失败:', error);
        showToast('删除失败: ' + error.message, 'error');
    }
}

/**
 * 筛选大片
 */
function filterMovies(filter) {
    currentFilter = filter;

    // 更新按钮状态
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // 通过filter类型找到对应的按钮并激活
    const buttons = document.querySelectorAll('.filter-btn');
    if (filter === 'all') buttons[0]?.classList.add('active');
    else if (filter === 'recent') buttons[1]?.classList.add('active');
    else if (filter === 'favorites') buttons[2]?.classList.add('active');

    let filteredMovies = allMovies;

    switch (filter) {
        case 'recent':
            // 最近30天
            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
            filteredMovies = allMovies.filter(m => new Date(m.created_at) > thirtyDaysAgo);
            break;
        case 'favorites':
            // 收藏功能
            filteredMovies = allMovies.filter(m => m.is_favorite);
            break;
        default:
            filteredMovies = allMovies;
    }

    displayGallery(filteredMovies);
}

/**
 * 显示大片详情
 */
async function showMovieDetail(movieId) {
    try {
        const response = await apiRequest(`/movies/${movieId}`);
        selectedMovie = response.data;

        const modal = document.getElementById('detailModal');
        const modalTitle = document.getElementById('modalTitle');
        const modalContent = document.getElementById('modalContent');

        modalTitle.textContent = selectedMovie.journey_title;

        modalContent.innerHTML = `
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 30px;">
                <div>
                    <img src="${selectedMovie.generated_image}" style="width: 100%; border: 6px solid #000;" alt="大片">
                </div>
                <div>
                    <div style="margin-bottom: 20px;">
                        <div style="font-size: 20px; font-weight: bold; margin-bottom: 10px;">基本信息</div>
                        <div style="line-height: 2;">
                            <p><strong>影视作品:</strong> ${selectedMovie.movie_name}</p>
                            <p><strong>地点:</strong> ${selectedMovie.location_name}</p>
                            <p><strong>时间:</strong> ${formatDateTime(selectedMovie.visit_time)}</p>
                            <p><strong>心情:</strong> ${selectedMovie.mood} - ${selectedMovie.mood_detail}</p>
                        </div>
                    </div>
                    
                    <div style="margin-bottom: 20px;">
                        <div style="font-size: 20px; font-weight: bold; margin-bottom: 10px;">原始记录</div>
                        <p style="line-height: 1.8;">${selectedMovie.description || '无'}</p>
                    </div>

                    <div>
                        <div style="font-size: 20px; font-weight: bold; margin-bottom: 10px;">生成字幕</div>
                        <p style="font-size: 18px; font-weight: bold; color: #2E5BFF; line-height: 1.6;">
                            ${selectedMovie.subtitle}
                        </p>
                    </div>
                </div>
            </div>
        `;

        modal.classList.add('active');
    } catch (error) {
        console.error('加载详情失败:', error);
        showToast('加载详情失败', 'error');
    }
}

/**
 * 播放详情音频
 */
function playDetailAudio() {
    if (!selectedMovie || !selectedMovie.audio_url) {
        showToast('没有可播放的音频', 'error');
        return;
    }

    playAudio(selectedMovie.audio_url);
    showToast('正在播放语音', 'success');
}

/**
 * 关闭详情弹窗
 */
function closeDetailModal() {
    document.getElementById('detailModal').classList.remove('active');
    selectedMovie = null;
}

/**
 * 添加modal样式
 */
const style = document.createElement('style');
style.textContent = `
    .modal {
        display: none;
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.8);
        z-index: 1000;
        align-items: center;
        justify-content: center;
    }

    .modal.active {
        display: flex;
    }

    .modal-content {
        background: #fff;
        border: 10px solid #000;
        padding: 40px;
        max-height: 90vh;
        overflow-y: auto;
        box-shadow: 20px 20px 0px #000;
    }

    .modal-title {
        font-family: 'AlibabaPuHuiTi', 'PingFang SC', 'Microsoft YaHei', sans-serif;
        font-size: 36px;
        font-weight: 400;
        margin-bottom: 30px;
        background: #2E5BFF;
        color: #fff;
        padding: 15px;
        border: 6px solid #000;
    }

    .form-actions {
        display: flex;
        gap: 20px;
        justify-content: center;
        margin-top: 30px;
    }

    .btn {
        padding: 15px 40px;
        font-size: 20px;
        font-weight: bold;
        border: 6px solid #000;
        cursor: pointer;
        box-shadow: 6px 6px 0px #000;
        transition: transform 0.1s;
        display: inline-flex;
        align-items: center;
        gap: 10px;
    }

    .btn:active {
        transform: translate(3px, 3px);
        box-shadow: 3px 3px 0px #000;
    }

    .btn-primary {
        background: #00E676;
        color: #000;
    }

    .btn-secondary {
        background: #ddd;
        color: #000;
    }
`;
document.head.appendChild(style);
