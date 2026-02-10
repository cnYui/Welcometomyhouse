const Database = require('better-sqlite3');
const path = require('path');

/**
 * 清空模拟好友数据（保留用户数据）
 */
function clearMockData() {
    const dbPath = path.join(__dirname, 'myhouse.db');
    const db = new Database(dbPath);

    console.log('🗑️ 开始清空模拟好友数据...');

    try {
        // 先删除评论（外键关联）
        const commentsDeleted = db.prepare('DELETE FROM comments WHERE journey_id IN (SELECT id FROM journeys WHERE user_id != 1)').run();
        console.log(`  删除了 ${commentsDeleted.changes} 条模拟好友的评论`);

        // 再删除行程记录
        const journeysDeleted = db.prepare('DELETE FROM journeys WHERE user_id != 1').run();
        console.log(`  删除了 ${journeysDeleted.changes} 条模拟好友的行程`);

        console.log('✅ 模拟好友数据清空完成!');

    } catch (error) {
        console.error('❌ 清空数据失败:', error);
        throw error;
    } finally {
        db.close();
    }
}

// 如果直接运行此脚本
if (require.main === module) {
    clearMockData();
}

module.exports = { clearMockData };
