/**
 * 统一的数据库工具模块
 * 提供数据库连接、常用查询和工具函数
 */

const Database = require('better-sqlite3');
const path = require('path');

class DatabaseUtils {
    constructor(dbPath = null) {
        this.dbPath = dbPath || path.join(__dirname, 'myhouse.db');
        this.db = null;
    }

    /**
     * 获取数据库连接（单例模式）
     */
    getConnection() {
        if (!this.db) {
            this.db = new Database(this.dbPath);
            this.db.pragma('journal_mode = WAL'); // 性能优化
        }
        return this.db;
    }

    /**
     * 关闭数据库连接
     */
    close() {
        if (this.db) {
            this.db.close();
            this.db = null;
        }
    }

    /**
     * 执行事务
     */
    transaction(callback) {
        const db = this.getConnection();
        const transaction = db.transaction(callback);
        return transaction;
    }

    // ==================== 用户相关查询 ====================

    /**
     * 获取所有用户
     */
    getAllUsers() {
        const db = this.getConnection();
        return db.prepare('SELECT * FROM users ORDER BY id').all();
    }

    /**
     * 根据ID获取用户
     */
    getUserById(userId) {
        const db = this.getConnection();
        return db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    }

    /**
     * 根据用户名获取用户
     */
    getUserByUsername(username) {
        const db = this.getConnection();
        return db.prepare('SELECT * FROM users WHERE username = ?').get(username);
    }

    /**
     * 创建用户
     */
    createUser(userData) {
        const db = this.getConnection();
        const { username, nickname, avatar, bio } = userData;
        const stmt = db.prepare(`
            INSERT INTO users (username, nickname, avatar, bio, created_at)
            VALUES (?, ?, ?, ?, datetime('now'))
        `);
        return stmt.run(username, nickname, avatar, bio);
    }

    /**
     * 删除用户及其所有关联数据
     */
    deleteUserCascade(userId) {
        const db = this.getConnection();
        const deleteTransaction = db.transaction(() => {
            // 删除评论
            db.prepare('DELETE FROM comments WHERE user_id = ?').run(userId);
            db.prepare(`
                DELETE FROM comments WHERE journey_id IN (
                    SELECT id FROM journeys WHERE user_id = ?
                )
            `).run(userId);
            
            // 删除电影
            db.prepare('DELETE FROM movies WHERE user_id = ?').run(userId);
            db.prepare(`
                DELETE FROM movies WHERE journey_id IN (
                    SELECT id FROM journeys WHERE user_id = ?
                )
            `).run(userId);
            
            // 删除行程
            db.prepare('DELETE FROM journeys WHERE user_id = ?').run(userId);
            
            // 删除分身状态
            db.prepare('DELETE FROM agent_status WHERE user_id = ?').run(userId);
            
            // 删除旅行计划
            db.prepare('DELETE FROM travel_plans WHERE user_id = ?').run(userId);
            
            // 删除用户
            db.prepare('DELETE FROM users WHERE id = ?').run(userId);
        });
        
        return deleteTransaction();
    }

    // ==================== 行程相关查询 ====================

    /**
     * 获取用户的所有行程
     */
    getUserJourneys(userId, isPublic = null) {
        const db = this.getConnection();
        let query = 'SELECT * FROM journeys WHERE user_id = ?';
        const params = [userId];
        
        if (isPublic !== null) {
            query += ' AND is_public = ?';
            params.push(isPublic);
        }
        
        query += ' ORDER BY visit_time DESC';
        return db.prepare(query).all(...params);
    }

    /**
     * 获取指定日期的行程
     */
    getJourneysByDate(userId, date) {
        const db = this.getConnection();
        return db.prepare(`
            SELECT * FROM journeys 
            WHERE user_id = ? AND DATE(visit_time) = DATE(?)
            ORDER BY visit_time DESC
        `).all(userId, date);
    }

    /**
     * 获取行程统计
     */
    getJourneyStats(userId) {
        const db = this.getConnection();
        const stats = db.prepare(`
            SELECT 
                COUNT(*) as total_journeys,
                COUNT(DISTINCT location_name) as unique_locations,
                COUNT(DISTINCT DATE(visit_time)) as travel_days
            FROM journeys 
            WHERE user_id = ?
        `).get(userId);
        
        return stats;
    }

    // ==================== 电影相关查询 ====================

    /**
     * 获取用户的所有电影
     */
    getUserMovies(userId, isFavorite = null) {
        const db = this.getConnection();
        let query = 'SELECT * FROM movies WHERE user_id = ?';
        const params = [userId];
        
        if (isFavorite !== null) {
            query += ' AND is_favorite = ?';
            params.push(isFavorite);
        }
        
        query += ' ORDER BY created_at DESC';
        return db.prepare(query).all(...params);
    }

    /**
     * 切换电影收藏状态
     */
    toggleMovieFavorite(movieId) {
        const db = this.getConnection();
        return db.prepare(`
            UPDATE movies 
            SET is_favorite = NOT is_favorite 
            WHERE id = ?
        `).run(movieId);
    }

    // ==================== 表结构查询 ====================

    /**
     * 获取所有表名
     */
    getAllTables() {
        const db = this.getConnection();
        return db.prepare(`
            SELECT name FROM sqlite_master 
            WHERE type='table' 
            ORDER BY name
        `).all();
    }

    /**
     * 获取表结构
     */
    getTableSchema(tableName) {
        const db = this.getConnection();
        return db.prepare(`PRAGMA table_info(${tableName})`).all();
    }

    /**
     * 获取表记录数
     */
    getTableCount(tableName) {
        const db = this.getConnection();
        return db.prepare(`SELECT COUNT(*) as count FROM ${tableName}`).get();
    }

    /**
     * 获取所有表的统计信息
     */
    getAllTablesStats() {
        const tables = this.getAllTables();
        return tables.map(table => ({
            name: table.name,
            count: this.getTableCount(table.name).count,
            schema: this.getTableSchema(table.name)
        }));
    }

    // ==================== 工具函数 ====================

    /**
     * 格式化输出表结构
     */
    printTableSchema(tableName) {
        const schema = this.getTableSchema(tableName);
        console.log(`\n表: ${tableName}`);
        console.log('='.repeat(80));
        schema.forEach(col => {
            const nullable = col.notnull ? 'NOT NULL' : 'NULL';
            const defaultVal = col.dflt_value ? `DEFAULT ${col.dflt_value}` : '';
            const pk = col.pk ? '[PRIMARY KEY]' : '';
            console.log(`  ${col.name.padEnd(20)} ${col.type.padEnd(15)} ${nullable.padEnd(10)} ${defaultVal.padEnd(20)} ${pk}`);
        });
    }

    /**
     * 格式化输出所有表统计
     */
    printAllTablesStats() {
        const stats = this.getAllTablesStats();
        console.log('\n数据库统计信息');
        console.log('='.repeat(80));
        stats.forEach(table => {
            console.log(`\n📊 ${table.name}: ${table.count} 条记录`);
        });
    }

    /**
     * 格式化输出用户列表
     */
    printUsers() {
        const users = this.getAllUsers();
        console.log('\n用户列表');
        console.log('='.repeat(80));
        users.forEach((user, index) => {
            console.log(`${index + 1}. ID: ${user.id} | 用户名: ${user.username} | 昵称: ${user.nickname || '(未设置)'}`);
        });
        console.log(`\n总共 ${users.length} 个用户`);
    }
}

// 导出单例实例和类
const dbUtils = new DatabaseUtils();

module.exports = {
    DatabaseUtils,
    dbUtils
};
