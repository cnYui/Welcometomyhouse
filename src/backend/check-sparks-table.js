const Database = require('better-sqlite3');
const db = new Database('./database/myhouse.db');

console.log('\n=== 检查 conversation_sparks 表结构 ===\n');

// 获取表结构
const schema = db.prepare('PRAGMA table_info(conversation_sparks)').all();

console.log('conversation_sparks 表的列:');
schema.forEach(col => {
    console.log(`  - ${col.name} (${col.type})`);
});

// 检查是否有 conversation_data 列
const hasConversationData = schema.some(col => col.name === 'conversation_data');
console.log(`\n是否有 conversation_data 列: ${hasConversationData ? '是' : '否'}`);

if (!hasConversationData) {
    console.log('\n⚠️ 需要添加 conversation_data 列');
    console.log('执行 SQL:');
    console.log('ALTER TABLE conversation_sparks ADD COLUMN conversation_data TEXT;');
    
    try {
        db.prepare('ALTER TABLE conversation_sparks ADD COLUMN conversation_data TEXT').run();
        console.log('✅ 列添加成功');
    } catch (error) {
        console.error('❌ 添加列失败:', error.message);
    }
}

// 再次检查
const schemaAfter = db.prepare('PRAGMA table_info(conversation_sparks)').all();
console.log('\n更新后的表结构:');
schemaAfter.forEach(col => {
    console.log(`  - ${col.name} (${col.type})`);
});

db.close();
console.log('\n✅ 完成\n');
