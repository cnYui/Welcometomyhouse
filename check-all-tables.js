const Database = require('./src/backend/node_modules/better-sqlite3');
const db = new Database('./src/backend/database/myhouse.db');

console.log('='.repeat(80));
console.log('数据库: myhouse.db');
console.log('='.repeat(80));

// 获取所有表
const tables = db.prepare(`
    SELECT name FROM sqlite_master 
    WHERE type='table' 
    ORDER BY name
`).all();

console.log('\n📊 所有表列表:');
tables.forEach(table => {
    console.log(`  - ${table.name}`);
});

console.log('\n📈 表统计信息:');
tables.forEach(table => {
    const count = db.prepare(`SELECT COUNT(*) as count FROM ${table.name}`).get();
    console.log(`  ${table.name}: ${count.count} 条记录`);
});

console.log('\n🔍 表结构详情:');
tables.forEach(table => {
    console.log(`\n表: ${table.name}`);
    const columns = db.prepare(`PRAGMA table_info(${table.name})`).all();
    columns.forEach(col => {
        console.log(`  - ${col.name} (${col.type})${col.pk ? ' [PRIMARY KEY]' : ''}${col.notnull ? ' [NOT NULL]' : ''}`);
    });
});

db.close();
