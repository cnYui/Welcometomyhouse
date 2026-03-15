const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'src/backend/database/myhouse.db');
const db = new Database(DB_PATH);

console.log('='.repeat(80));
console.log('检查 journeys 表的 city 字段');
console.log('='.repeat(80));

const journeys = db.prepare(`
  SELECT id, user_id, location_name, city, is_public 
  FROM journeys 
  ORDER BY id DESC
`).all();

console.log(`\n总共 ${journeys.length} 条记录:\n`);

journeys.forEach(j => {
  console.log(`ID ${j.id}: 用户${j.user_id}`);
  console.log(`  location_name: "${j.location_name}"`);
  console.log(`  city: "${j.city || '(空)'}"`);
  console.log(`  is_public: ${j.is_public}`);
  console.log('');
});

// 统计 city 字段
console.log('='.repeat(80));
console.log('按城市统计:');
console.log('='.repeat(80));

const cityCounts = db.prepare(`
  SELECT city, COUNT(*) as count, GROUP_CONCAT(user_id) as users
  FROM journeys 
  WHERE is_public = 1
  GROUP BY city
`).all();

cityCounts.forEach(c => {
  console.log(`城市: "${c.city || '(空)'}" - ${c.count} 条记录 - 用户: ${c.users}`);
});

db.close();
