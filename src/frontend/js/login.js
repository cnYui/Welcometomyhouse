// 登录注册页面逻辑 - 简化版（无需密码）

// 登录表单提交
document.getElementById('loginForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const formData = new FormData(this);
    const username = formData.get('username').trim();
    
    if (!username) {
        showToast('请输入用户名', 'error');
        return;
    }
    
    if (username.length < 2 || username.length > 20) {
        showToast('用户名长度应为2-20个字符', 'error');
        return;
    }
    
    try {
        showLoading('登录中...');
        
        const response = await fetch(`${API_BASE_URL}/auth/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username })
        });
        
        const result = await response.json();
        
        hideLoading();
        
        if (result.success) {
            // 保存用户信息到localStorage
            localStorage.setItem('current_user_id', result.data.user.id);
            localStorage.setItem('current_user', JSON.stringify(result.data.user));
            localStorage.setItem('auth_token', result.data.token || '');
            
            const message = result.isNewUser 
                ? `欢迎加入，${result.data.user.nickname}！` 
                : `欢迎回来，${result.data.user.nickname}！`;
            
            showToast(message, 'success');
            
            // 延迟跳转到首页
            setTimeout(() => {
                window.location.href = '/';
            }, 1000);
        } else {
            showToast(result.error || '登录失败', 'error');
        }
    } catch (error) {
        hideLoading();
        console.error('登录错误:', error);
        showToast('登录失败，请检查网络连接', 'error');
    }
});

// 检查是否已登录
function checkLogin() {
    const userId = localStorage.getItem('current_user_id');
    if (userId) {
        // 已登录，跳转到首页
        window.location.href = '/';
    }
}

// 页面加载时检查登录状态
checkLogin();
