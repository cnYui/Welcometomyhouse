// 检查数据库中的用户
const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'database/myhouse.db');
const db = new Database(dbPath);

console.log('📊 数据库中的用户：');
console.log('='.repeat(50));

const users = db.prepare('SELECT * FROM users').all();

if (users.length === 0) {
    console.log('❌ 没有用户数据');
} else {
    users.forEach(user => {
        console.log(`ID: ${user.id} | 用户名: ${user.username} | 昵称: ${user.nickname}`);
    });
}

console.log('='.repeat(50));
console.log(`总共 ${users.length} 个用户`);

// 如果用户少于3个，创建测试用户
if (users.length < 3) {
    console.log('\n🔧 创建测试用户...');
    
    const createUser = db.prepare(`
        INSERT INTO users (username, nickname, avatar, bio, created_at)
        VALUES (?, ?, ?, ?, datetime('now'))
    `);
    
    const testUsers = [
        { username: 'user1', nickname: '测试用户1', avatar: '👤', bio: '我是测试用户1' },
        { username: 'user2', nickname: '测试用户2', avatar: '👥', bio: '我是测试用户2' },
        { username: 'user3', nickname: '测试用户3', avatar: '👨', bio: '我是测试用户3' }
    ];
    
    testUsers.forEach((user, index) => {
        const userId = index + 1;
        const existing = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
        
        if (!existing) {
            createUser.run(user.username, user.nickname, user.avatar, user.bio);
            console.log(`✅ 创建用户: ${user.nickname} (ID: ${userId})`);
        } else {
            console.log(`⏭️  用户已存在: ID ${userId}`);
        }
    });
    
    console.log('\n📊 更新后的用户列表：');
    const updatedUsers = db.prepare('SELECT * FROM users').all();
    updatedUsers.forEach(user => {
        console.log(`ID: ${user.id} | 用户名: ${user.username} | 昵称: ${user.nickname}`);
    });
}

db.close();
