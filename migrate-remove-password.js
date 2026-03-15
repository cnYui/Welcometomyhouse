const { initDatabase } = require('./src/backend/database/init');

console.log('='.repeat(60));
console.log('数据库迁移：移除密码字段');
console.log('='.repeat(60));

const db = initDatabase();

try {
    // 检查password_hash字段是否存在
    const columns = db.prepare('PRAGMA table_info(users)').all();
    const hasPasswordHash = columns.some(col => col.name === 'password_hash');
    
    if (!hasPasswordHash) {
        console.log('✅ password_hash字段已经不存在，无需迁移');
        db.close();
        process.exit(0);
    }
    
    console.log('📋 当前users表字段:');
    columns.forEach(col => console.log(`  - ${col.name} (${col.type})`));
    
    console.log('\n🔄 开始迁移...');
    
    // SQLite不支持直接删除列，需要重建表
    // 临时禁用外键约束
    db.pragma('foreign_keys = OFF');
    
    db.exec(`
        BEGIN TRANSACTION;
        
        -- 创建新表（不包含password_hash）
        CREATE TABLE users_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE,
            nickname TEXT NOT NULL,
            avatar TEXT,
            bio TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        
        -- 复制数据
        INSERT INTO users_new (id, username, nickname, avatar, bio, created_at)
        SELECT id, username, nickname, avatar, bio, created_at
        FROM users;
        
        -- 删除旧表
        DROP TABLE users;
        
        -- 重命名新表
        ALTER TABLE users_new RENAME TO users;
        
        COMMIT;
    `);
    
    // 重新启用外键约束
    db.pragma('foreign_keys = ON');
    
    console.log('✅ 迁移成功！');
    
    // 验证新表结构
    const newColumns = db.prepare('PRAGMA table_info(users)').all();
    console.log('\n📋 新的users表字段:');
    newColumns.forEach(col => console.log(`  - ${col.name} (${col.type})`));
    
    // 显示所有用户
    const users = db.prepare('SELECT id, username, nickname FROM users').all();
    console.log(`\n👥 保留的用户 (${users.length}个):`);
    users.forEach(u => console.log(`  - ${u.username} (ID: ${u.id}, 昵称: ${u.nickname})`));
    
} catch (error) {
    console.error('❌ 迁移失败:', error);
    process.exit(1);
} finally {
    db.close();
}
