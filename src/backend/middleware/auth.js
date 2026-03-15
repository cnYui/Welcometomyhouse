// 认证中间件 - 验证JWT token
const crypto = require('crypto');

/**
 * 验证token并提取用户ID
 * 简单实现：token格式为 user_{userId}_{timestamp}
 * 生产环境应使用 jsonwebtoken 库
 */
function verifyToken(token) {
    if (!token) {
        return null;
    }
    
    try {
        // 解析token: user_{userId}_{timestamp}
        const parts = token.split('_');
        if (parts.length !== 3 || parts[0] !== 'user') {
            return null;
        }
        
        const userId = parseInt(parts[1]);
        const timestamp = parseInt(parts[2]);
        
        // 检查token是否过期（7天）
        const now = Date.now();
        const tokenAge = now - timestamp;
        const maxAge = 7 * 24 * 60 * 60 * 1000; // 7天
        
        if (tokenAge > maxAge) {
            console.log('Token已过期');
            return null;
        }
        
        return userId;
    } catch (error) {
        console.error('Token验证失败:', error);
        return null;
    }
}

/**
 * 认证中间件 - 从token中提取用户ID
 */
function authMiddleware(req, res, next) {
    try {
        // 从请求头获取token
        const authHeader = req.headers.authorization;
        
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            // 如果没有token，尝试从query参数获取user_id（向后兼容）
            if (req.query.user_id) {
                req.userId = parseInt(req.query.user_id);
                return next();
            }
            
            return res.status(401).json({
                success: false,
                error: '未提供认证token'
            });
        }
        
        const token = authHeader.substring(7); // 移除 "Bearer " 前缀
        const userId = verifyToken(token);
        
        if (!userId) {
            return res.status(401).json({
                success: false,
                error: 'Token无效或已过期'
            });
        }
        
        // 将用户ID附加到请求对象
        req.userId = userId;
        
        // 继续处理请求
        next();
    } catch (error) {
        console.error('认证中间件错误:', error);
        return res.status(500).json({
            success: false,
            error: '认证失败'
        });
    }
}

/**
 * 可选认证中间件 - 如果有token则验证，没有则继续
 */
function optionalAuthMiddleware(req, res, next) {
    try {
        const authHeader = req.headers.authorization;
        
        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.substring(7);
            const userId = verifyToken(token);
            
            if (userId) {
                req.userId = userId;
            }
        }
        
        // 无论是否有token，都继续处理
        next();
    } catch (error) {
        console.error('可选认证中间件错误:', error);
        next();
    }
}

module.exports = {
    authMiddleware,
    optionalAuthMiddleware,
    verifyToken
};
