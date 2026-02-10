const Database = require('better-sqlite3');
const path = require('path');
const { getCityFromAttraction, getCityAttractions, getDefaultCities } = require('./city-attractions-map');

/**
 * 生成模拟好友数据
 * 根据用户现有记录的城市,生成相关的好友记录
 */
function seedMockFriendData() {
    const dbPath = path.join(__dirname, 'myhouse.db');
    const db = new Database(dbPath);

    console.log('🌟 开始生成模拟好友数据...');

    try {
        // 1. 创建模拟好友用户
        const mockFriends = [
            { id: 2, username: 'friend_lihua', nickname: '李华', avatar: '👨' },
            { id: 3, username: 'friend_xiaoming', nickname: '小明', avatar: '👦' },
            { id: 4, username: 'friend_meimei', nickname: '美美', avatar: '👧' },
            { id: 5, username: 'friend_xiaogang', nickname: '小刚', avatar: '🧑' },
            { id: 6, username: 'friend_lili', nickname: '丽丽', avatar: '👩' }
        ];

        mockFriends.forEach(friend => {
            const existingUser = db.prepare('SELECT id FROM users WHERE id = ?').get(friend.id);
            if (!existingUser) {
                db.prepare(`
                    INSERT INTO users (id, username, nickname, avatar, created_at)
                    VALUES (?, ?, ?, ?, datetime('now'))
                `).run(friend.id, friend.username, friend.nickname, friend.avatar);
                console.log(`✅ 创建好友: ${friend.nickname}`);
            }
        });

        // 2. 获取默认用户(ID=1)的所有记录
        const userJourneys = db.prepare('SELECT * FROM journeys WHERE user_id = 1').all();
        
        console.log(`📍 找到${userJourneys.length}条用户记录`);

        // 3. 使用智能城市识别系统提取用户去过的城市
        const userCities = new Set();
        // 模拟好友只使用正向心情（传播正能量）
        const moods = ['开心', '兴奋', '平静', '感动', '期待', '放松', '幸福'];
        
        userJourneys.forEach(journey => {
            const city = getCityFromAttraction(journey.location_name);
            if (city) {
                userCities.add(city);
                console.log(`  ${journey.location_name} → ${city}`);
            } else {
                console.log(`  ${journey.location_name} → 未识别城市`);
            }
        });

        console.log(`🌆 用户去过的城市:`, Array.from(userCities));

        // 4. 如果用户没有记录或识别不到城市，使用默认城市
        let citiesToGenerate = Array.from(userCities);
        if (citiesToGenerate.length === 0) {
            citiesToGenerate = getDefaultCities();
            console.log(`📍 使用默认城市:`, citiesToGenerate);
        }

        // 4. 首先生成带素材库图片的模拟记录
        console.log('📸 使用素材库图片生成带图模拟记录...');
        
        // 心情感想模板（根据不同心情生成对应描述）
        // 模拟好友只使用正向心情模板
        const moodTemplates = {
            '开心': ['度过了美好的时光', '心情特别愉快', '感到很开心', '今天真是好心情'],
            '兴奋': ['太激动了，终于来了', '兴奋得不得了', '超级期待这一刻', '心情无比兴奋'],
            '平静': ['感到内心平和', '这里很宁静', '享受这份宁静', '心情平静如水'],
            '感动': ['内心很感动', '被深深打动了', '感动得想哭', '心里暖暖的'],
            '期待': ['充满期待', '好期待下次再来', '迫不及待想看到', '满怀期待'],
            '放松': ['终于放松下来了', '感到很放松', '卸下了压力', '轻松自在'],
            '幸福': ['幸福感满满', '感到很幸福', '这就是幸福吧', '幸福的时刻']
        };
        
        const materialLibrary = [
            { filename: 'shanghai-oriental-pearl.jpg', city: '上海', location: '东方明珠', lat: 31.239663, lng: 121.499809, icon: '🗼', desc: '上海的标志性建筑，夜景璀璨' },
            { filename: 'beijing-gugong.jpg', city: '北京', location: '故宫', lat: 39.916345, lng: 116.397155, icon: '🏛️', desc: '中国古代宫殿建筑之精华' },
            { filename: 'nanjing-qinhuai.jpg', city: '南京', location: '秦淮河', lat: 32.044421, lng: 118.792493, icon: '🌊', desc: '夜游秦淮，灯火阑珊' },
            { filename: 'shandong-taishan.png', city: '泰安', location: '泰山', lat: 36.254539, lng: 117.101509, icon: '⛰️', desc: '五岳之首，壮丽雄伟' },
            { filename: 'guangzhou-tower.jpg', city: '广州', location: '广州塔', lat: 23.109775, lng: 113.319455, icon: '🗼', desc: '小蛮腰，广州新地标' },
            { filename: 'hangzhou-xihu.jpg', city: '杭州', location: '西湖', lat: 30.259244, lng: 120.153576, icon: '🏞️', desc: '江南美景，如诗如画' },
            { filename: 'xizang-potala.jpg', city: '拉萨', location: '布达拉宫', lat: 29.658116, lng: 91.117107, icon: '🕌', desc: '雪域圣殿，藏传佛教圣地' },
            { filename: 'changsha-fendian.jpg', city: '长沙', location: '公交新村粉店', lat: 28.227434, lng: 112.938814, icon: '🍜', desc: '长沙米粉的经典味道' },
            { filename: 'changsha-library.jpg', city: '长沙', location: '长沙图书馆', lat: 28.228209, lng: 112.938814, icon: '📚', desc: '知识的海洋，安静的阅读时光' },
            { filename: 'changsha-pozi.jpg', city: '长沙', location: '坡子街', lat: 28.197184, lng: 112.982279, icon: '🛍️', desc: '长沙最热闹的商业街' },
            { filename: 'changsha-juzizhou.jpg', city: '长沙', location: '橘子洲头', lat: 28.202828, lng: 112.961813, icon: '🍊', desc: '独立寒秋，湘江北去' }
        ];

        // 5. 为每个城市生成好友记录
        const mockJourneys = [];
        
        // 5.1 优先生成带图片的模拟记录（使用素材库）
        materialLibrary.forEach((material, index) => {
            // 为每张素材图片生成一条记录
            const friendIndex = index % mockFriends.length; // 循环分配给不同好友
            const friend = mockFriends[friendIndex];
            
            // 随机选择心情
            const mood = moods[Math.floor(Math.random() * moods.length)];
            
            // 生成较早的日期（让带图的记录排在前面）
            const daysAgo = 10 + Math.floor(Math.random() * 30); // 10-40天前
            const visitDate = new Date();
            visitDate.setDate(visitDate.getDate() - daysAgo);
            const visitTime = visitDate.toISOString().slice(0, 19).replace('T', ' ');
            
            const imageUrl = `/uploads/${material.filename}`;
            
            // 根据心情生成匹配的感想
            const moodDetailTemplates = moodTemplates[mood] || moodTemplates['开心'];
            const moodDetailTemplate = moodDetailTemplates[Math.floor(Math.random() * moodDetailTemplates.length)];
            const moodDetail = `在${material.location}${moodDetailTemplate}，${material.desc}`;
            
            const materialJourney = {
                user_id: friend.id,
                title: `${material.icon} ${material.city}${material.location}打卡`,
                location_name: material.location,
                location_lat: material.lat,
                location_lng: material.lng,
                image_url: imageUrl,
                description: `${material.icon} ${material.desc}`,
                mood: mood,
                mood_detail: moodDetail,
                visit_time: visitTime,
                is_public: 1
            };
            
            mockJourneys.push(materialJourney);
        });
        
        console.log(`✅ 生成${materialLibrary.length}条带图片的模拟记录`);
        
        citiesToGenerate.forEach(city => {
            const attractions = getCityAttractions(city);
            
            if (attractions.length === 0) {
                console.log(`⚠️ 城市 ${city} 没有景点数据`);
                return;
            }
            
            attractions.forEach(attraction => {
                // 随机选择一个好友
                const friendIndex = Math.floor(Math.random() * mockFriends.length);
                const friend = mockFriends[friendIndex];
                
                // 随机选择心情
                const mood = moods[Math.floor(Math.random() * moods.length)];
                
                // 生成随机日期（最近3个月内）
                const daysAgo = Math.floor(Math.random() * 90);
                const visitDate = new Date();
                visitDate.setDate(visitDate.getDate() - daysAgo);
                const visitTime = visitDate.toISOString().slice(0, 19).replace('T', ' ');

                // 根据心情生成匹配的感想
                const moodDetailTemplates = moodTemplates[mood] || moodTemplates['开心'];
                const moodDetailTemplate = moodDetailTemplates[Math.floor(Math.random() * moodDetailTemplates.length)];
                const generatedMoodDetail = `在${attraction.name}${moodDetailTemplate}，${attraction.desc}`;

                const mockJourney = {
                    user_id: friend.id,
                    title: `${attraction.icon || '📍'} ${city}${attraction.name}打卡`,
                    location_name: attraction.name,
                    location_lat: attraction.lat,
                    location_lng: attraction.lng,
                    description: `${attraction.icon || '📍'} ${attraction.desc}`,
                    mood: mood,
                    mood_detail: generatedMoodDetail,
                    visit_time: visitTime,
                    is_public: 1
                };

                mockJourneys.push(mockJourney);
            });
        });

        // 5.2 如果用户记录少于3条，添加一些固定的热门地点共同记录
        if (userJourneys.length < 3) {
            console.log('📍 用户记录较少，添加固定热门地点共同记录...');
            
            const popularLocations = [
                { location: '明孝陵景区', lat: 32.063465, lng: 118.848808, city: '南京' },
                { location: '橘子洲头', lat: 28.202828, lng: 112.961813, city: '长沙' },
                { location: '老门东', lat: 32.038524, lng: 118.799034, city: '南京' }
            ];
            
            popularLocations.forEach((loc, index) => {
                const friendsCount = (index % 3) + 2; // 2, 3, 4位好友
                const shuffledFriends = [...mockFriends].sort(() => Math.random() - 0.5);
                const selectedFriends = shuffledFriends.slice(0, friendsCount);
                
                selectedFriends.forEach(friend => {
                    const mood = moods[Math.floor(Math.random() * moods.length)];
                    const daysAgo = 20 + Math.floor(Math.random() * 60);
                    const visitDate = new Date();
                    visitDate.setDate(visitDate.getDate() - daysAgo);
                    const visitTime = visitDate.toISOString().slice(0, 19).replace('T', ' ');
                    
                    const moodDetailTemplates = moodTemplates[mood] || moodTemplates['开心'];
                    const moodDetailTemplate = moodDetailTemplates[Math.floor(Math.random() * moodDetailTemplates.length)];
                    
                    mockJourneys.push({
                        user_id: friend.id,
                        title: `${loc.city}${loc.location}之旅`,
                        location_name: loc.location,
                        location_lat: loc.lat,
                        location_lng: loc.lng,
                        description: `来${loc.location}打卡啦！`,
                        mood: mood,
                        mood_detail: `在${loc.location}${moodDetailTemplate}`,
                        visit_time: visitTime,
                        is_public: 1
                    });
                });
            });
            
            console.log('✅ 为3个热门地点生成了共同记录');
        }
        
        // 5.3 为用户已有的地点生成"共同地点"数据
        // 从用户记录中选择最多4个地点，生成好友在相同地点的记录
        console.log('📍 为用户地点生成共同记录...');
        
        const userLocationsToMatch = userJourneys.slice(0, 4); // 最多4个
        
        userLocationsToMatch.forEach((userJourney, locationIndex) => {
            // 为每个地点生成不同数量的好友记录（1-5个好友）
            const friendsCount = (locationIndex % 5) + 1; // 1, 2, 3, 4, 5 循环
            
            // 打乱好友数组顺序
            const shuffledFriends = [...mockFriends].sort(() => Math.random() - 0.5);
            
            // 选择前friendsCount个好友（确保不重复）
            const selectedFriends = shuffledFriends.slice(0, friendsCount);
            
            selectedFriends.forEach(friend => {
                // 随机选择心情
                const mood = moods[Math.floor(Math.random() * moods.length)];
                
                // 生成不同的日期
                const daysAgo = Math.floor(Math.random() * 180); // 半年内
                const visitDate = new Date();
                visitDate.setDate(visitDate.getDate() - daysAgo);
                const visitTime = visitDate.toISOString().slice(0, 19).replace('T', ' ');
                
                // 识别城市
                const city = getCityFromAttraction(userJourney.location_name);
                const cityPrefix = city ? city : '';
                
                // 根据心情生成匹配的感想
                const moodDetailTemplates = moodTemplates[mood] || moodTemplates['开心'];
                const moodDetailTemplate = moodDetailTemplates[Math.floor(Math.random() * moodDetailTemplates.length)];
                const commonMoodDetail = `和朋友一起来${userJourney.location_name}，${moodDetailTemplate}`;
                
                const commonJourney = {
                    user_id: friend.id,
                    title: `${cityPrefix}${userJourney.location_name}之旅`,
                    location_name: userJourney.location_name,
                    location_lat: userJourney.location_lat,
                    location_lng: userJourney.location_lng,
                    description: `也来${userJourney.location_name}打卡啦！`,
                    mood: mood,
                    mood_detail: commonMoodDetail,
                    visit_time: visitTime,
                    is_public: 1
                };
                
                mockJourneys.push(commonJourney);
            });
        });
        
        console.log(`✅ 为${userLocationsToMatch.length}个用户地点生成了共同记录`);

        // 6. 插入模拟记录到数据库
        const insertStmt = db.prepare(`
            INSERT INTO journeys (
                user_id, title, location_name, location_lat, location_lng,
                image_url, description, mood, mood_detail, visit_time, is_public, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
        `);

        let insertedCount = 0;
        let withImageCount = 0;
        
        mockJourneys.forEach(journey => {
            // 检查是否已存在相同记录
            const existing = db.prepare(`
                SELECT id FROM journeys 
                WHERE user_id = ? AND location_name = ? AND visit_time = ?
            `).get(journey.user_id, journey.location_name, journey.visit_time);

            if (!existing) {
                insertStmt.run(
                    journey.user_id,
                    journey.title,
                    journey.location_name,
                    journey.location_lat,
                    journey.location_lng,
                    journey.image_url || null,
                    journey.description,
                    journey.mood,
                    journey.mood_detail,
                    journey.visit_time,
                    journey.is_public
                );
                insertedCount++;
                if (journey.image_url) {
                    withImageCount++;
                }
            }
        });

        console.log(`✅ 成功生成${insertedCount}条模拟好友记录（其中${withImageCount}条带图片）`);
        console.log('🎉 模拟好友数据生成完成!');

    } catch (error) {
        console.error('❌ 生成模拟数据失败:', error);
        throw error;
    } finally {
        db.close();
    }
}

// 如果直接运行此脚本
if (require.main === module) {
    seedMockFriendData();
}

module.exports = { seedMockFriendData };
