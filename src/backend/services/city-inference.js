const axios = require('axios');

// 高德地图 API 配置
const AMAP_KEY = process.env.AMAP_API_KEY || process.env.AMAP_KEY;
const AMAP_WEB_SERVICE_KEY = process.env.AMAP_WEB_SERVICE_KEY || AMAP_KEY;

// 城市缓存（避免重复调用）
const cityCache = new Map();

/**
 * 从地点名称推断城市
 * @param {string} locationName - 地点名称（如"南京-夫子庙"、"夫子庙"、"南京市玄武区"）
 * @returns {Promise<string|null>} - 城市名称（如"南京"）
 */
async function inferCityFromLocation(locationName) {
    try {
        if (!locationName) {
            return null;
        }
        
        console.log(`🔍 推断城市: ${locationName}`);
        
        // 检查缓存
        if (cityCache.has(locationName)) {
            const cached = cityCache.get(locationName);
            console.log(`✅ 使用缓存: ${cached}`);
            return cached;
        }
        
        // 方法1：从 location_name 直接提取（格式：城市-景点）
        if (locationName.includes('-')) {
            const parts = locationName.split('-');
            const city = parts[0].trim();
            
            // 验证是否是有效的城市名
            if (isValidCityName(city)) {
                console.log(`✅ 从格式提取城市: ${city}`);
                cityCache.set(locationName, city);
                return city;
            }
        }
        
        // 方法2：使用高德地图 Geocoding API
        if (AMAP_WEB_SERVICE_KEY) {
            const city = await geocodeLocation(locationName);
            if (city) {
                console.log(`✅ 从高德地图获取城市: ${city}`);
                cityCache.set(locationName, city);
                return city;
            }
        }
        
        // 方法3：使用简单的关键词匹配
        const city = matchCityKeywords(locationName);
        if (city) {
            console.log(`✅ 从关键词匹配城市: ${city}`);
            cityCache.set(locationName, city);
            return city;
        }
        
        console.warn(`⚠️ 无法推断城市: ${locationName}`);
        return null;
        
    } catch (error) {
        console.error('❌ 推断城市失败:', error);
        return null;
    }
}

/**
 * 使用高德地图 Geocoding API 获取城市
 * @param {string} address - 地址或地点名称
 * @returns {Promise<string|null>} - 城市名称
 */
async function geocodeLocation(address) {
    try {
        const response = await axios.get('https://restapi.amap.com/v3/geocode/geo', {
            params: {
                key: AMAP_WEB_SERVICE_KEY,
                address: address,
                city: '' // 不限制城市范围
            },
            timeout: 5000
        });
        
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

/**
 * 验证是否是有效的城市名
 * @param {string} cityName - 城市名称
 * @returns {boolean}
 */
function isValidCityName(cityName) {
    // 常见城市列表（可以扩展）
    const commonCities = [
        '北京', '上海', '广州', '深圳', '杭州', '南京', '苏州', '成都', '重庆', '武汉',
        '西安', '天津', '青岛', '大连', '厦门', '宁波', '长沙', '郑州', '济南', '哈尔滨',
        '沈阳', '福州', '石家庄', '合肥', '南昌', '长春', '太原', '昆明', '贵阳', '南宁',
        '兰州', '乌鲁木齐', '拉萨', '银川', '西宁', '呼和浩特', '海口', '三亚'
    ];
    
    return commonCities.includes(cityName);
}

/**
 * 使用关键词匹配城市
 * @param {string} locationName - 地点名称
 * @returns {string|null} - 城市名称
 */
function matchCityKeywords(locationName) {
    // 城市关键词映射
    const cityKeywords = {
        '北京': ['天安门', '故宫', '长城', '颐和园', '天坛', '鸟巢', '水立方'],
        '上海': ['外滩', '东方明珠', '南京路', '豫园', '迪士尼', '陆家嘴'],
        '南京': ['夫子庙', '中山陵', '玄武湖', '总统府', '秦淮河', '明孝陵'],
        '杭州': ['西湖', '灵隐寺', '雷峰塔', '断桥', '三潭印月', '宋城'],
        '苏州': ['拙政园', '虎丘', '寒山寺', '狮子林', '留园', '周庄'],
        '西安': ['兵马俑', '大雁塔', '钟楼', '鼓楼', '华清池', '城墙'],
        '成都': ['宽窄巷子', '锦里', '武侯祠', '杜甫草堂', '熊猫基地', '春熙路'],
        '重庆': ['洪崖洞', '解放碑', '磁器口', '长江索道', '武隆', '大足石刻'],
        '广州': ['广州塔', '珠江', '陈家祠', '沙面', '长隆', '白云山'],
        '深圳': ['世界之窗', '欢乐谷', '东部华侨城', '大梅沙', '莲花山'],
        '厦门': ['鼓浪屿', '南普陀寺', '曾厝垵', '环岛路', '中山路'],
        '青岛': ['栈桥', '八大关', '崂山', '五四广场', '啤酒博物馆'],
        '大连': ['星海广场', '老虎滩', '金石滩', '棒棰岛', '俄罗斯风情街'],
        '武汉': ['黄鹤楼', '东湖', '武汉大学', '户部巷', '长江大桥'],
        '长沙': ['橘子洲', '岳麓山', '太平街', '天心阁', '马王堆']
    };
    
    // 遍历城市关键词
    for (const [city, keywords] of Object.entries(cityKeywords)) {
        for (const keyword of keywords) {
            if (locationName.includes(keyword)) {
                return city;
            }
        }
    }
    
    // 检查是否直接包含城市名
    for (const city of Object.keys(cityKeywords)) {
        if (locationName.includes(city)) {
            return city;
        }
    }
    
    return null;
}

/**
 * 批量推断城市
 * @param {Array<string>} locationNames - 地点名称数组
 * @returns {Promise<Map<string, string>>} - 地点名称到城市的映射
 */
async function batchInferCities(locationNames) {
    const results = new Map();
    
    for (const locationName of locationNames) {
        const city = await inferCityFromLocation(locationName);
        if (city) {
            results.set(locationName, city);
        }
    }
    
    return results;
}

/**
 * 清除缓存
 */
function clearCache() {
    cityCache.clear();
    console.log('✅ 城市缓存已清除');
}

/**
 * 获取缓存统计
 */
function getCacheStats() {
    return {
        size: cityCache.size,
        entries: Array.from(cityCache.entries())
    };
}

module.exports = {
    inferCityFromLocation,
    batchInferCities,
    clearCache,
    getCacheStats
};
