// 看见你的世界页面JavaScript

let map = null;
let currentMode = 'all';
let allPublicJourneys = [];
let commonLocations = [];
let selectedJourney = null;

// 页面加载
document.addEventListener('DOMContentLoaded', async () => {
    try {
        await initMap();
        await loadPublicJourneys();
    } catch (error) {
        console.error('页面初始化失败:', error);
        showToast('页面加载失败', 'error');
    }
});

/**
 * 初始化地图
 */
async function initMap() {
    return new Promise((resolve) => {
        AMap.plugin(['AMap.PlaceSearch'], () => {
            map = new AMap.Map('world-map', {
                zoom: 5,
                center: [108.948, 34.263], // 中国中心
                viewMode: '2D'
            });

            console.log('✅ 世界地图初始化成功');
            resolve();
        });
    });
}

/**
 * 设置筛选模式
 */
async function setFilterMode(mode) {
    currentMode = mode;

    // 更新按钮状态
    document.querySelectorAll('.filter-option').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // 通过mode找到对应的按钮并激活
    const buttons = document.querySelectorAll('.filter-option');
    if (mode === 'all') buttons[0]?.classList.add('active');
    else if (mode === 'common') buttons[1]?.classList.add('active');
    else if (mode === 'promoted') buttons[2]?.classList.add('active');

    // 清空地图
    map.clearMap();

    // 加载不同数据
    switch (mode) {
        case 'all':
            await loadPublicJourneys();
            break;
        case 'common':
            await loadCommonLocations();
            break;
        case 'promoted':
            await loadPromotedLocations();
            break;
    }
}

/**
 * 加载公开行程
 */
async function loadPublicJourneys() {
    try {
        document.getElementById('rightPanelTitle').textContent = '公开行程';
        document.getElementById('rightPanelContent').innerHTML = `
            <div class="empty-state">
                <div class="empty-icon"><i class="ri-loader-4-line"></i></div>
                <p>加载中...</p>
            </div>
        `;

        const response = await apiRequest(`/world/public-journeys?user_id=${USER_ID}`);
        allPublicJourneys = response.data;

        // 在地图上显示标记
        displayJourneysOnMap(allPublicJourneys);

        // 在右侧显示列表
        displayJourneyList(allPublicJourneys);

        if (allPublicJourneys.length > 0) {
            map.setFitView();
        }
    } catch (error) {
        console.error('加载公开行程失败:', error);
        document.getElementById('rightPanelContent').innerHTML = `
            <div class="empty-state">
                <div class="empty-icon"><i class="ri-emotion-sad-line"></i></div>
                <p>加载失败</p>
            </div>
        `;
    }
}

/**
 * 在地图上显示行程标记
 */
function displayJourneysOnMap(journeys) {
    map.clearMap();

    journeys.forEach(journey => {
        const marker = new AMap.Marker({
            position: [journey.location_lng, journey.location_lat],
            title: journey.title,
            label: {
                content: getMoodEmoji(journey.mood),
                direction: 'top'
            }
        });

        marker.on('click', () => {
            showJourneyDetail(journey.id);
        });

        map.add(marker);
    });
}

/**
 * 显示行程列表
 */
function displayJourneyList(journeys) {
    const container = document.getElementById('rightPanelContent');

    if (journeys.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon"><i class="ri-map-pin-line"></i></div>
                <p>暂无公开行程</p>
            </div>
        `;
        return;
    }

    container.innerHTML = journeys.map(journey => `
        <div class="journey-item ${journey.image_url ? 'has-image' : ''}" onclick="showJourneyDetail(${journey.id})">
            ${journey.image_url ? `
                <div class="journey-image">
                    <img src="${journey.image_url}" alt="${journey.location_name}">
                </div>
            ` : ''}
            <div class="journey-content">
                <div class="journey-user">
                    <i class="ri-user-line"></i> ${journey.nickname}
                </div>
                <div class="journey-title">${journey.title}</div>
                <div class="journey-location">
                    <i class="ri-map-pin-line"></i> ${journey.location_name}
                </div>
                <div class="journey-time">
                    <i class="ri-time-line"></i> ${formatDateTime(journey.visit_time)}
                    ${journey.comment_count > 0 ? `<i class="ri-message-3-line" style="margin-left: 10px;"></i> ${journey.comment_count}` : ''}
                </div>
            </div>
        </div>
    `).join('');
}

/**
 * 加载共同地点
 */
async function loadCommonLocations() {
    try {
        document.getElementById('rightPanelTitle').textContent = '共同去过的地点';
        document.getElementById('rightPanelContent').innerHTML = `
            <div class="empty-state">
                <div class="empty-icon"><i class="ri-loader-4-line"></i></div>
                <p>加载中...</p>
            </div>
        `;

        const response = await apiRequest(`/world/common-locations/${USER_ID}`);
        commonLocations = response.data;

        // 在地图上显示共同地点
        displayCommonLocationsOnMap(commonLocations);

        // 在右侧显示列表
        displayCommonLocationsList(commonLocations);

        if (commonLocations.length > 0) {
            map.setFitView();
        }
    } catch (error) {
        console.error('加载共同地点失败:', error);
        document.getElementById('rightPanelContent').innerHTML = `
            <div class="empty-state">
                <div class="empty-icon"><i class="ri-emotion-sad-line"></i></div>
                <p>加载失败</p>
            </div>
        `;
    }
}

/**
 * 显示共同地点标记
 */
function displayCommonLocationsOnMap(locations) {
    map.clearMap();

    locations.forEach(location => {
        const marker = new AMap.Marker({
            position: [location.location_lng, location.location_lat],
            title: location.location_name,
            label: {
                content: `❤️ ${location.friend_count}`,
                direction: 'top'
            }
        });

        marker.on('click', () => {
            loadLocationJourneys(location.location_name);
        });

        map.add(marker);
    });
}

/**
 * 显示共同地点列表
 */
function displayCommonLocationsList(locations) {
    const container = document.getElementById('rightPanelContent');

    if (locations.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon"><i class="ri-heart-line"></i></div>
                <p>暂无共同地点</p>
                <p style="font-size: 14px; margin-top: 10px;">
                    快去探索更多地方吧!
                </p>
            </div>
        `;
        return;
    }

    container.innerHTML = locations.map(location => `
        <div class="common-location-item" onclick="loadLocationJourneys('${location.location_name}')">
            <div class="common-location-name">
                <i class="ri-map-pin-2-fill"></i> ${location.location_name}
            </div>
            <div class="common-location-friends">
                <i class="ri-group-line"></i> 共 ${location.friend_count} 位好友去过
                <br>
                <span style="font-size: 12px;">${location.friends}</span>
            </div>
        </div>
    `).join('');
}

/**
 * 加载推广地点
 */
async function loadPromotedLocations() {
    try {
        document.getElementById('rightPanelTitle').textContent = '推广地点';
        document.getElementById('rightPanelContent').innerHTML = `
            <div class="empty-state">
                <div class="empty-icon"><i class="ri-loader-4-line"></i></div>
                <p>加载中...</p>
            </div>
        `;

        const response = await apiRequest('/world/promoted-locations');
        const promotedLocations = response.data;

        if (promotedLocations.length === 0) {
            document.getElementById('rightPanelContent').innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon"><i class="ri-store-line"></i></div>
                    <p>暂无推广地点</p>
                </div>
            `;
            return;
        }

        // 显示推广地点
        map.clearMap();
        promotedLocations.forEach(location => {
            const marker = new AMap.Marker({
                position: [location.location_lng, location.location_lat],
                title: location.location_name,
                icon: '//a.amap.com/jsapi_demos/static/demo-center/icons/poi-marker-red.png',
                label: {
                    content: `${location.badge_icon || '⭐'} ${location.merchant_name || location.location_name}`,
                    direction: 'top'
                }
            });

            marker.on('click', () => {
                showMerchantDetail(location.location_name);
            });

            map.add(marker);
        });

        document.getElementById('rightPanelContent').innerHTML = promotedLocations.map((location, index) => `
            <div class="merchant-card" onclick="showMerchantDetail('${location.location_name}')">
                ${location.image_url ? `
                    <div class="merchant-image-container">
                        <img src="${location.image_url}" class="merchant-image" alt="${location.merchant_name || location.location_name}">
                        <div class="merchant-badge">${location.badge_icon || '⭐'}</div>
                    </div>
                ` : ''}
                <div class="merchant-info">
                    <div class="merchant-name">${location.merchant_name || location.location_name}</div>
                    <div class="merchant-location">
                        <i class="ri-map-pin-line"></i> ${location.location_name}
                    </div>
                    <div class="merchant-desc">${location.description || '特色推荐'}</div>
                    <div class="merchant-priority">优先级: ${'⭐'.repeat(location.priority_level)}</div>
                </div>
            </div>
        `).join('');

        if (promotedLocations.length > 0) {
            map.setFitView();
        }
    } catch (error) {
        console.error('加载推广地点失败:', error);
    }
}

/**
 * 显示商家详情
 */
function showMerchantDetail(locationName) {
    // 聚焦到该地点并显示信息
    showToast(`查看 ${locationName} 的推广信息`, 'success');
    
    // 可以扩展为显示更多商家详情
    // 例如: 打开弹窗显示优惠活动、联系方式等
}

/**
 * 加载某个地点的所有行程
 */
async function loadLocationJourneys(locationName) {
    try {
        showLoading('加载地点行程...');

        const response = await apiRequest(`/world/location-journeys?location_name=${encodeURIComponent(locationName)}&user_id=${USER_ID}`);
        const journeys = response.data;

        hideLoading();

        // 更新右侧面板
        document.getElementById('rightPanelTitle').textContent = `${locationName} 的行程`;
        displayJourneyList(journeys);

        // 聚焦到该地点
        if (journeys.length > 0) {
            map.setCenter([journeys[0].location_lng, journeys[0].location_lat]);
            map.setZoom(15);
        }
    } catch (error) {
        hideLoading();
        console.error('加载地点行程失败:', error);
        showToast('加载失败', 'error');
    }
}

/**
 * 显示行程详情
 */
async function showJourneyDetail(journeyId) {
    try {
        showLoading('加载详情...');

        const response = await apiRequest(`/journeys/${journeyId}`);
        selectedJourney = response.data;

        hideLoading();

        const modal = document.getElementById('journeyModal');
        const modalTitle = document.getElementById('modalTitle');
        const modalContent = document.getElementById('modalContent');

        modalTitle.textContent = selectedJourney.title;

        modalContent.innerHTML = `
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 30px;">
                <div>
                    ${selectedJourney.image_url ? `
                        <img src="${selectedJourney.image_url}" style="width: 100%; border: 6px solid #000; margin-bottom: 20px;" alt="行程图片">
                    ` : ''}
                    
                    <div style="margin-bottom: 20px;">
                        <div style="font-size: 18px; font-weight: bold; margin-bottom: 10px;">基本信息</div>
                        <div style="line-height: 2;">
                            <p><strong>地点:</strong> ${selectedJourney.location_name}</p>
                            <p><strong>时间:</strong> ${formatDateTime(selectedJourney.visit_time)}</p>
                            <p><strong>心情:</strong> ${getMoodEmoji(selectedJourney.mood)} ${selectedJourney.mood}</p>
                        </div>
                    </div>

                    ${selectedJourney.movies && selectedJourney.movies.length > 0 ? `
                        <div>
                            <div style="font-size: 18px; font-weight: bold; margin-bottom: 10px;">生成的大片</div>
                            ${selectedJourney.movies.map(movie => `
                                <img src="${movie.generated_image}" style="width: 100%; border: 4px solid #000; margin-bottom: 10px; cursor: pointer;" onclick="playAudio('${movie.audio_url}')" alt="大片">
                                <p style="font-size: 14px; color: #2B59FF; margin-bottom: 15px;">
                                    <i class="ri-movie-line"></i> ${movie.movie_name}
                                    <button class="comment-btn" style="float: right; padding: 5px 15px;" onclick="playAudio('${movie.audio_url}')">
                                        <i class="ri-volume-up-line"></i> 播放
                                    </button>
                                </p>
                            `).join('')}
                        </div>
                    ` : ''}
                </div>

                <div>
                    <div style="margin-bottom: 20px;">
                        <div style="font-size: 18px; font-weight: bold; margin-bottom: 10px;">描述</div>
                        <p style="line-height: 1.8;">${selectedJourney.description || '无'}</p>
                    </div>

                    <div style="margin-bottom: 20px;">
                        <div style="font-size: 18px; font-weight: bold; margin-bottom: 10px;">心情感想</div>
                        <p style="line-height: 1.8; color: #666;">${selectedJourney.mood_detail || '无'}</p>
                    </div>

                    <div class="comment-section">
                        <div style="font-size: 18px; font-weight: bold; margin-bottom: 15px;">
                            评论 (${selectedJourney.comments ? selectedJourney.comments.length : 0})
                        </div>
                        
                        <div id="commentsList">
                            ${displayComments(selectedJourney.comments || [])}
                        </div>

                        <textarea class="comment-input" id="commentInput" placeholder="写下你的评论..."></textarea>
                        <button class="comment-btn" onclick="submitComment()">
                            <i class="ri-send-plane-line"></i> 发表评论
                        </button>
                    </div>
                </div>
            </div>
        `;

        modal.classList.add('active');
    } catch (error) {
        hideLoading();
        console.error('加载详情失败:', error);
        showToast('加载详情失败', 'error');
    }
}

/**
 * 显示评论列表
 */
function displayComments(comments) {
    if (comments.length === 0) {
        return '<p style="color: #999; text-align: center; padding: 20px;">暂无评论</p>';
    }

    return comments.map(comment => `
        <div class="comment-item" style="position: relative;">
            <div class="comment-user">
                <i class="ri-user-line"></i> ${comment.nickname}
            </div>
            <div class="comment-text">${comment.content}</div>
            <div class="comment-time">${formatDateTime(comment.created_at)}</div>
            ${comment.user_id === USER_ID ? `
                <button class="comment-delete-btn" onclick="deleteComment(${comment.id})">
                    <i class="ri-delete-bin-line"></i>
                </button>
            ` : ''}
        </div>
    `).join('');
}

/**
 * 删除评论
 */
async function deleteComment(commentId) {
    if (!confirm('确定要删除这条评论吗？')) {
        return;
    }
    
    try {
        showLoading('正在删除...');
        
        await apiRequest(`/world/comment/${commentId}?user_id=${USER_ID}`, {
            method: 'DELETE'
        });
        
        hideLoading();
        showToast('评论已删除', 'success');
        
        // 重新加载详情
        if (selectedJourney) {
            await showJourneyDetail(selectedJourney.id);
        }
    } catch (error) {
        hideLoading();
        console.error('删除评论失败:', error);
        showToast('删除失败: ' + error.message, 'error');
    }
}

/**
 * 提交评论
 */
async function submitComment() {
    const content = document.getElementById('commentInput').value.trim();

    if (!content) {
        showToast('请输入评论内容', 'error');
        return;
    }

    if (!selectedJourney) return;

    try {
        await apiRequest('/world/comment', {
            method: 'POST',
            body: JSON.stringify({
                journey_id: selectedJourney.id,
                user_id: USER_ID,
                content: content
            })
        });

        showToast('评论成功', 'success');

        // 清空输入框
        document.getElementById('commentInput').value = '';

        // 重新加载详情
        await showJourneyDetail(selectedJourney.id);
    } catch (error) {
        console.error('评论失败:', error);
        showToast('评论失败', 'error');
    }
}

/**
 * 关闭详情弹窗
 */
function closeJourneyModal() {
    document.getElementById('journeyModal').classList.remove('active');
    selectedJourney = null;
}

/**
 * 获取心情表情
 */
function getMoodEmoji(mood) {
    const emojis = {
        '开心': '😊',
        '兴奋': '🤩',
        '平静': '😌',
        '悲伤': '😢',
        '惊讶': '😲',
        '思考': '🤔',
        '感动': '🥺',
        '期待': '😍',
        '放松': '😎',
        '疲惫': '😴',
        '愤怒': '😠',
        '恐惧': '😨',
        '幸福': '🥰',
        '孤独': '😔'
    };
    return emojis[mood] || '😊';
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
        background: #FFD600;
        color: #000;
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
    }

    .btn:active {
        transform: translate(3px, 3px);
        box-shadow: 3px 3px 0px #000;
    }

    .btn-secondary {
        background: #ddd;
        color: #000;
    }
`;
document.head.appendChild(style);
