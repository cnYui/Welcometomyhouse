const Database = require('./src/backend/node_modules/better-sqlite3');
const db = new Database('./src/backend/database/myhouse.db');

console.log('='.repeat(80));
console.log('users表结构');
console.log('='.repeat(80));

const tableInfo = db.prepare('PRAGMA table_info(users)').all();
console.log('\n字段列表:');
tableInfo.forEach(col => {
    console.log(`  ${col.name}: ${col.type}${col.notnull ? ' NOT NULL' : ''}${col.dflt_value ? ` DEFAULT ${col.dflt_value}` : ''}`);
});

console.log('\n' + '='.repeat(80));
console.log('youyi用户当前数据');
console.log('='.repeat(80));

const youyi = db.prepare('SELECT * FROM users WHERE username = ?').get('youyi');
console.log('\n当前字段值:');
Object.keys(youyi).forEach(key => {
    console.log(`  ${key}: ${youyi[key]}`);
});

db.close();
