const Database = require('./src/backend/node_modules/better-sqlite3');
const db = new Database('./src/backend/database/myhouse.db');

console.log('='.repeat(80));
console.log('清空youyi用户的相关字段');
console.log('='.repeat(80));

// 获取youyi用户当前数据
const youyiBefore = db.prepare('SELECT * FROM users WHERE username = ?').get('youyi');

console.log('\n清空前的数据:');
console.log(`  ID: ${youyiBefore.id}`);
console.log(`  用户名: ${youyiBefore.username}`);
console.log(`  昵称: ${youyiBefore.nickname}`);
console.log(`  头像: ${youyiBefore.avatar}`);
console.log(`  简介: ${youyiBefore.bio}`);
console.log(`  创建时间: ${youyiBefore.created_at}`);
console.log(`  密码哈希: ${youyiBefore.password_hash ? '已设置' : '未设置'}`);

// 清空相关字段，只保留username和password_hash
// nickname设置为username（因为NOT NULL约束）
db.prepare(`
    UPDATE users 
    SET nickname = username,
        avatar = NULL,
        bio = NULL
    WHERE username = ?
`).run('youyi');

console.log('\n✅ 字段已清空');

// 获取更新后的数据
const youyiAfter = db.prepare('SELECT * FROM users WHERE username = ?').get('youyi');

console.log('\n清空后的数据:');
console.log(`  ID: ${youyiAfter.id}`);
console.log(`  用户名: ${youyiAfter.username}`);
console.log(`  昵称: ${youyiAfter.nickname}`);
console.log(`  头像: ${youyiAfter.avatar || '(空)'}`);
console.log(`  简介: ${youyiAfter.bio || '(空)'}`);
console.log(`  创建时间: ${youyiAfter.created_at}`);
console.log(`  密码哈希: ${youyiAfter.password_hash ? '已保留' : '未设置'}`);

console.log('\n' + '='.repeat(80));
console.log('完成');
console.log('='.repeat(80));
console.log('✅ 保留字段: id, username, password_hash, created_at');
console.log('✅ 清空字段: avatar, bio');
console.log('✅ 重置字段: nickname (设置为username)');

db.close();
