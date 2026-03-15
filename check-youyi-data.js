const Database = require('./src/backend/node_modules/better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'src/backend/database/myhouse.db');
const db = new Database(DB_PATH);

console.log('='.repeat(80));
console.log('📊 用户 youyi (ID: 19) 的数据统计');
console.log('='.repeat(80));

// 获取用户信息
const user = db.prepare('SELECT * FROM users WHERE username = ?').get('youyi');
if (!user) {
    console.log('❌ 未找到用户 youyi');
    db.close();
    process.exit(1);
}

console.log('\n👤 用户基本信息:');
console.log(`  ID: ${user.id}`);
console.log(`  用户名: ${user.username}`);
console.log(`  昵称: ${user.nickname}`);
console.log(`  头像: ${user.avatar || '无'}`);
console.log(`  简介: ${user.bio || '无'}`);
console.log(`  创建时间: ${user.created_at}`);

const userId = user.id;

console.log('\n' + '='.repeat(80));
console.log('📄 各页面数据统计');
console.log('='.repeat(80));

// 1. Journey页面 - journeys表
console.log('\n1️⃣ Journey页面 (旅行记录)');
const journeys = db.prepare('SELECT * FROM journeys WHERE user_id = ? ORDER BY created_at DESC').all(userId);
console.log(`  总记录数: ${journeys.length}`);
if (journeys.length > 0) {
    console.log('  最近5条记录:');
    journeys.slice(0, 5).forEach((j, idx) => {
        console.log(`    ${idx + 1}. ${j.title} - ${j.location_name} (${j.visit_time})`);
        console.log(`       图片: ${j.image_url || '无'}`);
        console.log(`       描述: ${j.description ? j.description.substring(0, 50) + '...' : '无'}`);
    });
}

// 2. MyHouse页面 - movies表
console.log('\n2️⃣ MyHouse页面 (电影大片)');
const movies = db.prepare('SELECT * FROM movies WHERE user_id = ? ORDER BY created_at DESC').all(userId);
console.log(`  总记录数: ${movies.length}`);
if (movies.length > 0) {
    console.log('  详细信息:');
    movies.forEach((m, idx) => {
        console.log(`    ${idx + 1}. ${m.movie_name} (${m.movie_style || '无风格'})`);
        console.log(`       原始图片: ${m.original_image}`);
        console.log(`       生成图片: ${m.generated_image}`);
        console.log(`       字幕: ${m.subtitle || '无'}`);
        console.log(`       音频: ${m.audio_url || '无'}`);
        console.log(`       创建时间: ${m.created_at}`);
    });
}

// 3. Memory页面 - user_memories表
console.log('\n3️⃣ Memory页面 (用户记忆)');
const memories = db.prepare('SELECT * FROM user_memories WHERE user_id = ? ORDER BY created_at DESC').all(userId);
console.log(`  总记录数: ${memories.length}`);
if (memories.length > 0) {
    console.log('  按分类统计:');
    const byCategory = {};
    memories.forEach(m => {
        byCategory[m.category] = (byCategory[m.category] || 0) + 1;
    });
    Object.entries(byCategory).forEach(([category, count]) => {
        console.log(`    ${category}: ${count} 条`);
    });
    
    console.log('\n  最近5条记忆:');
    memories.slice(0, 5).forEach((m, idx) => {
        console.log(`    ${idx + 1}. [${m.category}] ${m.title}`);
        console.log(`       内容: ${m.content.substring(0, 50)}...`);
        console.log(`       时间: ${m.created_at}`);
    });
}

// 4. Agent Travel页面 - 多个表
console.log('\n4️⃣ Agent Travel页面 (分身旅游)');

// 4.1 分身状态
const agentStatus = db.prepare('SELECT * FROM agent_status WHERE user_id = ?').get(userId);
console.log('  📍 分身状态:');
if (agentStatus) {
    console.log(`    当前位置: ${agentStatus.location_name || '无'}`);
    console.log(`    是否在旅行: ${agentStatus.is_traveling ? '是' : '否'}`);
    console.log(`    最后更新: ${agentStatus.last_update}`);
} else {
    console.log('    ❌ 无分身状态记录');
}

// 4.2 分身日记（随机旅行）
const agentDiaries = db.prepare('SELECT * FROM agent_diaries WHERE user_id = ? ORDER BY created_at DESC').all(userId);
console.log(`\n  📔 分身日记（随机旅行）: ${agentDiaries.length} 条`);
if (agentDiaries.length > 0) {
    agentDiaries.slice(0, 3).forEach((d, idx) => {
        console.log(`    ${idx + 1}. ${d.location_name} - ${d.weather || '无天气'} ${d.mood || '无心情'}`);
        console.log(`       内容: ${d.content.substring(0, 50)}...`);
        console.log(`       时间: ${d.created_at}`);
    });
}

// 4.3 旅行计划
const travelPlans = db.prepare('SELECT * FROM travel_plans WHERE user_id = ? ORDER BY created_at DESC').all(userId);
console.log(`\n  🗺️ 旅行计划: ${travelPlans.length} 条`);
if (travelPlans.length > 0) {
    travelPlans.forEach((p, idx) => {
        console.log(`    ${idx + 1}. ${p.destination} (${p.travel_mode}) - ${p.plan_status}`);
        console.log(`       预计天数: ${p.estimated_days} 天`);
        console.log(`       创建时间: ${p.created_at}`);
        if (p.completed_at) {
            console.log(`       完成时间: ${p.completed_at}`);
        }
    });
}

// 4.4 旅行进度
const travelProgress = db.prepare('SELECT * FROM travel_progress WHERE user_id = ?').get(userId);
console.log('\n  ⏱️ 旅行进度:');
if (travelProgress) {
    console.log(`    计划ID: ${travelProgress.plan_id}`);
    console.log(`    当前天数: 第${travelProgress.current_day}天`);
    console.log(`    当前步骤: ${travelProgress.step_index}`);
    console.log(`    当前位置: ${travelProgress.location}`);
    console.log(`    进度状态: ${travelProgress.progress_status}`);
    console.log(`    预计完成: ${travelProgress.expected_complete_time || '无'}`);
    console.log(`    最后更新: ${travelProgress.last_update}`);
} else {
    console.log('    ❌ 无进行中的旅行');
}

// 4.5 旅行日记（计划旅行）
const travelDiaries = db.prepare('SELECT * FROM travel_diaries WHERE user_id = ? ORDER BY created_at DESC').all(userId);
console.log(`\n  📖 旅行日记（计划旅行）: ${travelDiaries.length} 条`);
if (travelDiaries.length > 0) {
    travelDiaries.slice(0, 5).forEach((d, idx) => {
        console.log(`    ${idx + 1}. 第${d.day}天 - ${d.destination}`);
        console.log(`       内容: ${d.content.substring(0, 50)}...`);
        console.log(`       时间: ${d.created_at}`);
    });
}

console.log('\n' + '='.repeat(80));
console.log('📊 数据总结');
console.log('='.repeat(80));
console.log(`Journey页面: ${journeys.length} 条旅行记录`);
console.log(`MyHouse页面: ${movies.length} 条电影大片`);
console.log(`Memory页面: ${memories.length} 条用户记忆`);
console.log(`Agent Travel页面:`);
console.log(`  - 分身状态: ${agentStatus ? '1' : '0'} 条`);
console.log(`  - 分身日记: ${agentDiaries.length} 条`);
console.log(`  - 旅行计划: ${travelPlans.length} 条`);
console.log(`  - 旅行进度: ${travelProgress ? '1' : '0'} 条`);
console.log(`  - 旅行日记: ${travelDiaries.length} 条`);
console.log('='.repeat(80));

db.close();
