const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'myhouse.db');
const db = new Database(DB_PATH);

console.log('📊 检查用户表...\n');

const users = db.prepare('SELECT * FROM users').all();
console.log('用户列表:');
console.log(JSON.stringify(users, null, 2));

db.close();
