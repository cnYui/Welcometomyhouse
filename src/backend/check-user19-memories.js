const Database = require('better-sqlite3');
const db = new Database('./database/myhouse.db');

console.log('\n=== 检查用户19的记忆 ===\n');

const memories = db.prepare('SELECT * FROM user_memories WHERE user_id = 19').all();
console.log(`用户19的记忆数: ${memories.length}\n`);

if (memories.length > 0) {
    console.log('前5条记忆:');
    memories.slice(0, 5).forEach(m => {
        console.log(`  - ${m.category}: ${m.title}`);
        console.log(`    内容: ${m.content.substring(0, 50)}...`);
    });
}

db.close();
console.log('\n✅ 完成\n');
