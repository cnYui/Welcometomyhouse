-- 添加预计完成时间字段到 travel_progress 表
-- 这个字段用于后端自动计时，即使前端关闭也能继续推进

ALTER TABLE travel_progress ADD COLUMN expected_complete_time DATETIME;

-- 说明：
-- expected_complete_time: 当前景点预计完成的时间戳
-- 格式：ISO 8601 (例如: "2026-03-06T12:30:00.000Z")
-- 用途：后端根据这个时间自动判断是否需要推进到下一个景点
