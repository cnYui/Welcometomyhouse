// 首页JavaScript

// 页面加载完成后执行
document.addEventListener('DOMContentLoaded', async () => {
    try {
        // 加载用户统计数据
        await loadUserStats();
    } catch (error) {
        console.error('加载数据失败:', error);
    }
});

/**
 * 加载用户统计数据
 */
async function loadUserStats() {
    try {
        const response = await apiRequest(`/journeys/stats/${USER_ID}`);
        const stats = response.data;

        // 更新页面显示
        document.getElementById('totalJourneys').textContent = stats.total_journeys || 0;
        document.getElementById('totalLocations').textContent = stats.total_locations || 0;

        // 添加数字滚动动画
        animateNumber('totalJourneys', 0, stats.total_journeys || 0, 1000);
        animateNumber('totalLocations', 0, stats.total_locations || 0, 1000);
    } catch (error) {
        console.error('加载统计数据失败:', error);
    }
}

/**
 * 数字滚动动画
 */
function animateNumber(elementId, start, end, duration) {
    const element = document.getElementById(elementId);
    const range = end - start;
    const increment = range / (duration / 16); // 60fps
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
 * 重置所有数据
 */
async function resetAllData() {
    const confirmed = confirm(
        '⚠️ 警告：此操作将删除您的所有数据，包括：\n\n' +
        '• 所有行程记录\n' +
        '• 所有生成的大片\n' +
        '• 所有评论\n\n' +
        '此操作不可恢复！\n\n确定要继续吗？'
    );
    
    if (!confirmed) {
        return;
    }
    
    // 二次确认
    const doubleConfirm = confirm('最后确认：真的要删除所有数据吗？');
    
    if (!doubleConfirm) {
        return;
    }
    
    try {
        showLoading('正在清空数据...');
        
        // 调用后端API删除所有用户数据
        const response = await apiRequest('/user/reset', {
            method: 'POST',
            body: JSON.stringify({ user_id: USER_ID })
        });
        
        hideLoading();
        
        if (response.success) {
            showToast('所有数据已清空', 'success');
            
            // 刷新统计数据
            setTimeout(() => {
                loadUserStats();
            }, 500);
        }
    } catch (error) {
        hideLoading();
        console.error('重置失败:', error);
        showToast('重置失败: ' + error.message, 'error');
    }
}
