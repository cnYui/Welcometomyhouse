let map = null;
let agentMarker = null;
let travelPath = [];
let currentDiaries = [];
let isTraveling = false;

document.addEventListener('DOMContentLoaded', async () => {
    try {
        await initMap();
        await loadAgentData();
    } catch (error) {
        console.error('页面初始化失败:', error);
        showToast('页面加载失败', 'error');
    }
});

async function initMap() {
    return new Promise((resolve) => {
        AMap.plugin(['AMap.PlaceSearch'], () => {
            map = new AMap.Map('agent-map', {
                zoom: 4,
                center: [108.948, 34.263],
                viewMode: '2D'
            });

            console.log('✅ 分身旅行地图初始化成功');
            resolve();
        });
    });
}

async function loadAgentData() {
    try {
        const response = await apiRequest(`/agent-travel/status?user_id=${USER_ID}`);
        const data = response.data;

        document.getElementById('travelDays').textContent = data.travel_days || 0;
        document.getElementById('visitedCities').textContent = data.visited_cities || 0;
        document.getElementById('diaryCount').textContent = data.diary_count || 0;

        isTraveling = data.is_traveling || false;
        updateAgentStatus(data.current_location, data.is_traveling);

        if (data.diaries && data.diaries.length > 0) {
            currentDiaries = data.diaries;
            displayDiaries(data.diaries);
            displayTravelPath(data.diaries);
        }
    } catch (error) {
        console.error('加载分身数据失败:', error);
    }
}

function updateAgentStatus(location, traveling) {
    const statusEl = document.getElementById('agentStatus');
    const btnEl = document.getElementById('startTravelBtn');

    if (traveling && location) {
        statusEl.innerHTML = `<i class="ri-flight-takeoff-line"></i> 正在 ${location} 旅行中`;
        btnEl.innerHTML = '<i class="ri-home-line"></i> 召回分身';
        btnEl.classList.remove('disabled');
    } else if (location) {
        statusEl.innerHTML = `<i class="ri-map-pin-line"></i> 上次在 ${location}`;
        btnEl.innerHTML = '<i class="ri-plane-fill"></i> 开始旅行';
        btnEl.classList.remove('disabled');
    } else {
        statusEl.innerHTML = '<i class="ri-home-line"></i> 在家休息中';
        btnEl.innerHTML = '<i class="ri-plane-fill"></i> 开始旅行';
        btnEl.classList.remove('disabled');
    }
}

async function startTravel() {
    const btn = document.getElementById('startTravelBtn');
    
    if (btn.classList.contains('disabled')) {
        return;
    }

    if (isTraveling) {
        if (!confirm('确定要召回分身吗？分身会停止当前的旅行。')) {
            return;
        }
        await stopTravel();
    } else {
        await beginTravel();
    }
}

async function beginTravel() {
    try {
        showLoading('分身正在准备出发...');

        const response = await apiRequest('/agent-travel/start', {
            method: 'POST',
            body: JSON.stringify({
                user_id: USER_ID
            })
        });

        hideLoading();

        if (response.success) {
            showToast('分身已出发！每天会发回旅行日记', 'success');
            isTraveling = true;
            
            const data = response.data;
            updateAgentStatus(data.destination, true);
            
            if (data.location_lng && data.location_lat) {
                addAgentMarker(data.location_lng, data.location_lat, data.destination);
            }

            await loadAgentData();
        }
    } catch (error) {
        hideLoading();
        console.error('启动旅行失败:', error);
        showToast('启动失败: ' + error.message, 'error');
    }
}

async function stopTravel() {
    try {
        showLoading('正在召回分身...');

        const response = await apiRequest('/agent-travel/stop', {
            method: 'POST',
            body: JSON.stringify({
                user_id: USER_ID
            })
        });

        hideLoading();

        if (response.success) {
            showToast('分身已返回！', 'success');
            isTraveling = false;
            updateAgentStatus(null, false);
            await loadAgentData();
        }
    } catch (error) {
        hideLoading();
        console.error('召回失败:', error);
        showToast('召回失败: ' + error.message, 'error');
    }
}

function displayDiaries(diaries) {
    const container = document.getElementById('diaryList');

    if (!diaries || diaries.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon"><i class="ri-compass-3-line"></i></div>
                <p>分身还未开始旅行</p>
                <p style="font-size: 14px; margin-top: 10px;">
                    点击"开始旅行"让分身开启冒险之旅!
                </p>
            </div>
        `;
        return;
    }

    container.innerHTML = diaries.map(diary => `
        <div class="diary-item" onclick="showDiaryDetail(${diary.id})">
            <div class="diary-date">
                <i class="ri-calendar-line"></i> ${formatDateTime(diary.created_at)}
            </div>
            <div class="diary-location">
                <i class="ri-map-pin-line"></i> ${diary.location_name}
            </div>
            <div class="diary-preview">${diary.content}</div>
        </div>
    `).join('');
}

function displayTravelPath(diaries) {
    map.clearMap();
    travelPath = [];

    diaries.forEach((diary, index) => {
        if (diary.location_lng && diary.location_lat) {
            const position = [diary.location_lng, diary.location_lat];
            travelPath.push(position);

            const marker = new AMap.Marker({
                position: position,
                title: diary.location_name,
                label: {
                    content: `📍 ${index + 1}`,
                    direction: 'top'
                }
            });

            marker.on('click', () => {
                showDiaryDetail(diary.id);
            });

            map.add(marker);
        }
    });

    if (travelPath.length > 1) {
        const polyline = new AMap.Polyline({
            path: travelPath,
            strokeColor: '#9C27B0',
            strokeWeight: 4,
            strokeStyle: 'dashed',
            strokeOpacity: 0.8
        });
        map.add(polyline);
    }

    if (travelPath.length > 0) {
        map.setFitView();
    }
}

function addAgentMarker(lng, lat, locationName) {
    if (agentMarker) {
        map.remove(agentMarker);
    }

    agentMarker = new AMap.Marker({
        position: [lng, lat],
        title: locationName,
        icon: new AMap.Icon({
            size: new AMap.Size(40, 40),
            image: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHZpZXdCb3g9IjAgMCA0MCA0MCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPGNpcmNsZSBjeD0iMjAiIGN5PSIyMCIgcj0iMTgiIGZpbGw9IiNGRkQ2MDAiIHN0cm9rZT0iIzAwMCIgc3Ryb2tlLXdpZHRoPSI0Ii8+Cjx0ZXh0IHg9IjIwIiB5PSIyNiIgZm9udC1zaXplPSIyMCIgdGV4dC1hbmNob3I9Im1pZGRsZSI+8J+klDwvdGV4dD4KPC9zdmc+',
            imageSize: new AMap.Size(40, 40)
        }),
        label: {
            content: `🤖 ${locationName}`,
            direction: 'top'
        }
    });

    map.add(agentMarker);
    map.setCenter([lng, lat]);
    map.setZoom(10);
}

async function showDiaryDetail(diaryId) {
    try {
        showLoading('加载日记...');

        const response = await apiRequest(`/agent-travel/diary/${diaryId}`);
        const diary = response.data;

        hideLoading();

        const modal = document.getElementById('diaryModal');
        const modalTitle = document.getElementById('modalTitle');
        const modalBody = document.getElementById('modalBody');

        modalTitle.textContent = diary.location_name;
        modalBody.innerHTML = `
            <div style="margin-bottom: 20px;">
                <div style="font-size: 14px; color: #666; margin-bottom: 10px;">
                    <i class="ri-calendar-line"></i> ${formatDateTime(diary.created_at)}
                </div>
                <div style="font-size: 16px; line-height: 1.8; white-space: pre-wrap;">
                    ${diary.content}
                </div>
            </div>
            ${diary.weather ? `
                <div style="padding: 15px; background: #f5f5f5; border: 4px solid #000; margin-bottom: 15px;">
                    <strong>天气:</strong> ${diary.weather}
                </div>
            ` : ''}
            ${diary.mood ? `
                <div style="padding: 15px; background: #f5f5f5; border: 4px solid #000;">
                    <strong>心情:</strong> ${diary.mood}
                </div>
            ` : ''}
        `;

        modal.classList.add('active');

        if (diary.location_lng && diary.location_lat) {
            map.setCenter([diary.location_lng, diary.location_lat]);
            map.setZoom(12);
        }
    } catch (error) {
        hideLoading();
        console.error('加载日记失败:', error);
        showToast('加载失败', 'error');
    }
}

function closeDiaryModal() {
    document.getElementById('diaryModal').classList.remove('active');
}
