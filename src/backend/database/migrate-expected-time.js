// 数据库迁移脚本：添加 expected_complete_time 字段
const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'myhouse.db');

function migrate() {
    console.log('🔄 开始数据库迁移：添加 expected_complete_time 字段...');
    
    const db = new Database(DB_PATH);
    
    try {
        // 检查字段是否已存在
        const tableInfo = db.prepare("PRAGMA table_info(travel_progress)").all();
        const hasField = tableInfo.some(col => col.name === 'expected_complete_time');
        
        if (hasField) {
            console.log('✅ expected_complete_time 字段已存在，跳过迁移');
            db.close();
            return;
        }
        
        // 添加字段
        db.prepare(`
            ALTER TABLE travel_progress 
            ADD COLUMN expected_complete_time DATETIME
        `).run();
        
        console.log('✅ 成功添加 expected_complete_time 字段');
        
        // 显示更新后的表结构
        console.log('\n📋 travel_progress 表结构：');
        const updatedInfo = db.prepare("PRAGMA table_info(travel_progress)").all();
        updatedInfo.forEach(col => {
            console.log(`  - ${col.name} (${col.type})`);
        });
        
        db.close();
        console.log('\n✅ 数据库迁移完成！');
        
    } catch (error) {
        console.error('❌ 数据库迁移失败:', error);
        db.close();
        process.exit(1);
    }
}

// 执行迁移
migrate();
