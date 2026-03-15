// 删除所有没有密码的用户
const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'myhouse.db');
const db = new Database(dbPath);

console.log('🔍 查找没有密码的用户...\n');

// 查找所有没有密码的用户
const usersWithoutPassword = db.prepare(`
    SELECT id, username, nickname, created_at 
    FROM users 
    WHERE password_hash IS NULL OR password_hash = ''
`).all();

if (usersWithoutPassword.length === 0) {
    console.log('✅ 没有找到无密码的用户');
    db.close();
    process.exit(0);
}

console.log(`找到 ${usersWithoutPassword.length} 个没有密码的用户：`);
console.log('='.repeat(80));
usersWithoutPassword.forEach(user => {
    console.log(`ID: ${user.id} | 用户名: ${user.username} | 昵称: ${user.nickname}`);
});
console.log('='.repeat(80));

// 确认删除
console.log('\n⚠️  准备删除这些用户...\n');

try {
    // 开始事务
    db.prepare('BEGIN TRANSACTION').run();
    
    // 删除相关数据
    let totalDeleted = {
        comments: 0,
        movies: 0,
        journeys: 0,
        friendships: 0,
        agent_status: 0,
        agent_diaries: 0,
        users: 0
    };
    
    usersWithoutPassword.forEach(user => {
        const userId = user.id;
        
        // 删除评论（包括用户发表的和收到的）
        const comments1 = db.prepare('DELETE FROM comments WHERE user_id = ?').run(userId);
        const comments2 = db.prepare('DELETE FROM comments WHERE journey_id IN (SELECT id FROM journeys WHERE user_id = ?)').run(userId);
        totalDeleted.comments += comments1.changes + comments2.changes;
        
        // 删除电影大片
        const movies = db.prepare('DELETE FROM movies WHERE user_id = ?').run(userId);
        totalDeleted.movies += movies.changes;
        
        // 删除行程记录
        const journeys = db.prepare('DELETE FROM journeys WHERE user_id = ?').run(userId);
        totalDeleted.journeys += journeys.changes;
        
        // 删除好友关系
        const friendships1 = db.prepare('DELETE FROM friendships WHERE user_id = ?').run(userId);
        const friendships2 = db.prepare('DELETE FROM friendships WHERE friend_id = ?').run(userId);
        totalDeleted.friendships += friendships1.changes + friendships2.changes;
        
        // 删除分身状态
        const agentStatus = db.prepare('DELETE FROM agent_status WHERE user_id = ?').run(userId);
        totalDeleted.agent_status += agentStatus.changes;
        
        // 删除分身日记
        const agentDiaries = db.prepare('DELETE FROM agent_diaries WHERE user_id = ?').run(userId);
        totalDeleted.agent_diaries += agentDiaries.changes;
        
        // 删除用户
        const user_result = db.prepare('DELETE FROM users WHERE id = ?').run(userId);
        totalDeleted.users += user_result.changes;
        
        console.log(`✅ 删除用户: ${user.username} (ID: ${userId})`);
    });
    
    // 提交事务
    db.prepare('COMMIT').run();
    
    console.log('\n📊 删除统计：');
    console.log('='.repeat(80));
    console.log(`用户: ${totalDeleted.users} 个`);
    console.log(`行程记录: ${totalDeleted.journeys} 条`);
    console.log(`电影大片: ${totalDeleted.movies} 条`);
    console.log(`评论: ${totalDeleted.comments} 条`);
    console.log(`好友关系: ${totalDeleted.friendships} 条`);
    console.log(`分身状态: ${totalDeleted.agent_status} 条`);
    console.log(`分身日记: ${totalDeleted.agent_diaries} 条`);
    console.log('='.repeat(80));
    
    console.log('\n✅ 清理完成！');
    
    // 显示剩余用户
    console.log('\n📊 剩余用户列表：');
    console.log('='.repeat(80));
    const remainingUsers = db.prepare(`
        SELECT id, username, nickname, 
               CASE WHEN password_hash IS NOT NULL AND password_hash != '' THEN '✅ 有密码' ELSE '❌ 无密码' END as has_password,
               created_at 
        FROM users 
        ORDER BY id
    `).all();
    
    if (remainingUsers.length === 0) {
        console.log('⚠️  数据库中没有用户了！');
    } else {
        remainingUsers.forEach(user => {
            console.log(`ID: ${user.id} | 用户名: ${user.username} | 昵称: ${user.nickname} | ${user.has_password}`);
        });
        console.log('='.repeat(80));
        console.log(`总共 ${remainingUsers.length} 个用户`);
    }
    
} catch (error) {
    // 回滚事务
    db.prepare('ROLLBACK').run();
    console.error('\n❌ 删除失败:', error.message);
    console.log('已回滚所有更改');
}

db.close();
