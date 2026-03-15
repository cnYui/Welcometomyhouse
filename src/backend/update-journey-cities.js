const Database = require('better-sqlite3');
const path = require('path');
const { inferCityFromLocation } = require('./services/city-inference');
const { getCityFromAttraction } = require('./database/city-attractions-map');

const DB_PATH = path.join(__dirname, 'database/myhouse.db');

async function updateJourneyCities() {
    const db = new Database(DB_PATH);
    
    console.log('\n🏙️ ========== 批量更新 journey 的 city 字段 ==========\n');
    
    // 查询所有 city 为 NULL 的记录
    const journeys = db.prepare(`
        SELECT id, location_name, city 
        FROM journeys 
        WHERE city IS NULL OR city = ''
    `).all();
    
    console.log(`📊 找到 ${journeys.length} 条需要更新的记录\n`);
    
    let successCount = 0;
    let failCount = 0;
    
    for (const journey of journeys) {
        console.log(`\n处理 ID ${journey.id}: ${journey.location_name}`);
        
        try {
            // 方法1：使用关键词匹配
            let city = getCityFromAttraction(journey.location_name);
            
            // 方法2：使用高德地图 API
            if (!city) {
                city = await inferCityFromLocation(journey.location_name);
            }
            
            if (city) {
                // 更新数据库
                db.prepare('UPDATE journeys SET city = ? WHERE id = ?').run(city, journey.id);
                console.log(`  ✅ 更新成功: ${city}`);
                successCount++;
            } else {
                console.log(`  ⚠️ 无法推断城市`);
                failCount++;
            }
            
            // 避免API调用过快
            await new Promise(resolve => setTimeout(resolve, 200));
            
        } catch (error) {
            console.error(`  ❌ 更新失败:`, error.message);
            failCount++;
        }
    }
    
    db.close();
    
    console.log(`\n========== 更新完成 ==========`);
    console.log(`✅ 成功: ${successCount} 条`);
    console.log(`❌ 失败: ${failCount} 条`);
    console.log(`📊 总计: ${journeys.length} 条\n`);
}

// 运行更新
updateJourneyCities().catch(error => {
    console.error('❌ 批量更新失败:', error);
    process.exit(1);
});
