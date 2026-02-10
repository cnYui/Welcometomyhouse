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
        const response = await apiRequest(`/journeys?user_id=${USER_ID}`);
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
                url('${selectedJourney.image_url}')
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
                movie_name: movieName,
                user_id: USER_ID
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
    const previewArea = document.getElementById('previewArea');
    // 移除背景图片和default-bg类
    previewArea.className = 'preview-area';
    previewArea.style.backgroundImage = 'none';
    
    previewArea.innerHTML = `
        <img src="${movie.generated_image}" class="preview-image" alt="生成的大片">
        <div style="margin-top: 20px;">
            <p style="font-size: 20px; font-weight: bold; margin-bottom: 15px;">
                ${movie.subtitle}
            </p>
            <button class="play-audio-btn" onclick="playMovieAudio()">
                <i class="ri-volume-up-line"></i>
                播放语音
            </button>
        </div>
        <div style="margin-top: 30px; display: flex; gap: 15px;">
            <button class="btn btn-primary" onclick="saveToMemory()">
                <i class="ri-save-line"></i> 保存到记忆
            </button>
            <button class="btn btn-secondary" onclick="downloadMovie()">
                <i class="ri-download-line"></i> 下载大片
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

    playAudio(generatedMovie.audio_url);
    showToast('正在播放语音', 'success');
}

/**
 * 保存到记忆
 */
async function saveToMemory() {
    if (!generatedMovie) return;

    showToast('已保存到My Memory', 'success');
    
    // 可选: 跳转到Memory页面
    setTimeout(() => {
        navigateTo('/memory');
    }, 1500);
}

/**
 * 下载大片
 */
function downloadMovie() {
    if (!generatedMovie) return;

    const link = document.createElement('a');
    link.href = generatedMovie.generated_image;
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
`;
document.head.appendChild(style);
