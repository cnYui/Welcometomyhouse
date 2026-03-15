const Database = require('better-sqlite3');
const db = new Database('./database/myhouse.db');

console.log('\n=== 检查 journeys 表结构 ===\n');

const schema = db.prepare('PRAGMA table_info(journeys)').all();

console.log('journeys 表的列:');
schema.forEach(col => {
    console.log(`  - ${col.name} (${col.type})`);
});

console.log('\n查询一条记录看看实际数据:');
const sample = db.prepare('SELECT * FROM journeys LIMIT 1').get();
if (sample) {
    console.log('列名:', Object.keys(sample).join(', '));
}

db.close();
console.log('\n✅ 完成\n');
