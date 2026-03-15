-- 用户记忆表
CREATE TABLE IF NOT EXISTS user_memories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 旅行日记表
CREATE TABLE IF NOT EXISTS travel_diaries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    plan_id INTEGER,
    day INTEGER,
    destination TEXT NOT NULL,
    content TEXT NOT NULL,
    visited_places TEXT,
    image_url TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (plan_id) REFERENCES travel_plans(id)
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_user_memories_user_id ON user_memories(user_id);
CREATE INDEX IF NOT EXISTS idx_user_memories_category ON user_memories(category);
CREATE INDEX IF NOT EXISTS idx_travel_diaries_user_id ON travel_diaries(user_id);
CREATE INDEX IF NOT EXISTS idx_travel_diaries_plan_id ON travel_diaries(plan_id);
CREATE INDEX IF NOT EXISTS idx_travel_diaries_created_at ON travel_diaries(created_at);
