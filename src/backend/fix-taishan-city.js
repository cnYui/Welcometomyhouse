const Database = require('better-sqlite3');
const path = require('path');
const axios = require('axios');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const DB_PATH = path.join(__dirname, 'database/myhouse.db');
const AMAP_WEB_SERVICE_KEY = process.env.AMAP_WEB_SERVICE_KEY || process.env.AMAP_API_KEY;

console.log('\n🔧 修复泰山风景名胜区的城市字段\n');
console.log(`高德地图 API Key: ${AMAP_WEB_SERVICE_KEY ? '已配置' : '未配置'}\n`);

async function geocodeLocation(address) {
    try {
        console.log(`📍 调用高德地图 API: ${address}`);
        
        const response = await axios.get('https://restapi.amap.com/v3/geocode/geo', {
            params: {
                key: AMAP_WEB_SERVICE_KEY,
                address: address,
                city: '' // 不限制城市范围
            },
            timeout: 5000
        });
        
        console.log(`📥 API 响应:`, JSON.stringify(response.data, null, 2));
        
        if (response.data.status === '1' && response.data.geocodes && response.data.geocodes.length > 0) {
            const geocode = response.data.geocodes[0];
            
            // 优先使用 city，如果是直辖市则使用 province
            let city = geocode.city;
            
            // 处理直辖市（city 为空数组）
            if (!city || city === '[]' || city.length === 0) {
                city = geocode.province;
            }
            
            // 移除"市"后缀
            if (typeof city === 'string') {
                city = city.replace(/市$/, '');
                return city;
            }
        }
        
        return null;
        
    } catch (error) {
        console.error('❌ 高德地图 API 调用失败:', error.message);
        return null;
    }
}

async function fixTaishanCity() {
    const db = new Database(DB_PATH);
    
    // 查找泰山记录
    const journey = db.prepare(`
        SELECT id, location_name, city 
        FROM journeys 
        WHERE location_name LIKE '%泰山%'
    `).get();
    
    if (!journey) {
        console.log('❌ 未找到泰山相关记录');
        db.close();
        return;
    }
    
    console.log(`找到记录: ID ${journey.id}, location_name: ${journey.location_name}, city: ${journey.city || '(NULL)'}\n`);
    
    // 使用高德地图 API 获取城市
    const city = await geocodeLocation(journey.location_name);
    
    if (city) {
        // 更新数据库
        db.prepare('UPDATE journeys SET city = ? WHERE id = ?').run(city, journey.id);
        console.log(`\n✅ 更新成功: ${city}`);
    } else {
        // 如果 API 失败，手动设置为"泰安"（泰山所在城市）
        console.log(`\n⚠️ API 调用失败，手动设置城市为"泰安"`);
        db.prepare('UPDATE journeys SET city = ? WHERE id = ?').run('泰安', journey.id);
        console.log(`✅ 手动更新成功: 泰安`);
    }
    
    db.close();
}

fixTaishanCity().catch(error => {
    console.error('❌ 修复失败:', error);
    process.exit(1);
});
