const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'src/backend/database/myhouse.db');
const db = new Database(DB_PATH);

console.log('\n检查 journeys 表的 city 字段:\n');

const journeys = db.prepare(`
  SELECT id, user_id, location_name, city, is_public 
  FROM journeys 
  WHERE is_public = 1
  ORDER BY id DESC
`).all();

journeys.forEach(j => {
  console.log(`ID ${j.id}: 用户${j.user_id} - ${j.location_name}`);
  console.log(`  city: "${j.city}"`);
  console.log('');
});

console.log('\n按城市分组:\n');

const cities = db.prepare(`
  SELECT city, COUNT(*) as count, GROUP_CONCAT(user_id) as user_ids
  FROM journeys 
  WHERE is_public = 1 AND city IS NOT NULL
  GROUP BY city
`).all();

cities.forEach(c => {
  console.log(`城市 "${c.city}": ${c.count} 条记录, 用户: ${c.user_ids}`);
});

db.close();
