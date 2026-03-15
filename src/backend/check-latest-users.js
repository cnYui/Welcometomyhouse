// 查看最新注册的用户
const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'database/myhouse.db');
const db = new Database(dbPath);

console.log('📊 最新注册的10个用户：');
console.log('='.repeat(80));

const users = db.prepare(`
    SELECT id, username, nickname, password_hash, created_at 
    FROM users 
    ORDER BY id DESC 
    LIMIT 10
`).all();

users.forEach(user => {
    const hasPassword = user.password_hash ? '✅ 有密码' : '❌ 无密码';
    console.log(`ID: ${user.id} | 用户名: ${user.username} | 昵称: ${user.nickname} | ${hasPassword} | 创建时间: ${user.created_at}`);
});

console.log('='.repeat(80));

db.close();
