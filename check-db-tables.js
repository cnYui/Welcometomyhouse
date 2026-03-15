const Database = require('better-sqlite3');
const db = new Database('./src/backend/database/myhouse.db');

const tables = db.prepare(`SELECT name FROM sqlite_master WHERE type='table'`).all();
console.log('数据库表:', tables.map(t => t.name).join(', '));

// 检查 image_descriptions 表
const hasImageDesc = tables.find(t => t.name === 'image_descriptions');
if (hasImageDesc) {
    console.log('\n✅ image_descriptions 表存在');
} else {
    console.log('\n❌ image_descriptions 表不存在');
}

// 检查 conversation_sparks 表
const hasSparks = tables.find(t => t.name === 'conversation_sparks');
if (hasSparks) {
    console.log('✅ conversation_sparks 表存在');
} else {
    console.log('❌ conversation_sparks 表不存在');
}

// 检查 journeys 表的 city 字段
const journeysInfo = db.prepare(`PRAGMA table_info(journeys)`).all();
const hasCityField = journeysInfo.find(col => col.name === 'city');
if (hasCityField) {
    console.log('✅ journeys 表有 city 字段');
} else {
    console.log('❌ journeys 表没有 city 字段');
}

db.close();
