const Database = require('./src/backend/node_modules/better-sqlite3');
const db = new Database('./src/backend/database/myhouse.db');

const movies = db.prepare(`
    SELECT id, movie_name, generated_image, audio_url, created_at 
    FROM movies 
    ORDER BY created_at DESC 
    LIMIT 5
`).all();

console.log('最近生成的电影大片:');
console.log('='.repeat(80));
movies.forEach(movie => {
    console.log(`ID: ${movie.id}`);
    console.log(`名称: ${movie.movie_name}`);
    console.log(`图片: ${movie.generated_image}`);
    console.log(`音频: ${movie.audio_url}`);
    console.log(`时间: ${movie.created_at}`);
    console.log('-'.repeat(80));
});

db.close();
