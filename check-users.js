const { initDatabase } = require('./src/backend/database/init');
const db = initDatabase();

console.log('='.repeat(60));
console.log('users表结构');
console.log('='.repeat(60));

const schema = db.prepare('PRAGMA table_info(users)').all();
schema.forEach(col => {
    const nullable = col.notnull ? 'NOT NULL' : 'NULL';
    const defaultVal = col.dflt_value ? `DEFAULT ${col.dflt_value}` : '';
    const pk = col.pk ? 'PRIMARY KEY' : '';
    console.log(`${col.name.padEnd(20)} ${col.type.padEnd(15)} ${nullable.padEnd(10)} ${defaultVal.padEnd(20)} ${pk}`);
});

console.log('\n' + '='.repeat(60));
console.log('所有用户数据');
console.log('='.repeat(60));

const users = db.prepare('SELECT * FROM users').all();
console.log(`\n共有 ${users.length} 个用户:\n`);

users.forEach((user, index) => {
    console.log(`${index + 1}. 用户ID: ${user.id}`);
    console.log(`   用户名: ${user.username}`);
    console.log(`   昵称: ${user.nickname || '(未设置)'}`);
    console.log(`   头像: ${user.avatar || '(未设置)'}`);
    console.log(`   密码哈希: ${user.password_hash ? '已设置' : '未设置'}`);
    console.log(`   创建时间: ${user.created_at}`);
    console.log('');
});

db.close();
