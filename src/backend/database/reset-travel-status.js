const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, 'myhouse.db');
const db = new Database(DB_PATH);

console.log('=== 重置用户旅行状态 ===\n');

try {
    // 重置所有用户的旅行状态为"在家"
    const result = db.prepare(`
        UPDATE agent_status 
        SET is_traveling = 0, last_update = datetime('now')
        WHERE is_traveling = 1
    `).run();
    
    console.log(`✅ 已重置 ${result.changes} 个用户的旅行状态\n`);
    
    // 查询更新后的状态
    const users = db.prepare(`
        SELECT 
            u.id,
            u.username,
            u.nickname,
            a.location_name,
            a.is_traveling,
            a.last_update
        FROM users u
        LEFT JOIN agent_status a ON u.id = a.user_id
        WHERE u.username IN ('youyi', 'wyr', 'eryu')
        ORDER BY u.id
    `).all();
    
    console.log('📊 更新后的用户状态：');
    console.log('─'.repeat(60));
    users.forEach(user => {
        console.log(`${user.username} (ID: ${user.id}):`);
        console.log(`  出发地: ${user.location_name || '未设置'}`);
        console.log(`  状态: ${user.is_traveling === 1 ? '🧳 旅行中' : '🏠 在家'}`);
        console.log(`  更新时间: ${user.last_update}`);
        console.log('─'.repeat(60));
    });
    
    console.log('\n✅ 用户现在可以重新开始旅行了！');
    
} catch (error) {
    console.error('❌ 重置失败:', error);
} finally {
    db.close();
}
