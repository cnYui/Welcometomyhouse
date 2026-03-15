const Database = require('./src/backend/node_modules/better-sqlite3');
const db = new Database('./src/backend/database/myhouse.db');

console.log('movies表结构:');
const moviesInfo = db.prepare('PRAGMA table_info(movies)').all();
moviesInfo.forEach(col => console.log(`  ${col.name}: ${col.type}`));

console.log('\nmerchants表结构:');
const merchantsInfo = db.prepare('PRAGMA table_info(merchants)').all();
merchantsInfo.forEach(col => console.log(`  ${col.name}: ${col.type}`));

db.close();
