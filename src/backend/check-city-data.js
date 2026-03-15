const Database = require('better-sqlite3');
const path = require('path');

// 根据当前目录调整路径
const DB_PATH = path.join(__dirname, 'database/myhouse.db');
const db = new Database(DB_PATH);

console.log('\n=== 检查 journeys 表的 city 字段 ===\n');
console.log(`数据库路径: ${DB_PATH}\n`);

// 查询所有公开的 journey
const journeys = db.prepare(`
  SELECT id, user_id, location_name, city, is_public 
  FROM journeys 
  WHERE is_public = 1
  ORDER BY id DESC
`).all();

console.log(`总共 ${journeys.length} 条公开记录:\n`);

journeys.forEach(j => {
  console.log(`ID ${j.id}: 用户${j.user_id}`);
  console.log(`  location_name: "${j.location_name}"`);
  console.log(`  city: "${j.city || '(NULL)'}"`);
  console.log('');
});

// 按城市分组统计
console.log('\n=== 按城市分组统计 ===\n');

const cityCounts = db.prepare(`
  SELECT 
    city, 
    COUNT(*) as count, 
    GROUP_CONCAT(user_id) as user_ids,
    GROUP_CONCAT(location_name) as locations
  FROM journeys 
  WHERE is_public = 1
  GROUP BY city
`).all();

cityCounts.forEach(c => {
  console.log(`城市: "${c.city || '(NULL)'}"`);
  console.log(`  记录数: ${c.count}`);
  console.log(`  用户: ${c.user_ids}`);
  console.log(`  地点: ${c.locations}`);
  console.log('');
});

// 测试查询：模拟 matchCityUsers 的查询
console.log('\n=== 测试匹配查询 ===\n');

const testCity = '南京';
const testUserId = 19;

console.log(`测试参数: city="${testCity}", userId=${testUserId}\n`);

const testUsers = db.prepare(`
  SELECT DISTINCT 
    u.id,
    u.username,
    u.nickname,
    COUNT(j.id) as journey_count
  FROM users u
  INNER JOIN journeys j ON u.id = j.user_id
  WHERE (j.city = ? OR j.city = ? || '市' OR j.city LIKE ? || '%')
    AND j.is_public = 1
    AND u.id != ?
  GROUP BY u.id
  ORDER BY j.created_at DESC
  LIMIT 5
`).all(testCity, testCity, testCity, testUserId);

console.log(`匹配结果: ${testUsers.length} 个用户\n`);

testUsers.forEach(u => {
  console.log(`用户 ${u.id}: ${u.nickname || u.username}, 行程数: ${u.journey_count}`);
});

db.close();
