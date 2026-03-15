// 检查 agent_status 表中的数据
const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'myhouse.db');

const db = new Database(DB_PATH);

console.log('📋 查询所有用户的 agent 状态:\n');

const agents = db.prepare(`
    SELECT u.id, u.username, u.nickname, a.location_name, a.is_traveling, a.last_update
    FROM users u
    LEFT JOIN agent_status a ON u.id = a.user_id
    WHERE u.username IN ('youyi', 'wyr', 'eryu')
`).all();

agents.forEach(agent => {
    const userName = agent.nickname || agent.username;
    console.log(`👤 ${userName} (ID: ${agent.id})`);
    console.log(`   出发地: ${agent.location_name || '(未设置)'}`);
    console.log(`   is_traveling: ${agent.is_traveling}`);
    console.log(`   最后更新: ${agent.last_update || '(未更新)'}`);
    console.log('');
});

console.log('\n📋 查询旅行进度:\n');

const progressList = db.prepare(`
    SELECT tp.user_id, u.username, u.nickname, tp.progress_status, tp.location, tp.expected_complete_time
    FROM travel_progress tp
    JOIN users u ON tp.user_id = u.id
`).all();

progressList.forEach(p => {
    const userName = p.nickname || p.username;
    console.log(`👤 ${userName} (ID: ${p.user_id})`);
    console.log(`   进度状态: ${p.progress_status}`);
    console.log(`   当前位置: ${p.location}`);
    console.log(`   预计完成: ${p.expected_complete_time || '(未设置)'}`);
    console.log('');
});

db.close();
