const Database = require('./src/backend/node_modules/better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, 'src/backend/database/myhouse.db');
const UPLOAD_DIR = path.join(__dirname, 'src/backend/uploads');
const db = new Database(DB_PATH);

console.log('='.repeat(80));
console.log('检查未使用的图片文件');
console.log('='.repeat(80));

// 获取数据库中所有的图片路径
const dbImages = new Set();

// journeys表
const journeyImages = db.prepare('SELECT image_url FROM journeys WHERE image_url IS NOT NULL').all();
journeyImages.forEach(row => {
    if (row.image_url) {
        dbImages.add(row.image_url.replace('/uploads/', ''));
    }
});

// movies表 - original_image和generated_image
const movieOriginalImages = db.prepare('SELECT original_image FROM movies WHERE original_image IS NOT NULL').all();
movieOriginalImages.forEach(row => {
    if (row.original_image) {
        dbImages.add(row.original_image.replace('/uploads/', ''));
    }
});

const movieGeneratedImages = db.prepare('SELECT generated_image FROM movies WHERE generated_image IS NOT NULL').all();
movieGeneratedImages.forEach(row => {
    if (row.generated_image) {
        dbImages.add(row.generated_image.replace('/uploads/', ''));
    }
});

// movies表 - audio_url
const movieAudios = db.prepare('SELECT audio_url FROM movies WHERE audio_url IS NOT NULL').all();
movieAudios.forEach(row => {
    if (row.audio_url) {
        dbImages.add(row.audio_url.replace('/uploads/', ''));
    }
});

console.log(`\n数据库中引用的图片数: ${dbImages.size}\n`);

// 获取uploads目录中的所有文件（图片和音频）
const uploadFiles = fs.readdirSync(UPLOAD_DIR).filter(file => {
    const ext = path.extname(file).toLowerCase();
    return ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.mp3', '.wav', '.ogg'].includes(ext);
});

console.log(`uploads目录中的文件数（图片+音频）: ${uploadFiles.length}\n`);

// 找出未被数据库引用的文件
const unusedFiles = uploadFiles.filter(file => !dbImages.has(file));

if (unusedFiles.length > 0) {
    console.log(`\n❌ 发现 ${unusedFiles.length} 个未使用的文件:\n`);
    unusedFiles.forEach((file, index) => {
        const filePath = path.join(UPLOAD_DIR, file);
        const stats = fs.statSync(filePath);
        const sizeMB = (stats.size / 1024 / 1024).toFixed(2);
        console.log(`${index + 1}. ${file} (${sizeMB} MB)`);
    });
    
    const totalSize = unusedFiles.reduce((sum, file) => {
        const filePath = path.join(UPLOAD_DIR, file);
        return sum + fs.statSync(filePath).size;
    }, 0);
    console.log(`\n总大小: ${(totalSize / 1024 / 1024).toFixed(2)} MB`);
} else {
    console.log('\n✅ 所有文件都在数据库中被引用');
}

// 找出数据库中引用但文件不存在的
const missingFiles = [];
dbImages.forEach(filename => {
    const filePath = path.join(UPLOAD_DIR, filename);
    if (!fs.existsSync(filePath)) {
        missingFiles.push(filename);
    }
});

if (missingFiles.length > 0) {
    console.log(`\n⚠️ 发现 ${missingFiles.length} 个数据库引用但文件不存在:\n`);
    missingFiles.forEach((file, index) => {
        console.log(`${index + 1}. ${file}`);
    });
}

db.close();
