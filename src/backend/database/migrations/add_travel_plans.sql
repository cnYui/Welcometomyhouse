-- 旅行计划表
CREATE TABLE IF NOT EXISTS travel_plans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    destination TEXT NOT NULL,
    travel_mode TEXT NOT NULL,
    estimated_days INTEGER NOT NULL,
    daily_plans TEXT NOT NULL,
    plan_status TEXT DEFAULT 'active',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    completed_at DATETIME,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 旅行进度表
CREATE TABLE IF NOT EXISTS travel_progress (
    user_id INTEGER PRIMARY KEY,
    plan_id INTEGER NOT NULL,
    current_day INTEGER NOT NULL,
    step_index INTEGER NOT NULL,
    progress_status TEXT NOT NULL,
    location TEXT NOT NULL,
    remaining_seconds INTEGER DEFAULT 0,
    last_update DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (plan_id) REFERENCES travel_plans(id)
);
