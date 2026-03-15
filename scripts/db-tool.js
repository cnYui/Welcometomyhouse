#!/usr/bin/env node

/**
 * 统一的数据库工具 CLI
 * 整合所有 check/cleanup/fix 脚本功能
 * 
 * 使用方法:
 *   node scripts/db-tool.js check users          # 查看用户
 *   node scripts/db-tool.js check tables         # 查看所有表
 *   node scripts/db-tool.js check journeys 1     # 查看用户1的行程
 *   node scripts/db-tool.js stats                # 查看统计信息
 *   node scripts/db-tool.js cleanup --user=wyr   # 清理指定用户
 *   node scripts/db-tool.js cleanup --keep=youyi,eryu,wyr  # 只保留指定用户
 */

const { dbUtils } = require('../src/backend/database/db-utils');
const fs = require('fs');
const path = require('path');

// 命令行参数解析
const args = process.argv.slice(2);
const command = args[0];
const subCommand = args[1];

// 解析选项参数
const options = {};
args.forEach(arg => {
    if (arg.startsWith('--')) {
        const [key, value] = arg.slice(2).split('=');
        options[key] = value || true;
    }
});

// ==================== 命令处理函数 ====================

/**
 * 查看用户
 */
function checkUsers() {
    console.log('\n' + '='.repeat(80));
    console.log('用户列表');
    console.log('='.repeat(80));
    
    const users = dbUtils.getAllUsers();
    
    if (users.length === 0) {
        console.log('❌ 没有用户数据');
        return;
    }
    
    users.forEach((user, index) => {
        const journeys = dbUtils.getUserJourneys(user.id).length;
        const movies = dbUtils.getUserMovies(user.id).length;
        
        console.log(`\n${index + 1}. ID: ${user.id}`);
        console.log(`   用户名: ${user.username}`);
        console.log(`   昵称: ${user.nickname || '(未设置)'}`);
        console.log(`   头像: ${user.avatar || '(未设置)'}`);
        console.log(`   创建时间: ${user.created_at}`);
        console.log(`   行程数: ${journeys} | 电影数: ${movies}`);
    });
    
    console.log('\n' + '='.repeat(80));
    console.log(`总共 ${users.length} 个用户`);
}

/**
 * 查看所有表
 */
function checkTables() {
    console.log('\n' + '='.repeat(80));
    console.log('数据库表统计');
    console.log('='.repeat(80));
    
    const stats = dbUtils.getAllTablesStats();
    
    stats.forEach(table => {
        console.log(`\n📊 ${table.name}: ${table.count} 条记录`);
        table.schema.forEach(col => {
            const nullable = col.notnull ? 'NOT NULL' : 'NULL';
            const pk = col.pk ? '[PK]' : '';
            console.log(`   - ${col.name.padEnd(20)} ${col.type.padEnd(15)} ${nullable.padEnd(10)} ${pk}`);
        });
    });
}

/**
 * 查看指定用户的行程
 */
function checkJourneys(userId) {
    if (!userId) {
        console.error('❌ 请指定用户ID: node scripts/db-tool.js check journeys <user_id>');
        process.exit(1);
    }
    
    const user = dbUtils.getUserById(userId);
    if (!user) {
        console.error(`❌ 用户 ${userId} 不存在`);
        process.exit(1);
    }
    
    console.log('\n' + '='.repeat(80));
    console.log(`用户 ${user.username} (ID: ${userId}) 的行程记录`);
    console.log('='.repeat(80));
    
    const journeys = dbUtils.getUserJourneys(userId);
    
    if (journeys.length === 0) {
        console.log('\n❌ 该用户没有行程记录');
        return;
    }
    
    journeys.forEach((journey, index) => {
        console.log(`\n${index + 1}. ${journey.title}`);
        console.log(`   地点: ${journey.location_name}`);
        console.log(`   时间: ${journey.visit_time}`);
        console.log(`   心情: ${journey.mood}`);
        console.log(`   描述: ${journey.description || '(无)'}`);
        console.log(`   公开: ${journey.is_public ? '是' : '否'}`);
    });
    
    console.log('\n' + '='.repeat(80));
    console.log(`总共 ${journeys.length} 条行程记录`);
}

/**
 * 查看指定用户的电影
 */
function checkMovies(userId) {
    if (!userId) {
        console.error('❌ 请指定用户ID: node scripts/db-tool.js check movies <user_id>');
        process.exit(1);
    }
    
    const user = dbUtils.getUserById(userId);
    if (!user) {
        console.error(`❌ 用户 ${userId} 不存在`);
        process.exit(1);
    }
    
    console.log('\n' + '='.repeat(80));
    console.log(`用户 ${user.username} (ID: ${userId}) 的电影大片`);
    console.log('='.repeat(80));
    
    const movies = dbUtils.getUserMovies(userId);
    
    if (movies.length === 0) {
        console.log('\n❌ 该用户没有电影大片');
        return;
    }
    
    movies.forEach((movie, index) => {
        console.log(`\n${index + 1}. ${movie.movie_name}`);
        console.log(`   风格: ${movie.movie_style}`);
        console.log(`   字幕: ${movie.subtitle}`);
        console.log(`   收藏: ${movie.is_favorite ? '是' : '否'}`);
        console.log(`   创建时间: ${movie.created_at}`);
    });
    
    console.log('\n' + '='.repeat(80));
    console.log(`总共 ${movies.length} 部电影大片`);
}

/**
 * 查看统计信息
 */
function showStats() {
    console.log('\n' + '='.repeat(80));
    console.log('数据库统计信息');
    console.log('='.repeat(80));
    
    const users = dbUtils.getAllUsers();
    
    console.log(`\n📊 总用户数: ${users.length}`);
    
    let totalJourneys = 0;
    let totalMovies = 0;
    
    users.forEach(user => {
        const stats = dbUtils.getJourneyStats(user.id);
        const movies = dbUtils.getUserMovies(user.id).length;
        
        totalJourneys += stats.total_journeys;
        totalMovies += movies;
        
        console.log(`\n👤 ${user.username} (ID: ${user.id})`);
        console.log(`   行程: ${stats.total_journeys} 条`);
        console.log(`   地点: ${stats.unique_locations} 个`);
        console.log(`   旅行天数: ${stats.travel_days} 天`);
        console.log(`   电影: ${movies} 部`);
    });
    
    console.log('\n' + '='.repeat(80));
    console.log(`总行程: ${totalJourneys} 条 | 总电影: ${totalMovies} 部`);
}

/**
 * 清理数据 - 删除指定用户
 */
function cleanupUser(username) {
    const user = dbUtils.getUserByUsername(username);
    
    if (!user) {
        console.error(`❌ 用户 ${username} 不存在`);
        process.exit(1);
    }
    
    console.log(`\n⚠️  即将删除用户: ${user.username} (ID: ${user.id}) 及其所有数据`);
    console.log('   包括: 行程、电影、评论、分身状态等');
    console.log('\n按 Ctrl+C 取消，或等待 3 秒后自动执行...\n');
    
    setTimeout(() => {
        try {
            dbUtils.deleteUserCascade(user.id);
            console.log(`✅ 成功删除用户 ${user.username} 及其所有数据`);
        } catch (error) {
            console.error('❌ 删除失败:', error.message);
            process.exit(1);
        }
    }, 3000);
}

/**
 * 清理数据 - 只保留指定用户
 */
function cleanupKeepOnly(usernames) {
    const keepList = usernames.split(',').map(u => u.trim());
    const allUsers = dbUtils.getAllUsers();
    const usersToDelete = allUsers.filter(u => !keepList.includes(u.username));
    
    if (usersToDelete.length === 0) {
        console.log('✅ 没有需要删除的用户');
        return;
    }
    
    console.log(`\n⚠️  即将删除以下用户及其所有数据:`);
    usersToDelete.forEach(u => {
        console.log(`   - ${u.username} (ID: ${u.id})`);
    });
    
    console.log(`\n保留的用户:`);
    keepList.forEach(username => {
        const user = dbUtils.getUserByUsername(username);
        if (user) {
            console.log(`   - ${username} (ID: ${user.id})`);
        } else {
            console.log(`   - ${username} (不存在)`);
        }
    });
    
    console.log('\n按 Ctrl+C 取消，或等待 3 秒后自动执行...\n');
    
    setTimeout(() => {
        try {
            usersToDelete.forEach(user => {
                dbUtils.deleteUserCascade(user.id);
                console.log(`✅ 删除用户: ${user.username}`);
            });
            console.log('\n✅ 清理完成');
        } catch (error) {
            console.error('❌ 清理失败:', error.message);
            process.exit(1);
        }
    }, 3000);
}

/**
 * 检查图片文件
 */
function checkImages() {
    const uploadsDir = path.join(__dirname, '../src/backend/uploads');
    
    if (!fs.existsSync(uploadsDir)) {
        console.error('❌ uploads 目录不存在');
        process.exit(1);
    }
    
    const files = fs.readdirSync(uploadsDir);
    const images = files.filter(f => /\.(jpg|jpeg|png|webp)$/i.test(f));
    const audios = files.filter(f => /\.(mp3|wav|webm)$/i.test(f));
    
    console.log('\n' + '='.repeat(80));
    console.log('上传文件统计');
    console.log('='.repeat(80));
    console.log(`\n📷 图片文件: ${images.length} 个`);
    console.log(`🎵 音频文件: ${audios.length} 个`);
    console.log(`📁 总文件: ${files.length} 个`);
    
    // 计算总大小
    let totalSize = 0;
    files.forEach(file => {
        const filePath = path.join(uploadsDir, file);
        const stats = fs.statSync(filePath);
        totalSize += stats.size;
    });
    
    console.log(`💾 总大小: ${(totalSize / 1024 / 1024).toFixed(2)} MB`);
}

/**
 * 显示帮助信息
 */
function showHelp() {
    console.log(`
数据库工具 CLI - 统一管理数据库操作

使用方法:
  node scripts/db-tool.js <command> [options]

命令:
  check users                    查看所有用户
  check tables                   查看所有表结构和统计
  check journeys <user_id>       查看指定用户的行程
  check movies <user_id>         查看指定用户的电影
  check images                   查看上传的图片文件
  
  stats                          查看数据库统计信息
  
  cleanup --user=<username>      删除指定用户及其所有数据
  cleanup --keep=<user1,user2>   只保留指定用户，删除其他所有用户

示例:
  node scripts/db-tool.js check users
  node scripts/db-tool.js check journeys 1
  node scripts/db-tool.js stats
  node scripts/db-tool.js cleanup --user=wyr
  node scripts/db-tool.js cleanup --keep=youyi,eryu,wyr
    `);
}

// ==================== 主程序 ====================

try {
    if (!command) {
        showHelp();
        process.exit(0);
    }
    
    switch (command) {
        case 'check':
            switch (subCommand) {
                case 'users':
                    checkUsers();
                    break;
                case 'tables':
                    checkTables();
                    break;
                case 'journeys':
                    checkJourneys(args[2]);
                    break;
                case 'movies':
                    checkMovies(args[2]);
                    break;
                case 'images':
                    checkImages();
                    break;
                default:
                    console.error(`❌ 未知的 check 子命令: ${subCommand}`);
                    showHelp();
                    process.exit(1);
            }
            break;
            
        case 'stats':
            showStats();
            break;
            
        case 'cleanup':
            if (options.user) {
                cleanupUser(options.user);
            } else if (options.keep) {
                cleanupKeepOnly(options.keep);
            } else {
                console.error('❌ 请指定 --user 或 --keep 选项');
                showHelp();
                process.exit(1);
            }
            break;
            
        case 'help':
        case '--help':
        case '-h':
            showHelp();
            break;
            
        default:
            console.error(`❌ 未知命令: ${command}`);
            showHelp();
            process.exit(1);
    }
    
} catch (error) {
    console.error('❌ 执行失败:', error.message);
    console.error(error.stack);
    process.exit(1);
} finally {
    // 确保关闭数据库连接
    if (command !== 'cleanup') {
        dbUtils.close();
    }
}
