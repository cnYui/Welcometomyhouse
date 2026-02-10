const Database = require('better-sqlite3');
const path = require('path');

/**
 * 生成模拟商家推广数据
 */
function seedMerchantData() {
    const dbPath = path.join(__dirname, 'myhouse.db');
    const db = new Database(dbPath);

    console.log('🏪 开始生成模拟商家推广数据...');

    try {
        // 模拟商家推广地点
        const merchantLocations = [
            {
                location_name: '北京故宫',
                location_lat: 39.916345,
                location_lng: 116.397155,
                badge_icon: '⭐',
                priority_level: 5,
                image_url: '/uploads/merchant-gugong.jpg',
                merchant_name: '故宫文创',
                description: '故宫官方文创产品，传承中华文化'
            },
            {
                location_name: '上海东方明珠',
                location_lat: 31.239663,
                location_lng: 121.499809,
                badge_icon: '🌟',
                priority_level: 4,
                image_url: '/uploads/merchant-dongfang.jpg',
                merchant_name: '东方明珠观光',
                description: '360度俯瞰魔都全景，不容错过'
            },
            {
                location_name: '杭州西湖',
                location_lat: 30.259244,
                location_lng: 120.153576,
                badge_icon: '💎',
                priority_level: 3,
                image_url: '/uploads/merchant-xihu.jpg',
                merchant_name: '西湖游船',
                description: '泛舟西湖，体验江南水乡风情'
            },
            {
                location_name: '广州塔',
                location_lat: 23.109775,
                location_lng: 113.319455,
                badge_icon: '🎯',
                priority_level: 2,
                image_url: '/uploads/merchant-guangzhou.jpg',
                merchant_name: '小蛮腰观景台',
                description: '广州地标，璀璨夜景等你来'
            }
        ];

        // 检查表结构，如果没有image_url等字段则添加
        try {
            db.prepare('ALTER TABLE merchant_promotions ADD COLUMN image_url TEXT').run();
            console.log('  添加image_url字段');
        } catch (e) {
            // 字段已存在
        }

        try {
            db.prepare('ALTER TABLE merchant_promotions ADD COLUMN merchant_name TEXT').run();
            console.log('  添加merchant_name字段');
        } catch (e) {
            // 字段已存在
        }

        try {
            db.prepare('ALTER TABLE merchant_promotions ADD COLUMN description TEXT').run();
            console.log('  添加description字段');
        } catch (e) {
            // 字段已存在
        }

        // 清空现有推广数据
        db.prepare('DELETE FROM merchant_promotions').run();
        console.log('  清空现有推广数据');

        // 插入新的模拟数据
        const insertStmt = db.prepare(`
            INSERT INTO merchant_promotions (
                location_name, location_lat, location_lng, 
                badge_icon, priority_level, 
                image_url, merchant_name, description,
                start_date, end_date, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now', '+1 year'), datetime('now'))
        `);

        merchantLocations.forEach(merchant => {
            insertStmt.run(
                merchant.location_name,
                merchant.location_lat,
                merchant.location_lng,
                merchant.badge_icon,
                merchant.priority_level,
                merchant.image_url,
                merchant.merchant_name,
                merchant.description
            );
            console.log(`  ✅ 添加商家: ${merchant.merchant_name} (${merchant.location_name})`);
        });

        console.log(`🎉 成功生成${merchantLocations.length}条模拟商家推广数据!`);

    } catch (error) {
        console.error('❌ 生成商家数据失败:', error);
        throw error;
    } finally {
        db.close();
    }
}

// 如果直接运行此脚本
if (require.main === module) {
    seedMerchantData();
}

module.exports = { seedMerchantData };
