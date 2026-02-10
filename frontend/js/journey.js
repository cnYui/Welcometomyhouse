// 我的行程页面JavaScript

let map = null;
let placeSearch = null;
let geocoder = null;
let mediaRecorder = null;
let moodMediaRecorder = null;
let audioChunks = [];
let moodAudioChunks = [];
let selectedDate = new Date();
let placeSearchInitialized = false;

// 页面加载
document.addEventListener('DOMContentLoaded', async () => {
    try {
        // 初始化地图
        await initMap();
        
        // 初始化日历
        renderCalendar();
        
        // 加载今日行程
        await loadTodayJourneys();
        
        console.log('页面初始化完成');
    } catch (error) {
        console.error('页面初始化失败:', error);
        showToast('页面加载失败', 'error');
    }
});

/**
 * 初始化地图
 */
async function initMap() {
    return new Promise((resolve, reject) => {
        AMap.plugin(['AMap.PlaceSearch', 'AMap.Geocoder'], () => {
            map = new AMap.Map('map-container', {
                zoom: 12,
                center: [116.397428, 39.90923],
                viewMode: '2D'
            });

            // 不要设置map参数,这样搜索结果不会自动显示在地图上
            placeSearch = new AMap.PlaceSearch({
                pageSize: 10,
                city: '全国'
            });

            geocoder = new AMap.Geocoder();

            console.log('✅ 地图初始化成功');
            console.log('PlaceSearch对象:', placeSearch);
            loadJourneysOnMap();
            resolve();
        });
    });
}

/**
 * 在地图上加载行程标记
 */
async function loadJourneysOnMap() {
    try {
        const response = await apiRequest(`/journeys?user_id=${USER_ID}`);
        const journeys = response.data;

        // 清除现有标记
        map.clearMap();

        // 添加标记
        journeys.forEach(journey => {
            const marker = new AMap.Marker({
                position: [journey.location_lng, journey.location_lat],
                title: journey.title,
                icon: getMoodIcon(journey.mood),
                extData: { journeyId: journey.id } // 保存journey ID
            });

            // 创建信息窗口
            const infoWindow = new AMap.InfoWindow({
                isCustom: false,
                content: createInfoWindowContent(journey),
                offset: new AMap.Pixel(0, -30)
            });

            // 点击标记显示信息窗口
            marker.on('click', () => {
                // 关闭所有其他信息窗口
                map.clearInfoWindow();
                // 打开当前信息窗口
                infoWindow.open(map, marker.getPosition());
            });

            map.add(marker);
        });

        // 自动调整视野
        if (journeys.length > 0) {
            map.setFitView();
        }
    } catch (error) {
        console.error('加载地图标记失败:', error);
    }
}

/**
 * 创建信息窗口内容
 */
function createInfoWindowContent(journey) {
    return `
        <div style="padding: 15px; min-width: 250px; max-width: 400px;">
            <h3 style="margin: 0 0 10px 0; font-size: 18px; color: #333;">${journey.title}</h3>
            <p style="margin: 8px 0; font-size: 14px;"><strong>📍 地点:</strong> ${journey.location_name}</p>
            <p style="margin: 8px 0; font-size: 14px;"><strong>⏰ 时间:</strong> ${formatDateTime(journey.visit_time)}</p>
            <p style="margin: 8px 0; font-size: 14px;"><strong>😊 心情:</strong> ${journey.mood}</p>
            ${journey.description ? `<p style="margin: 8px 0; font-size: 14px;"><strong>📝 描述:</strong> ${journey.description}</p>` : ''}
            ${journey.mood_detail ? `<p style="margin: 8px 0; font-size: 14px;"><strong>💭 心情感想:</strong> ${journey.mood_detail}</p>` : ''}
            ${journey.image_url ? `<img src="${journey.image_url}" style="width: 100%; max-height: 200px; object-fit: cover; margin-top: 10px; border-radius: 5px; border: 2px solid #000;">` : ''}
        </div>
    `;
}

/**
 * 根据心情获取表情图标
 */
function getMoodIcon(mood) {
    const moodEmojis = {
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
    
    const emoji = moodEmojis[mood] || '😊';
    
    // 创建自定义HTML图标
    return new AMap.Icon({
        size: new AMap.Size(40, 40),
        image: createEmojiIcon(emoji),
        imageSize: new AMap.Size(40, 40)
    });
}

/**
 * 创建表情符号图标
 */
function createEmojiIcon(emoji) {
    const canvas = document.createElement('canvas');
    canvas.width = 80;
    canvas.height = 80;
    const ctx = canvas.getContext('2d');
    
    // 绘制圆形背景
    ctx.fillStyle = '#FFD600';
    ctx.beginPath();
    ctx.arc(40, 40, 35, 0, 2 * Math.PI);
    ctx.fill();
    
    // 绘制黑色边框
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 4;
    ctx.stroke();
    
    // 绘制表情
    ctx.font = 'bold 45px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 40, 40);
    
    return canvas.toDataURL();
}

/**
 * 渲染日历
 */
function renderCalendar() {
    const year = selectedDate.getFullYear();
    const month = selectedDate.getMonth();
    
    document.getElementById('currentMonth').textContent = `${year}年${month + 1}月`;
    
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    
    const calendarGrid = document.getElementById('calendarGrid');
    calendarGrid.innerHTML = '';
    
    // 添加空白格子
    for (let i = 0; i < firstDay; i++) {
        calendarGrid.appendChild(document.createElement('div'));
    }
    
    // 添加日期
    for (let day = 1; day <= daysInMonth; day++) {
        const dayEl = document.createElement('div');
        dayEl.className = 'day';
        dayEl.textContent = day;
        
        // 使用本地日期格式,避免时区问题
        const dateStr = formatDateToLocal(year, month, day);
        
        // 标记有记录的日期
        checkDateHasJourney(dateStr).then(hasJourney => {
            if (hasJourney) {
                dayEl.classList.add('starred');
            }
        });
        
        // 标记今天
        const today = new Date();
        if (year === today.getFullYear() && month === today.getMonth() && day === today.getDate()) {
            dayEl.classList.add('active');
        }
        
        // 点击日期时加载该日期的记录,同时高亮该日期
        dayEl.onclick = () => {
            // 移除所有active样式
            document.querySelectorAll('.day').forEach(d => d.classList.remove('active'));
            // 给当前点击的日期添加active样式
            dayEl.classList.add('active');
            loadJourneysByDate(dateStr);
        };
        
        calendarGrid.appendChild(dayEl);
    }
}

/**
 * 格式化日期为本地YYYY-MM-DD格式
 */
function formatDateToLocal(year, month, day) {
    const monthStr = String(month + 1).padStart(2, '0');
    const dayStr = String(day).padStart(2, '0');
    return `${year}-${monthStr}-${dayStr}`;
}

/**
 * 检查日期是否有记录
 */
async function checkDateHasJourney(date) {
    try {
        const response = await apiRequest(`/journeys/by-date/${date}?user_id=${USER_ID}`);
        return response.data.length > 0;
    } catch (error) {
        return false;
    }
}

/**
 * 加载今日行程
 */
async function loadTodayJourneys() {
    const today = new Date();
    const todayStr = formatDateToLocal(today.getFullYear(), today.getMonth(), today.getDate());
    await loadJourneysByDate(todayStr);
}

/**
 * 按日期加载行程
 */
async function loadJourneysByDate(date) {
    try {
        const response = await apiRequest(`/journeys/by-date/${date}?user_id=${USER_ID}`);
        const journeys = response.data;
        
        const container = document.getElementById('todayJourneys');
        
        if (journeys.length === 0) {
            container.innerHTML = '<p style="padding: 20px; text-align: center; color: #999;">暂无行程记录</p>';
            return;
        }
        
        container.innerHTML = journeys.map(journey => `
            <div class="journey-card" style="position: relative;" onclick="showJourneyDetail(${journey.id})">
                <div class="journey-title">${journey.title}</div>
                <div class="journey-location">
                    <i class="ri-map-pin-line"></i> ${journey.location_name}
                </div>
                <div class="journey-time">${formatDateTime(journey.visit_time)}</div>
                <button class="delete-btn" onclick="event.stopPropagation(); deleteJourney(${journey.id})">
                    <i class="ri-delete-bin-line"></i>
                </button>
            </div>
        `).join('');
    } catch (error) {
        console.error('加载行程失败:', error);
    }
}

/**
 * 删除行程
 */
async function deleteJourney(journeyId) {
    if (!confirm('确定要删除这条记录吗？')) {
        return;
    }
    
    try {
        showLoading('正在删除...');
        
        await apiRequest(`/journeys/${journeyId}`, {
            method: 'DELETE'
        });
        
        hideLoading();
        showToast('删除成功', 'success');
        
        // 刷新页面数据
        await loadJourneysOnMap();
        renderCalendar();
        await loadTodayJourneys();
    } catch (error) {
        hideLoading();
        console.error('删除失败:', error);
        showToast('删除失败: ' + error.message, 'error');
    }
}

/**
 * 显示行程详情
 */
async function showJourneyDetail(journeyId) {
    try {
        const response = await apiRequest(`/journeys/${journeyId}`);
        const journey = response.data;
        
        console.log('显示行程详情:', journey);
        
        // 在地图上定位到该位置
        if (journey.location_lng && journey.location_lat) {
            const lng = parseFloat(journey.location_lng);
            const lat = parseFloat(journey.location_lat);
            
            // 定位到该位置（保持现有标记）
            map.setCenter([lng, lat]);
            map.setZoom(15);
            
            // 关闭所有信息窗口
            map.clearInfoWindow();
            
            // 找到对应的标记并打开其信息窗口
            const markers = map.getAllOverlays('marker');
            const targetMarker = markers.find(m => {
                const pos = m.getPosition();
                return Math.abs(pos.lng - lng) < 0.0001 && Math.abs(pos.lat - lat) < 0.0001;
            });
            
            if (targetMarker) {
                // 触发标记的点击事件
                targetMarker.emit('click');
            }
        }
    } catch (error) {
        console.error('加载行程详情失败:', error);
        showToast('加载行程详情失败', 'error');
    }
}

/**
 * 初始化地点搜索
 */
function initPlaceSearch() {
    if (placeSearchInitialized) {
        console.log('地点搜索已初始化,跳过');
        return;
    }
    
    const input = document.getElementById('journeyLocation');
    const resultsDiv = document.getElementById('locationResults');
    
    if (!input || !resultsDiv) {
        console.error('找不到地点输入框或结果容器');
        return;
    }
    
    console.log('初始化地点搜索功能...');
    console.log('PlaceSearch对象状态:', placeSearch);
    
    input.addEventListener('input', debounce((e) => {
        const keyword = e.target.value.trim();
        console.log('用户输入关键词:', keyword);
        
        if (keyword.length < 2) {
            resultsDiv.style.display = 'none';
            return;
        }
        
        console.log('开始搜索:', keyword);
        
        placeSearch.search(keyword, (status, result) => {
            console.log('搜索状态:', status);
            console.log('搜索结果:', result);
            
            if (status === 'complete' && result.poiList && result.poiList.pois.length > 0) {
                console.log('找到', result.poiList.pois.length, '个地点');
                showLocationResults(result.poiList.pois);
            } else {
                console.log('未找到结果或搜索失败');
                resultsDiv.innerHTML = '<div style="padding: 15px; color: #999;">未找到相关地点</div>';
                resultsDiv.style.display = 'block';
            }
        });
    }, 300));
    
    // 点击外部关闭下拉列表
    document.addEventListener('click', (e) => {
        if (!input.contains(e.target) && !resultsDiv.contains(e.target)) {
            resultsDiv.style.display = 'none';
        }
    });
    
    placeSearchInitialized = true;
    console.log('✅ 地点搜索功能初始化完成');
}

/**
 * 显示地点搜索结果
 */
function showLocationResults(pois) {
    const resultsDiv = document.getElementById('locationResults');
    
    resultsDiv.innerHTML = '';
    
    pois.forEach((poi, index) => {
        const item = document.createElement('div');
        item.style.cssText = 'padding: 15px; border-bottom: 2px solid #000; cursor: pointer; transition: background 0.2s;';
        
        item.innerHTML = `
            <div style="font-weight: bold; margin-bottom: 5px;">${poi.name}</div>
            <div style="font-size: 14px; color: #666;">${poi.address || ''}</div>
        `;
        
        item.onmouseover = () => item.style.background = '#FFD600';
        item.onmouseout = () => item.style.background = '#fff';
        item.onclick = () => selectLocation(poi.name, poi.location.lat, poi.location.lng);
        
        resultsDiv.appendChild(item);
    });
    
    resultsDiv.style.display = 'block';
}

/**
 * 选择地点
 */
function selectLocation(name, lat, lng) {
    document.getElementById('journeyLocation').value = name;
    document.getElementById('locationLat').value = lat;
    document.getElementById('locationLng').value = lng;
    document.getElementById('locationResults').style.display = 'none';
    
    // 在地图上显示该位置
    map.setCenter([lng, lat]);
    map.setZoom(15);
    
    // 清除之前的临时标记,添加新标记
    map.clearMap();
    loadJourneysOnMap(); // 重新加载所有标记
    
    // 添加临时预览标记
    const tempMarker = new AMap.Marker({
        position: [lng, lat],
        title: name,
        icon: new AMap.Icon({
            size: new AMap.Size(40, 40),
            image: createEmojiIcon('📍'),
            imageSize: new AMap.Size(40, 40)
        })
    });
    map.add(tempMarker);
}

/**
 * 打开上传弹窗
 */
function openUploadModal() {
    const modal = document.getElementById('uploadModal');
    modal.classList.add('active');
    
    // 设置默认访问时间为当前时间
    document.getElementById('visitTime').value = new Date().toISOString().slice(0, 16);
    
    // 初始化地点搜索(延迟执行确保modal已显示)
    setTimeout(() => {
        initPlaceSearch();
    }, 100);
}

/**
 * 关闭上传弹窗
 */
function closeUploadModal() {
    document.getElementById('uploadModal').classList.remove('active');
    document.getElementById('uploadForm').reset();
    document.getElementById('imagePreview').style.display = 'none';
}

/**
 * 图片预览
 */
function previewImage(event) {
    const file = event.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            const preview = document.getElementById('imagePreview');
            preview.src = e.target.result;
            preview.style.display = 'block';
        };
        reader.readAsDataURL(file);
    }
}

/**
 * 切换语音输入
 */
async function toggleVoiceInput() {
    const btn = document.getElementById('voiceBtn');
    const btnText = document.getElementById('voiceBtnText');
    
    if (btn.classList.contains('recording')) {
        // 停止录音
        mediaRecorder.stop();
        btn.classList.remove('recording');
        btnText.textContent = '语音输入';
    } else {
        // 开始录音
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaRecorder = new MediaRecorder(stream);
            audioChunks = [];
            
            mediaRecorder.ondataavailable = (event) => {
                audioChunks.push(event.data);
            };
            
            mediaRecorder.onstop = async () => {
                const audioBlob = new Blob(audioChunks, { type: 'audio/mp3' });
                await transcribeAudio(audioBlob);
                stream.getTracks().forEach(track => track.stop());
            };
            
            mediaRecorder.start();
            btn.classList.add('recording');
            btnText.textContent = '停止录音';
        } catch (error) {
            console.error('录音失败:', error);
            showToast('无法访问麦克风', 'error');
        }
    }
}

/**
 * 语音转文字
 */
async function transcribeAudio(audioBlob) {
    try {
        showLoading('正在识别语音...');
        
        const formData = new FormData();
        formData.append('audio', audioBlob, 'recording.mp3');
        
        const response = await fetch(`${API_BASE_URL}/journeys/voice-to-text`, {
            method: 'POST',
            body: formData
        });
        
        const data = await response.json();
        hideLoading();
        
        if (data.success) {
            document.getElementById('journeyDescription').value += data.data.text;
            showToast('语音识别成功', 'success');
        } else {
            throw new Error(data.error);
        }
    } catch (error) {
        hideLoading();
        console.error('语音识别失败:', error);
        showToast('语音识别失败', 'error');
    }
}

/**
 * 切换心情感想语音输入
 */
async function toggleMoodVoiceInput() {
    const btn = document.getElementById('moodVoiceBtn');
    const btnText = document.getElementById('moodVoiceBtnText');
    
    if (btn.classList.contains('recording')) {
        // 停止录音
        moodMediaRecorder.stop();
        btn.classList.remove('recording');
        btnText.textContent = '语音输入';
    } else {
        // 开始录音
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            moodMediaRecorder = new MediaRecorder(stream);
            moodAudioChunks = [];
            
            moodMediaRecorder.ondataavailable = (event) => {
                moodAudioChunks.push(event.data);
            };
            
            moodMediaRecorder.onstop = async () => {
                const audioBlob = new Blob(moodAudioChunks, { type: 'audio/mp3' });
                await transcribeMoodAudio(audioBlob);
                stream.getTracks().forEach(track => track.stop());
            };
            
            moodMediaRecorder.start();
            btn.classList.add('recording');
            btnText.textContent = '停止录音';
        } catch (error) {
            console.error('录音失败:', error);
            showToast('无法访问麦克风', 'error');
        }
    }
}

/**
 * 心情感想语音转文字
 */
async function transcribeMoodAudio(audioBlob) {
    try {
        showLoading('正在识别语音...');
        
        const formData = new FormData();
        formData.append('audio', audioBlob, 'recording.mp3');
        
        const response = await fetch(`${API_BASE_URL}/journeys/voice-to-text`, {
            method: 'POST',
            body: formData
        });
        
        const data = await response.json();
        hideLoading();
        
        if (data.success) {
            document.getElementById('moodDetail').value += data.data.text;
            showToast('语音识别成功', 'success');
        } else {
            throw new Error(data.error);
        }
    } catch (error) {
        hideLoading();
        console.error('语音识别失败:', error);
        showToast('语音识别失败', 'error');
    }
}

/**
 * 提交行程
 */
async function submitJourney(event) {
    event.preventDefault();
    
    // 表单验证
    const title = document.getElementById('journeyTitle').value.trim();
    const locationName = document.getElementById('journeyLocation').value.trim();
    const locationLat = document.getElementById('locationLat').value;
    const locationLng = document.getElementById('locationLng').value;
    const visitTime = document.getElementById('visitTime').value;
    const imageFile = document.getElementById('journeyImage').files[0];
    
    // 检查必填项
    if (!title) {
        showToast('😊 请给这次行程起个名字哦~', 'error');
        document.getElementById('journeyTitle').focus();
        return;
    }
    
    if (!locationName || !locationLat || !locationLng) {
        showToast('📍 请选择一个地点哦~', 'error');
        document.getElementById('journeyLocation').focus();
        return;
    }
    
    if (!visitTime) {
        showToast('⏰ 请选择访问时间哦~', 'error');
        document.getElementById('visitTime').focus();
        return;
    }
    
    if (!imageFile) {
        showToast('📷 请上传一张图片记录这美好瞬间~', 'error');
        document.getElementById('journeyImage').focus();
        return;
    }
    
    try {
        // 确保清除之前的loading状态
        hideLoading();
        
        // 等待一小段时间确保UI更新
        await new Promise(resolve => setTimeout(resolve, 100));
        
        showLoading('正在上传...');
        
        const formData = new FormData();
        formData.append('user_id', USER_ID);
        formData.append('title', title);
        formData.append('location_name', locationName);
        formData.append('location_lat', locationLat);
        formData.append('location_lng', locationLng);
        formData.append('visit_time', visitTime);
        formData.append('description', document.getElementById('journeyDescription').value);
        const mood = document.getElementById('journeyMood').value;
        formData.append('mood', mood);
        formData.append('mood_detail', document.getElementById('moodDetail').value);
        formData.append('is_public', document.getElementById('isPublic').checked ? 1 : 0);
        formData.append('image', imageFile);
        
        const response = await fetch(`${API_BASE_URL}/journeys`, {
            method: 'POST',
            body: formData
        });
        
        const data = await response.json();
        hideLoading();
        
        if (data.success) {
            showToast('行程上传成功', 'success');
            closeUploadModal();
            
            // 重新加载地图标记
            await loadJourneysOnMap();
            
            // 定位到新上传的位置
            if (locationLat && locationLng) {
                map.setCenter([parseFloat(locationLng), parseFloat(locationLat)]);
                map.setZoom(15);
                
                // 高亮显示新上传的位置标记
                highlightNewMarker(data.data.id, mood);
            }
            
            // 重新加载日历(更新星标)
            renderCalendar();
            
            // 加载对应日期的行程列表
            const visitTime = new Date(document.getElementById('visitTime').value);
            const dateStr = formatDateToLocal(visitTime.getFullYear(), visitTime.getMonth(), visitTime.getDate());
            await loadJourneysByDate(dateStr);
        } else {
            throw new Error(data.error);
        }
    } catch (error) {
        hideLoading();
        console.error('上传失败:', error);
        showToast('上传失败: ' + error.message, 'error');
    }
}

/**
 * 高亮显示新标记
 */
function highlightNewMarker(journeyId, mood) {
    // 添加一个简单的动画效果来突出显示新标记
    setTimeout(() => {
        // 这里可以添加标记闪烁或其他视觉效果
        console.log('新记录已添加到地图:', journeyId);
    }, 500);
}
