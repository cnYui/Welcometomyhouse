const Database = require('./src/backend/node_modules/better-sqlite3');
const db = new Database('./src/backend/database/myhouse.db');

console.log('='.repeat(80));
console.log('清理数据库 - 只保留 youyi, eryu, wyr 三个用户');
console.log('='.repeat(80));

// 要保留的用户
const keepUsers = ['youyi', 'eryu', 'wyr'];

// 获取所有用户
const allUsers = db.prepare('SELECT id, username FROM users').all();
console.log(`\n当前总用户数: ${allUsers.length}`);

// 找出要删除的用户ID
const usersToDelete = allUsers.filter(u => !keepUsers.includes(u.username));
console.log(`\n要删除的用户数: ${usersToDelete.length}`);

if (usersToDelete.length === 0) {
    console.log('\n✅ 没有需要删除的用户');
    db.close();
    process.exit(0);
}

console.log('\n要删除的用户:');
usersToDelete.forEach(u => {
    console.log(`  ID: ${u.id}, 用户名: ${u.username}`);
});

console.log('\n开始删除数据...\n');

let totalDeleted = {
    comments: 0,
    movies: 0,
    journeys: 0,
    agent_status: 0,
    travel_plans: 0,
    users: 0
};

// 开始事务
db.prepare('BEGIN TRANSACTION').run();

try {
    usersToDelete.forEach(user => {
        console.log(`\n处理用户: ${user.username} (ID: ${user.id})`);
        
        // 1. 删除该用户的评论
        const commentsResult = db.prepare('DELETE FROM comments WHERE user_id = ?').run(user.id);
        totalDeleted.comments += commentsResult.changes;
        console.log(`  删除评论: ${commentsResult.changes} 条`);
        
        // 2. 删除该用户行程的评论
        const journeyCommentsResult = db.prepare(`
            DELETE FROM comments WHERE journey_id IN (
                SELECT id FROM journeys WHERE user_id = ?
            )
        `).run(user.id);
        totalDeleted.comments += journeyCommentsResult.changes;
        console.log(`  删除行程评论: ${journeyCommentsResult.changes} 条`);
        
        // 3. 删除该用户的电影大片
        const moviesResult = db.prepare('DELETE FROM movies WHERE user_id = ?').run(user.id);
        totalDeleted.movies += moviesResult.changes;
        console.log(`  删除电影大片: ${moviesResult.changes} 条`);
        
        // 4. 删除该用户行程关联的电影
        const journeyMoviesResult = db.prepare(`
            DELETE FROM movies WHERE journey_id IN (
                SELECT id FROM journeys WHERE user_id = ?
            )
        `).run(user.id);
        totalDeleted.movies += journeyMoviesResult.changes;
        console.log(`  删除行程电影: ${journeyMoviesResult.changes} 条`);
        
        // 5. 删除该用户的行程记录
        const journeysResult = db.prepare('DELETE FROM journeys WHERE user_id = ?').run(user.id);
        totalDeleted.journeys += journeysResult.changes;
        console.log(`  删除行程记录: ${journeysResult.changes} 条`);
        
        // 6. 删除agent_status
        const agentResult = db.prepare('DELETE FROM agent_status WHERE user_id = ?').run(user.id);
        totalDeleted.agent_status += agentResult.changes;
        console.log(`  删除agent状态: ${agentResult.changes} 条`);
        
        // 7. 删除travel_plans
        const travelPlansResult = db.prepare('DELETE FROM travel_plans WHERE user_id = ?').run(user.id);
        totalDeleted.travel_plans += travelPlansResult.changes;
        console.log(`  删除旅行计划: ${travelPlansResult.changes} 条`);
        
        // 8. 删除用户
        const userResult = db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
        totalDeleted.users += userResult.changes;
        console.log(`  删除用户: ${userResult.changes} 条`);
    });
    
    // 提交事务
    db.prepare('COMMIT').run();
    
    console.log('\n' + '='.repeat(80));
    console.log('清理完成');
    console.log('='.repeat(80));
    console.log(`✅ 删除用户: ${totalDeleted.users} 个`);
    console.log(`✅ 删除行程记录: ${totalDeleted.journeys} 条`);
    console.log(`✅ 删除电影大片: ${totalDeleted.movies} 条`);
    console.log(`✅ 删除评论: ${totalDeleted.comments} 条`);
    console.log(`✅ 删除agent状态: ${totalDeleted.agent_status} 条`);
    console.log(`✅ 删除旅行计划: ${totalDeleted.travel_plans} 条`);
    
    // 显示保留的用户
    console.log('\n保留的用户:');
    const remainingUsers = db.prepare('SELECT id, username, nickname FROM users').all();
    remainingUsers.forEach(u => {
        const journeys = db.prepare('SELECT COUNT(*) as count FROM journeys WHERE user_id = ?').get(u.id);
        const movies = db.prepare('SELECT COUNT(*) as count FROM movies WHERE user_id = ?').get(u.id);
        console.log(`  ${u.username} (ID: ${u.id}) - 行程: ${journeys.count}, 电影: ${movies.count}`);
    });
    
} catch (error) {
    // 回滚事务
    db.prepare('ROLLBACK').run();
    console.error('\n❌ 删除失败，已回滚:', error.message);
    throw error;
}

db.close();
