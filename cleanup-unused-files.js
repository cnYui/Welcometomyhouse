const Database = require('./src/backend/node_modules/better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, 'src/backend/database/myhouse.db');
const UPLOAD_DIR = path.join(__dirname, 'src/backend/uploads');
const db = new Database(DB_PATH);

console.log('='.repeat(80));
console.log('清理未使用的文件');
console.log('='.repeat(80));

// 获取数据库中所有的文件路径
const dbFiles = new Set();

// journeys表
const journeyImages = db.prepare('SELECT image_url FROM journeys WHERE image_url IS NOT NULL').all();
journeyImages.forEach(row => {
    if (row.image_url) {
        dbFiles.add(row.image_url.replace('/uploads/', ''));
    }
});

// movies表 - original_image和generated_image
const movieOriginalImages = db.prepare('SELECT original_image FROM movies WHERE original_image IS NOT NULL').all();
movieOriginalImages.forEach(row => {
    if (row.original_image) {
        dbFiles.add(row.original_image.replace('/uploads/', ''));
    }
});

const movieGeneratedImages = db.prepare('SELECT generated_image FROM movies WHERE generated_image IS NOT NULL').all();
movieGeneratedImages.forEach(row => {
    if (row.generated_image) {
        dbFiles.add(row.generated_image.replace('/uploads/', ''));
    }
});

// movies表 - audio_url
const movieAudios = db.prepare('SELECT audio_url FROM movies WHERE audio_url IS NOT NULL').all();
movieAudios.forEach(row => {
    if (row.audio_url) {
        dbFiles.add(row.audio_url.replace('/uploads/', ''));
    }
});

console.log(`\n数据库中引用的文件数: ${dbFiles.size}\n`);

// 获取uploads目录中的所有文件
const uploadFiles = fs.readdirSync(UPLOAD_DIR).filter(file => {
    const ext = path.extname(file).toLowerCase();
    return ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.mp3', '.wav', '.ogg'].includes(ext);
});

console.log(`uploads目录中的文件数: ${uploadFiles.length}\n`);

// 找出未被数据库引用的文件
const unusedFiles = uploadFiles.filter(file => !dbFiles.has(file));

if (unusedFiles.length === 0) {
    console.log('✅ 没有未使用的文件需要清理');
    db.close();
    process.exit(0);
}

console.log(`发现 ${unusedFiles.length} 个未使用的文件:\n`);

let totalSize = 0;
const filesToDelete = [];

unusedFiles.forEach((file, index) => {
    const filePath = path.join(UPLOAD_DIR, file);
    const stats = fs.statSync(filePath);
    const sizeMB = (stats.size / 1024 / 1024).toFixed(2);
    totalSize += stats.size;
    filesToDelete.push({ file, path: filePath, size: sizeMB });
    console.log(`${index + 1}. ${file} (${sizeMB} MB)`);
});

console.log(`\n总大小: ${(totalSize / 1024 / 1024).toFixed(2)} MB`);
console.log('\n开始删除文件...\n');

let deletedCount = 0;
let failedCount = 0;

filesToDelete.forEach(({ file, path: filePath }) => {
    try {
        fs.unlinkSync(filePath);
        console.log(`✅ 已删除: ${file}`);
        deletedCount++;
    } catch (error) {
        console.log(`❌ 删除失败: ${file} - ${error.message}`);
        failedCount++;
    }
});

console.log('\n' + '='.repeat(80));
console.log('清理完成');
console.log('='.repeat(80));
console.log(`✅ 成功删除: ${deletedCount} 个文件`);
if (failedCount > 0) {
    console.log(`❌ 删除失败: ${failedCount} 个文件`);
}
console.log(`💾 释放空间: ${(totalSize / 1024 / 1024).toFixed(2)} MB`);

db.close();
