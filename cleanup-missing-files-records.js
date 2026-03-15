const Database = require('./src/backend/node_modules/better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, 'src/backend/database/myhouse.db');
const UPLOAD_DIR = path.join(__dirname, 'src/backend/uploads');
const db = new Database(DB_PATH);

console.log('='.repeat(80));
console.log('清理引用了不存在文件的数据库记录');
console.log('='.repeat(80));

let totalDeleted = {
    journeys: 0,
    movies: 0
};

// 检查journeys表
console.log('\n检查journeys表...');
const journeys = db.prepare('SELECT id, user_id, title, image_url FROM journeys WHERE image_url IS NOT NULL').all();

journeys.forEach(journey => {
    const filename = journey.image_url.replace('/uploads/', '');
    const filePath = path.join(UPLOAD_DIR, filename);
    
    if (!fs.existsSync(filePath)) {
        console.log(`❌ 文件不存在: ${filename}`);
        console.log(`   行程ID: ${journey.id}, 用户: ${journey.user_id}, 标题: ${journey.title}`);
        
        // 先删除关联的comments
        const commentsDeleted = db.prepare('DELETE FROM comments WHERE journey_id = ?').run(journey.id);
        if (commentsDeleted.changes > 0) {
            console.log(`   删除关联评论: ${commentsDeleted.changes} 条`);
        }
        
        // 再删除关联的movies
        const moviesDeleted = db.prepare('DELETE FROM movies WHERE journey_id = ?').run(journey.id);
        if (moviesDeleted.changes > 0) {
            console.log(`   删除关联电影: ${moviesDeleted.changes} 条`);
        }
        
        // 最后删除该记录
        db.prepare('DELETE FROM journeys WHERE id = ?').run(journey.id);
        totalDeleted.journeys++;
        console.log(`   ✅ 已删除记录`);
    }
});

// 检查movies表
console.log('\n检查movies表...');
const movies = db.prepare('SELECT id, user_id, movie_name, original_image, generated_image, audio_url FROM movies').all();

movies.forEach(movie => {
    let shouldDelete = false;
    let missingFiles = [];
    
    // 检查original_image
    if (movie.original_image) {
        const filename = movie.original_image.replace('/uploads/', '');
        const filePath = path.join(UPLOAD_DIR, filename);
        if (!fs.existsSync(filePath)) {
            missingFiles.push(filename);
            shouldDelete = true;
        }
    }
    
    // 检查generated_image
    if (movie.generated_image) {
        const filename = movie.generated_image.replace('/uploads/', '');
        const filePath = path.join(UPLOAD_DIR, filename);
        if (!fs.existsSync(filePath)) {
            missingFiles.push(filename);
            shouldDelete = true;
        }
    }
    
    // 检查audio_url
    if (movie.audio_url) {
        const filename = movie.audio_url.replace('/uploads/', '');
        const filePath = path.join(UPLOAD_DIR, filename);
        if (!fs.existsSync(filePath)) {
            missingFiles.push(filename);
            shouldDelete = true;
        }
    }
    
    if (shouldDelete) {
        console.log(`❌ 文件不存在: ${missingFiles.join(', ')}`);
        console.log(`   电影ID: ${movie.id}, 用户: ${movie.user_id}, 名称: ${movie.movie_name}`);
        
        // 删除该记录
        db.prepare('DELETE FROM movies WHERE id = ?').run(movie.id);
        totalDeleted.movies++;
        console.log(`   ✅ 已删除记录`);
    }
});

console.log('\n' + '='.repeat(80));
console.log('清理完成');
console.log('='.repeat(80));
console.log(`✅ 删除journeys记录: ${totalDeleted.journeys} 条`);
console.log(`✅ 删除movies记录: ${totalDeleted.movies} 条`);

db.close();
