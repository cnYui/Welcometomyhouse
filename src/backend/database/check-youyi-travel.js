const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'myhouse.db');
const db = new Database(DB_PATH);

console.log('📊 检查 youyi (ID: 19) 的旅行计划...\n');

// 检查旅行计划
const plans = db.prepare('SELECT * FROM travel_plans WHERE user_id = 19').all();
console.log('旅行计划数量:', plans.length);
console.log('\n旅行计划详情:');
plans.forEach(plan => {
    console.log('\n-------------------');
    console.log('ID:', plan.id);
    console.log('出发地:', plan.departure);
    console.log('目的地:', plan.destination);
    console.log('状态:', plan.status);
    console.log('开始时间:', plan.start_time);
    console.log('预计天数:', plan.expected_days);
    console.log('实际天数:', plan.actual_days);
    console.log('创建时间:', plan.created_at);
});

db.close();
