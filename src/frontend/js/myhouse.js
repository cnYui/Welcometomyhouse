// 一键My House页面JavaScript

let selectedJourney = null;
let generatedMovie = null;

// 页面加载
document.addEventListener('DOMContentLoaded', async () => {
    try {
        await loadJourneys();
    } catch (error) {
        console.error('页面初始化失败:', error);
        showToast('页面加载失败', 'error');
    }
});

/**
 * 加载行程记录列表
 */
async function loadJourneys() {
    try {
        const response = await apiRequest(`/journeys`);
        const journeys = response.data;

        const container = document.getElementById('recordsList');

        if (journeys.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon"><i class="ri-folder-open-line"></i></div>
                    <p>暂无行程记录</p>
                    <p style="font-size: 14px; margin-top: 10px;">
                        请先到<a href="/journey" style="color: #2979FF;">我的行程</a>上传记录
                    </p>
                </div>
            `;
            return;
        }

        container.innerHTML = journeys.map(journey => {
            const moodIcon = getMoodIcon(journey.mood);
            return `
                <div class="record-card" data-journey-id="${journey.id}" onclick="selectJourney(${journey.id})">
                    <div class="record-icon">${moodIcon}</div>
                    <div class="record-title">${journey.title}</div>
                    <div class="record-location">
                        <i class="ri-map-pin-line"></i> ${journey.location_name}
                    </div>
                    <div class="record-date">${formatDate(journey.visit_time)}</div>
                </div>
            `;
        }).join('');
    } catch (error) {
        console.error('加载行程失败:', error);
        showToast('加载行程失败', 'error');
    }
}

/**
 * 根据心情返回表情图标
 */
function getMoodIcon(mood) {
    const icons = {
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
    return icons[mood] || '😊';
}

/**
 * 获取完整的图片 URL
 */
function getImageUrl(imagePath) {
    if (!imagePath) return null;
    // 如果已经是完整URL，直接返回
    if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
        return imagePath;
    }
    // 如果是相对路径，添加后端服务器地址
    return `${API_BASE_URL.replace('/api', '')}${imagePath}`;
}

/**
 * 选择行程记录
 */
async function selectJourney(journeyId) {
    try {
        const response = await apiRequest(`/journeys/${journeyId}`);
        selectedJourney = response.data;

        // 更新UI - 使用data属性定位元素
        document.querySelectorAll('.record-card').forEach(card => {
            card.classList.remove('active');
        });
        
        // 找到对应的卡片并添加active类
        const selectedCard = document.querySelector(`[data-journey-id="${journeyId}"]`);
        if (selectedCard) {
            selectedCard.classList.add('active');
        }

        // 启用输入
        document.getElementById('movieInput').disabled = false;
        document.getElementById('generateBtn').disabled = false;

        // 清空预览区并显示用户上传的图片作为背景
        const previewArea = document.getElementById('previewArea');
        previewArea.className = 'preview-area'; // 移除default-bg类
        
        if (selectedJourney.image_url) {
            previewArea.style.backgroundImage = `
                linear-gradient(rgba(0, 0, 0, 0.4), rgba(0, 0, 0, 0.4)),
                url('${getImageUrl(selectedJourney.image_url)}')
            `;
            previewArea.style.backgroundSize = 'cover';
            previewArea.style.backgroundPosition = 'center';
            previewArea.innerHTML = `
                <p class="placeholder-text" style="color: #fff; text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.8);">
                    已选择: ${selectedJourney.title}<br>
                    请输入喜欢的影视作品开始生成
                </p>
            `;
        } else {
            previewArea.style.backgroundImage = 'none';
            previewArea.innerHTML = `
                <p class="placeholder-text">
                    <i class="ri-image-line" style="font-size: 120px; display: block; margin-bottom: 20px; opacity: 0.2;"></i>
                    已选择: ${selectedJourney.title}<br>
                    请输入喜欢的影视作品开始生成
                </p>
            `;
        }

        // 隐藏风格信息
        document.getElementById('styleInfo').style.display = 'none';

        showToast('已选择记录: ' + selectedJourney.title, 'success');
    } catch (error) {
        console.error('选择记录失败:', error);
        showToast('选择记录失败: ' + error.message, 'error');
    }
}

/**
 * 生成电影大片
 */
async function generateMovie() {
    if (!selectedJourney) {
        showToast('请先选择一条记录', 'error');
        return;
    }

    const movieName = document.getElementById('movieInput').value.trim();
    if (!movieName) {
        showToast('请输入影视作品名称', 'error');
        return;
    }

    try {
        showLoading('AI正在分析影视风格...<br>预计需要30-60秒');

        // 禁用按钮
        const btn = document.getElementById('generateBtn');
        btn.disabled = true;
        btn.innerHTML = '<i class="ri-loader-4-line"></i> 生成中...';

        // 调用后端API
        const response = await apiRequest('/movies/generate', {
            method: 'POST',
            body: JSON.stringify({
                journey_id: selectedJourney.id,
                movie_name: movieName
                // user_id从token中获取，不需要传递
            })
        });

        hideLoading();
        generatedMovie = response.data;

        // 显示生成结果
        displayGeneratedMovie(generatedMovie);

        // 显示风格信息
        displayStyleInfo(generatedMovie.style_analysis);

        showToast('大片生成成功!', 'success');

        // 恢复按钮
        btn.disabled = false;
        btn.innerHTML = '<i class="ri-magic-line"></i> 开始生成大片';
    } catch (error) {
        hideLoading();
        console.error('生成大片失败:', error);
        showToast('生成失败: ' + error.message, 'error');

        // 恢复按钮
        const btn = document.getElementById('generateBtn');
        btn.disabled = false;
        btn.innerHTML = '<i class="ri-magic-line"></i> 开始生成大片';
    }
}

/**
 * 显示生成的大片
 */
function displayGeneratedMovie(movie) {
    console.log('🎬 显示电影数据:', movie);
    console.log('📸 原始图片路径:', movie.generated_image);
    console.log('🎵 原始音频路径:', movie.audio_url);
    console.log('🔧 API_BASE_URL:', API_BASE_URL);
    
    const previewArea = document.getElementById('previewArea');
    // 移除背景图片和default-bg类
    previewArea.className = 'preview-area';
    previewArea.style.backgroundImage = 'none';
    
    // 构建完整的图片URL（从后端7860端口获取）
    const imageUrl = movie.generated_image.startsWith('http') 
        ? movie.generated_image 
        : `${API_BASE_URL.replace('/api', '')}${movie.generated_image}`;
    
    console.log('📸 完整图片URL:', imageUrl);
    
    previewArea.innerHTML = `
        <img src="${imageUrl}" class="preview-image" alt="生成的大片" 
             onerror="console.error('❌ 图片加载失败:', this.src)"
             onload="console.log('✅ 图片加载成功:', this.src)">
        <div style="margin-top: 20px;">
            <p style="font-size: 20px; font-weight: bold; margin-bottom: 15px;">
                ${movie.subtitle}
            </p>
            <button class="play-audio-btn" onclick="playMovieAudio()">
                <i class="ri-volume-up-line"></i>
                播放语音
            </button>
        </div>
        <div style="margin-top: 30px; display: flex; gap: 15px; flex-wrap: wrap;">
            <button class="btn btn-primary" onclick="viewMemory()">
                <i class="ri-save-line"></i> 保存记忆
            </button>
            <button class="btn btn-secondary" onclick="downloadMovie()">
                <i class="ri-download-line"></i> 下载大片
            </button>
            <button class="btn btn-danger" onclick="deleteCurrentMovie()">
                <i class="ri-delete-bin-line"></i> 删除
            </button>
        </div>
    `;
}

/**
 * 显示风格分析信息
 */
function displayStyleInfo(styleAnalysis) {
    const styleInfo = document.getElementById('styleInfo');
    const styleContent = document.getElementById('styleContent');

    styleInfo.style.display = 'block';
    styleContent.innerHTML = `
        <p><strong>影视风格:</strong><br>${styleAnalysis.movie_style}</p>
        <p style="margin-top: 10px;"><strong>色调处理:</strong><br>${styleAnalysis.color_tone}</p>
        <p style="margin-top: 10px;"><strong>滤镜效果:</strong><br>${styleAnalysis.filter_effect}</p>
        <p style="margin-top: 10px;"><strong>金句字幕:</strong><br>${styleAnalysis.subtitles.join('<br>')}</p>
    `;
}

/**
 * 播放电影语音
 */
function playMovieAudio() {
    if (!generatedMovie || !generatedMovie.audio_url) {
        showToast('没有可播放的音频', 'error');
        return;
    }

    // 构建完整的音频URL
    const audioUrl = generatedMovie.audio_url.startsWith('http') 
        ? generatedMovie.audio_url 
        : `${API_BASE_URL.replace('/api', '')}${generatedMovie.audio_url}`;

    console.log('🎵 播放音频:', audioUrl);

    // 创建并播放音频
    const audio = new Audio(audioUrl);
    audio.oncanplay = () => console.log('✅ 音频可以播放');
    audio.onerror = (e) => console.error('❌ 音频加载失败:', e, audioUrl);
    
    audio.play().catch(error => {
        console.error('播放音频失败:', error);
        showToast('播放失败', 'error');
    });
    
    showToast('正在播放语音', 'success');
}

/**
 * 查看记忆（跳转到Memory页面）
 */
function viewMemory() {
    if (!generatedMovie) return;
    
    showToast('跳转到记忆画廊...', 'success');
    setTimeout(() => {
        navigateTo('/memory');
    }, 500);
}

/**
 * 删除当前生成的电影
 */
async function deleteCurrentMovie() {
    if (!generatedMovie) {
        showToast('没有可删除的大片', 'error');
        return;
    }
    
    if (!confirm('确定要删除这个大片吗？删除后将无法恢复。')) {
        return;
    }
    
    try {
        showLoading('正在删除...');
        
        await apiRequest(`/movies/${generatedMovie.id}`, {
            method: 'DELETE'
        });
        
        hideLoading();
        showToast('删除成功', 'success');
        
        // 清空生成结果
        generatedMovie = null;
        
        // 重置预览区
        const previewArea = document.getElementById('previewArea');
        if (selectedJourney && selectedJourney.image_url) {
            previewArea.style.backgroundImage = `
                linear-gradient(rgba(0, 0, 0, 0.4), rgba(0, 0, 0, 0.4)),
                url('${getImageUrl(selectedJourney.image_url)}')
            `;
            previewArea.style.backgroundSize = 'cover';
            previewArea.style.backgroundPosition = 'center';
            previewArea.innerHTML = `
                <p class="placeholder-text" style="color: #fff; text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.8);">
                    已选择: ${selectedJourney.title}<br>
                    请输入喜欢的影视作品开始生成
                </p>
            `;
        } else {
            previewArea.className = 'preview-area default-bg';
            previewArea.style.backgroundImage = 'none';
            previewArea.innerHTML = `
                <p class="placeholder-text">
                    <i class="ri-image-line" style="font-size: 120px; display: block; margin-bottom: 20px; opacity: 0.2;"></i>
                    请选择一条记录开始生成
                </p>
            `;
        }
        
        // 隐藏风格信息
        document.getElementById('styleInfo').style.display = 'none';
        
    } catch (error) {
        hideLoading();
        console.error('删除失败:', error);
        showToast('删除失败: ' + error.message, 'error');
    }
}

/**
 * 下载大片
 */
function downloadMovie() {
    if (!generatedMovie) return;

    // 构建完整的图片URL
    const imageUrl = generatedMovie.generated_image.startsWith('http') 
        ? generatedMovie.generated_image 
        : `${API_BASE_URL.replace('/api', '')}${generatedMovie.generated_image}`;

    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `${selectedJourney.title}_大片_${Date.now()}.jpg`;
    link.click();

    showToast('开始下载', 'success');
}

/**
 * 添加按钮样式
 */
const style = document.createElement('style');
style.textContent = `
    .btn {
        padding: 15px 30px;
        border: 6px solid #000;
        font-size: 18px;
        font-weight: bold;
        cursor: pointer;
        box-shadow: 6px 6px 0px #000;
        transition: all 0.2s;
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
        background: #fff;
        color: #000;
    }
    .btn-danger {
        background: #FF5252;
        color: #fff;
    }
    .btn-danger:hover {
        background: #FF1744;
    }
`;
document.head.appendChild(style);
