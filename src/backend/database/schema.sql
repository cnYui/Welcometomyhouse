-- 用户表
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    nickname TEXT NOT NULL,
    avatar TEXT,
    bio TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 行程记录表
CREATE TABLE IF NOT EXISTS journeys (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    location_name TEXT NOT NULL,
    location_lat REAL NOT NULL,
    location_lng REAL NOT NULL,
    image_url TEXT,
    description TEXT,
    mood TEXT,
    mood_detail TEXT,
    visit_time DATETIME NOT NULL,
    is_public INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 大片记录表
CREATE TABLE IF NOT EXISTS movies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    journey_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    movie_name TEXT NOT NULL,
    movie_style TEXT,
    original_image TEXT NOT NULL,
    generated_image TEXT NOT NULL,
    subtitle TEXT,
    audio_url TEXT,
    voice_emotion TEXT,
    is_favorite INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (journey_id) REFERENCES journeys(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 评论表
CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    journey_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (journey_id) REFERENCES journeys(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 好友关系表
CREATE TABLE IF NOT EXISTS friendships (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    friend_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (friend_id) REFERENCES users(id),
    UNIQUE(user_id, friend_id)
);

-- 商家付费推广表
CREATE TABLE IF NOT EXISTS merchant_promotions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    location_name TEXT NOT NULL,
    location_lat REAL NOT NULL,
    location_lng REAL NOT NULL,
    badge_icon TEXT,
    priority_level INTEGER DEFAULT 1,
    start_date DATETIME,
    end_date DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_journeys_user_id ON journeys(user_id);
CREATE INDEX IF NOT EXISTS idx_journeys_is_public ON journeys(is_public);
CREATE INDEX IF NOT EXISTS idx_journeys_visit_time ON journeys(visit_time);
CREATE INDEX IF NOT EXISTS idx_movies_user_id ON movies(user_id);
CREATE INDEX IF NOT EXISTS idx_movies_journey_id ON movies(journey_id);
CREATE INDEX IF NOT EXISTS idx_comments_journey_id ON comments(journey_id);
CREATE INDEX IF NOT EXISTS idx_friendships_user_id ON friendships(user_id);

-- 分身状态表
CREATE TABLE IF NOT EXISTS agent_status (
    user_id INTEGER PRIMARY KEY,
    location_name TEXT,
    is_traveling INTEGER DEFAULT 0,
    last_update DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 分身旅行日记表
CREATE TABLE IF NOT EXISTS agent_diaries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    location_name TEXT NOT NULL,
    location_lat REAL NOT NULL,
    location_lng REAL NOT NULL,
    content TEXT NOT NULL,
    weather TEXT,
    mood TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 创建分身相关索引
CREATE INDEX IF NOT EXISTS idx_agent_diaries_user_id ON agent_diaries(user_id);
CREATE INDEX IF NOT EXISTS idx_agent_diaries_created_at ON agent_diaries(created_at);

-- 默认用户已移除（2026-03-07）
-- 注释原因：只保留真实用户数据，不再创建默认用户
-- INSERT OR IGNORE INTO users (id, username, nickname, avatar, bio) VALUES 
-- (1, 'default_user', '旅行者', 'https://api.dicebear.com/7.x/avataaars/svg?seed=default', '记录生活,活成电影');
