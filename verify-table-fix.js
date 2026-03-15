const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'src/backend/database/myhouse.db');
const db = new Database(DB_PATH);

console.log('\n=== 验证数据库表名 ===\n');

// 获取所有表名
const tables = db.prepare(`
    SELECT name FROM sqlite_master 
    WHERE type='table' 
    ORDER BY name
`).all();

console.log('数据库中的表:');
tables.forEach(t => {
    console.log(`  - ${t.name}`);
});

// 检查 user_memories 表
const hasUserMemories = tables.some(t => t.name === 'user_memories');
const hasMemories = tables.some(t => t.name === 'memories');

console.log('\n表名检查:');
console.log(`  ✓ user_memories 表存在: ${hasUserMemories ? '是' : '否'}`);
console.log(`  ✓ memories 表存在: ${hasMemories ? '是' : '否'}`);

if (hasUserMemories) {
    // 查询 user_memories 表的记录数
    const count = db.prepare('SELECT COUNT(*) as count FROM user_memories').get();
    console.log(`\nuser_memories 表记录数: ${count.count}`);
    
    // 查询南京相关的记忆
    const nanjingMemories = db.prepare(`
        SELECT um.*, u.username, u.nickname
        FROM user_memories um
        JOIN users u ON um.user_id = u.id
        LIMIT 5
    `).all();
    
    console.log('\n前5条记忆记录:');
    nanjingMemories.forEach(m => {
        console.log(`  - 用户: ${m.nickname || m.username}, 分类: ${m.category}, 标题: ${m.title}`);
    });
}

db.close();
console.log('\n✅ 验证完成\n');
