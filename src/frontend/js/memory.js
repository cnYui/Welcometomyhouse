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
        // 使用 /movies/user 路由，用户ID从token中获取
        const response = await apiRequest(`/movies/user`);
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

    gallery.innerHTML = movies.map(movie => {
        // 构建完整的图片URL
        const imageUrl = movie.generated_image.startsWith('http') 
            ? movie.generated_image 
            : `${API_BASE_URL.replace('/api', '')}${movie.generated_image}`;
        
        return `
            <div class="memory-card" onclick="showMovieDetail(${movie.id})" style="position: relative;">
                <img src="${imageUrl}" class="memory-image" alt="${movie.movie_name}">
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
        `;
    }).join('');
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

        // 构建完整的图片URL
        const imageUrl = selectedMovie.generated_image.startsWith('http') 
            ? selectedMovie.generated_image 
            : `${API_BASE_URL.replace('/api', '')}${selectedMovie.generated_image}`;

        modalContent.innerHTML = `
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 30px;">
                <div>
                    <img src="${imageUrl}" style="width: 100%; border: 6px solid #000;" alt="大片">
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
            <div class="form-actions" style="margin-top: 30px;">
                <button class="btn btn-primary" onclick="playDetailAudio()">
                    <i class="ri-volume-up-line"></i> 播放语音
                </button>
                <button class="btn btn-success" onclick="publishToWorld()">
                    <i class="ri-global-line"></i> 发布到世界
                </button>
                <button class="btn btn-secondary" onclick="closeDetailModal()">
                    <i class="ri-close-line"></i> 关闭
                </button>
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

    // 构建完整的音频URL
    const audioUrl = selectedMovie.audio_url.startsWith('http') 
        ? selectedMovie.audio_url 
        : `${API_BASE_URL.replace('/api', '')}${selectedMovie.audio_url}`;

    const audio = new Audio(audioUrl);
    audio.play().catch(error => {
        console.error('播放音频失败:', error);
        showToast('播放失败', 'error');
    });
    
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
 * 发布到世界
 */
async function publishToWorld() {
    if (!selectedMovie) {
        showToast('请先选择一个大片', 'error');
        return;
    }
    
    if (!confirm('确定要将这个大片发布到世界地图吗？发布后所有用户都可以看到。')) {
        return;
    }
    
    try {
        showLoading('正在发布...');
        
        const response = await apiRequest(`/movies/${selectedMovie.id}/publish`, {
            method: 'POST'
        });
        
        hideLoading();
        
        if (response.success) {
            showToast('发布成功！正在打开城市聊天室...', 'success');
            
            // 更新本地数据
            selectedMovie.is_public = 1;
            const movie = allMovies.find(m => m.id === selectedMovie.id);
            if (movie) {
                movie.is_public = 1;
            }
            
            // 获取当前用户和城市信息
            const currentUser = getCurrentUser();
            if (currentUser && selectedMovie.journey_id) {
                try {
                    // 从 journey API 获取完整的 journey 信息（包含 city 字段）
                    const journeyResponse = await apiRequest(`/journeys/${selectedMovie.journey_id}`);
                    let city = journeyResponse.data.city;
                    
                    // 如果 journey 没有 city 字段，尝试从 location_name 推断
                    if (!city && selectedMovie.location_name) {
                        console.log('⚠️ journey 没有 city 字段，尝试推断城市...');
                        
                        // 调用后端的城市推断 API
                        try {
                            const inferResponse = await apiRequest('/journeys/infer-city', {
                                method: 'POST',
                                body: JSON.stringify({
                                    journeyId: selectedMovie.journey_id,
                                    locationName: selectedMovie.location_name
                                })
                            });
                            
                            if (inferResponse.success && inferResponse.data.city) {
                                city = inferResponse.data.city;
                                console.log(`✅ 推断城市成功: ${city}`);
                            }
                        } catch (inferError) {
                            console.error('❌ 推断城市失败:', inferError);
                        }
                    }
                    
                    if (city) {
                        // 存储待打开的聊天室信息
                        localStorage.setItem('pendingCityChatroom', JSON.stringify({
                            city: city,
                            userId: currentUser.id,
                            timestamp: Date.now()
                        }));
                        
                        console.log(`✅ 已设置待打开聊天室: 城市=${city}, 用户=${currentUser.id}`);
                    } else {
                        console.warn('⚠️ 无法获取城市信息，跳过聊天室');
                        showToast('发布成功！但无法确定城市位置', 'warning');
                    }
                } catch (error) {
                    console.error('❌ 获取城市信息失败:', error);
                }
            }
            
            // 2秒后跳转到Agent Travel页面
            setTimeout(() => {
                window.location.href = '/agent-travel.html';
            }, 2000);
        }
    } catch (error) {
        hideLoading();
        console.error('发布失败:', error);
        showToast('发布失败: ' + error.message, 'error');
    }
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

    .btn-success {
        background: #2E5BFF;
        color: #fff;
    }

    .btn-secondary {
        background: #ddd;
        color: #000;
    }
`;
document.head.appendChild(style);
