// 为users表添加password_hash字段
const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'myhouse.db');
const db = new Database(dbPath);

console.log('🔧 开始添加password_hash字段...');

try {
    // 检查字段是否已存在
    const tableInfo = db.prepare("PRAGMA table_info(users)").all();
    const hasPasswordField = tableInfo.some(col => col.name === 'password_hash');
    
    if (hasPasswordField) {
        console.log('✅ password_hash字段已存在');
    } else {
        // 添加password_hash字段
        db.prepare('ALTER TABLE users ADD COLUMN password_hash TEXT').run();
        console.log('✅ 成功添加password_hash字段');
    }
    
    // 显示更新后的表结构
    console.log('\n📊 users表结构:');
    const columns = db.prepare("PRAGMA table_info(users)").all();
    columns.forEach(col => {
        console.log(`  - ${col.name} (${col.type})`);
    });
    
} catch (error) {
    console.error('❌ 添加字段失败:', error.message);
}

db.close();
console.log('\n✅ 数据库更新完成');
