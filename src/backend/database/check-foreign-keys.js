const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'myhouse.db');
const db = new Database(DB_PATH);

console.log('🔍 检查外键约束状态...\n');

// 检查外键是否启用
const foreignKeysEnabled = db.pragma('foreign_keys');
console.log('外键约束状态:', foreignKeysEnabled);

// 检查 journeys 表结构
console.log('\n📋 journeys 表结构:');
const tableInfo = db.pragma('table_info(journeys)');
console.log(JSON.stringify(tableInfo, null, 2));

// 检查外键定义
console.log('\n🔗 journeys 表的外键约束:');
const foreignKeys = db.pragma('foreign_key_list(journeys)');
console.log(JSON.stringify(foreignKeys, null, 2));

// 检查用户19是否存在
console.log('\n👤 检查用户ID 19:');
const user19 = db.prepare('SELECT * FROM users WHERE id = 19').get();
console.log(user19 ? '✅ 用户19存在' : '❌ 用户19不存在');
if (user19) {
    console.log(JSON.stringify(user19, null, 2));
}

// 尝试插入测试数据
console.log('\n🧪 测试插入数据...');
try {
    // 先启用外键
    db.pragma('foreign_keys = ON');
    console.log('✅ 外键约束已启用');
    
    const result = db.prepare(`
        INSERT INTO journeys (
            user_id, title, location_name, location_lat, location_lng,
            image_url, description, mood, mood_detail, visit_time, is_public
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
        19, '测试行程', '测试地点', 39.9, 116.4,
        '/test.jpg', '测试描述', '开心', '测试心情', '2026-03-06 12:00:00', 1
    );
    
    console.log('✅ 插入成功! ID:', result.lastInsertRowid);
    
    // 删除测试数据
    db.prepare('DELETE FROM journeys WHERE id = ?').run(result.lastInsertRowid);
    console.log('✅ 测试数据已清理');
} catch (error) {
    console.error('❌ 插入失败:', error.message);
    console.error('错误代码:', error.code);
}

db.close();
