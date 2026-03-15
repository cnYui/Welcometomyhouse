const Database = require('./src/backend/node_modules/better-sqlite3');
const db = new Database('./src/backend/database/myhouse.db');

console.log('='.repeat(80));
console.log('删除wyr用户的行程和电影数据');
console.log('='.repeat(80));

// 获取wyr用户ID
const wyr = db.prepare('SELECT id FROM users WHERE username = ?').get('wyr');

if (!wyr) {
    console.log('❌ 找不到wyr用户');
    db.close();
    process.exit(1);
}

const user_id = wyr.id;
console.log(`\n找到wyr用户，ID: ${user_id}`);

// 查看要删除的数据
const journeys = db.prepare('SELECT * FROM journeys WHERE user_id = ?').all(user_id);
const movies = db.prepare('SELECT * FROM movies WHERE user_id = ?').all(user_id);
const comments = db.prepare('SELECT * FROM comments WHERE user_id = ?').all(user_id);

console.log(`\n要删除的数据:`);
console.log(`  行程记录: ${journeys.length} 条`);
console.log(`  电影大片: ${movies.length} 条`);
console.log(`  评论: ${comments.length} 条`);

if (journeys.length === 0 && movies.length === 0 && comments.length === 0) {
    console.log('\n✅ wyr用户没有数据需要删除');
    db.close();
    process.exit(0);
}

// 显示详细信息
if (journeys.length > 0) {
    console.log('\n行程详情:');
    journeys.forEach(j => {
        console.log(`  ID: ${j.id}, 标题: ${j.title}, 地点: ${j.location_name}`);
    });
}

if (movies.length > 0) {
    console.log('\n电影详情:');
    movies.forEach(m => {
        console.log(`  ID: ${m.id}, 名称: ${m.movie_name}`);
    });
}

// 开始删除
console.log('\n开始删除...\n');

try {
    // 1. 删除wyr的评论
    const commentsDeleted = db.prepare('DELETE FROM comments WHERE user_id = ?').run(user_id);
    console.log(`✅ 删除评论: ${commentsDeleted.changes} 条`);
    
    // 2. 删除wyr行程的评论
    const journeyCommentsDeleted = db.prepare(`
        DELETE FROM comments WHERE journey_id IN (
            SELECT id FROM journeys WHERE user_id = ?
        )
    `).run(user_id);
    console.log(`✅ 删除行程评论: ${journeyCommentsDeleted.changes} 条`);
    
    // 3. 删除wyr的电影
    const moviesDeleted = db.prepare('DELETE FROM movies WHERE user_id = ?').run(user_id);
    console.log(`✅ 删除电影大片: ${moviesDeleted.changes} 条`);
    
    // 4. 删除wyr行程关联的电影
    const journeyMoviesDeleted = db.prepare(`
        DELETE FROM movies WHERE journey_id IN (
            SELECT id FROM journeys WHERE user_id = ?
        )
    `).run(user_id);
    console.log(`✅ 删除行程电影: ${journeyMoviesDeleted.changes} 条`);
    
    // 5. 删除wyr的行程
    const journeysDeleted = db.prepare('DELETE FROM journeys WHERE user_id = ?').run(user_id);
    console.log(`✅ 删除行程记录: ${journeysDeleted.changes} 条`);
    
    console.log('\n' + '='.repeat(80));
    console.log('删除完成');
    console.log('='.repeat(80));
    
    // 验证删除结果
    const remainingJourneys = db.prepare('SELECT COUNT(*) as count FROM journeys WHERE user_id = ?').get(user_id);
    const remainingMovies = db.prepare('SELECT COUNT(*) as count FROM movies WHERE user_id = ?').get(user_id);
    const remainingComments = db.prepare('SELECT COUNT(*) as count FROM comments WHERE user_id = ?').get(user_id);
    
    console.log('\n验证结果:');
    console.log(`  剩余行程: ${remainingJourneys.count} 条`);
    console.log(`  剩余电影: ${remainingMovies.count} 条`);
    console.log(`  剩余评论: ${remainingComments.count} 条`);
    
    if (remainingJourneys.count === 0 && remainingMovies.count === 0 && remainingComments.count === 0) {
        console.log('\n✅ wyr用户数据已全部清空');
    } else {
        console.log('\n⚠️ 还有数据未删除');
    }
    
} catch (error) {
    console.error('\n❌ 删除失败:', error.message);
}

db.close();
