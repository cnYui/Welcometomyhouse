# 工具脚本说明

## 统一工具 CLI

所有数据库相关的检查、清理、修复操作已整合到统一的 CLI 工具中。

### 使用方法

```bash
# 查看用户
node scripts/db-tool.js check users

# 查看所有表
node scripts/db-tool.js check tables

# 查看指定用户的行程
node scripts/db-tool.js check journeys 1

# 查看指定用户的电影
node scripts/db-tool.js check movies 1

# 查看上传的图片
node scripts/db-tool.js check images

# 查看统计信息
node scripts/db-tool.js stats

# 删除指定用户
node scripts/db-tool.js cleanup --user=wyr

# 只保留指定用户
node scripts/db-tool.js cleanup --keep=youyi,eryu,wyr

# 显示帮助
node scripts/db-tool.js help
```

## 旧脚本映射

以下旧脚本已被统一工具替代：

### 根目录脚本（可以删除）

| 旧脚本 | 新命令 |
|--------|--------|
| `check-users.js` | `node scripts/db-tool.js check users` |
| `check-all-tables.js` | `node scripts/db-tool.js check tables` |
| `check-db-tables.js` | `node scripts/db-tool.js check tables` |
| `check-tables.js` | `node scripts/db-tool.js check tables` |
| `check-journeys.js` | `node scripts/db-tool.js check journeys <user_id>` |
| `check-youyi-data.js` | `node scripts/db-tool.js check journeys 1` |
| `check-youyi-status.js` | `node scripts/db-tool.js stats` |
| `check-all-images.js` | `node scripts/db-tool.js check images` |
| `check-image-path.js` | `node scripts/db-tool.js check images` |
| `check-unused-images.js` | `node scripts/db-tool.js check images` |
| `cleanup-database.js` | `node scripts/db-tool.js cleanup --keep=youyi,eryu,wyr` |
| `delete-wyr-data.js` | `node scripts/db-tool.js cleanup --user=wyr` |
| `clear-youyi-fields.js` | 使用数据库工具模块 |

### backend 目录脚本（可以删除）

| 旧脚本 | 新命令 |
|--------|--------|
| `src/backend/check-users.js` | `node scripts/db-tool.js check users` |
| `src/backend/check-latest-users.js` | `node scripts/db-tool.js check users` |

### database 目录脚本（部分可以删除）

| 旧脚本 | 新命令 | 说明 |
|--------|--------|------|
| `check-users.js` | `node scripts/db-tool.js check users` | 可删除 |
| `check-tables.js` | `node scripts/db-tool.js check tables` | 可删除 |
| `check-agent-status.js` | `node scripts/db-tool.js stats` | 可删除 |
| `check-youyi-travel.js` | `node scripts/db-tool.js check journeys 1` | 可删除 |
| `init.js` | - | 保留（数据库初始化） |
| `schema.sql` | - | 保留（数据库结构） |
| `seed-*.js` | - | 保留（数据填充） |
| `migrate*.js` | - | 保留（数据库迁移） |

## 清理建议

### 可以安全删除的脚本

根目录下的这些脚本可以删除：

```bash
check-all-images.js
check-all-tables.js
check-db-tables.js
check-image-path.js
check-journeys.js
check-movie-urls.js
check-tables.js
check-travel-status.js
check-unused-images.js
check-user-fields.js
check-user19-journeys.js
check-users.js
check-youyi-data.js
check-youyi-status.js
cleanup-database.js
cleanup-missing-files-records.js
cleanup-unused-files.js
clear-youyi-fields.js
debug-checklist.js
delete-wyr-data.js
fix-travel-status.js
fix-youyi-button.js
```

### 需要保留的脚本

- `migrate-remove-password.js` - 数据库迁移脚本
- `test-*.js` 和 `test-*.html` - 测试文件（建议移到 tests/ 目录）

## 新的代码组织

```
项目根目录/
├── scripts/                    # 统一的工具脚本
│   ├── db-tool.js             # 数据库工具 CLI
│   └── README.md              # 本文档
├── src/
│   ├── backend/
│   │   ├── database/
│   │   │   ├── db-utils.js    # 数据库工具模块
│   │   │   ├── init.js        # 数据库初始化
│   │   │   ├── schema.sql     # 数据库结构
│   │   │   └── seed-*.js      # 数据填充
│   │   └── ...
│   └── frontend/
│       └── js/
│           ├── api-client.js  # 统一的 API 客户端
│           └── config.js      # 前端配置
└── config/
    └── config.js              # 后端统一配置
```

## 迁移步骤

1. ✅ 创建 `src/backend/database/db-utils.js` - 数据库工具模块
2. ✅ 创建 `src/frontend/js/api-client.js` - API 客户端
3. ✅ 创建 `config/config.js` - 统一配置管理
4. ✅ 创建 `scripts/db-tool.js` - 统一工具 CLI
5. ⏳ 更新现有代码使用新的工具模块
6. ⏳ 删除旧的工具脚本
7. ⏳ 更新文档和 README

## 使用新工具的优势

1. **统一接口** - 所有操作通过一个命令行工具完成
2. **代码复用** - 避免重复的数据库连接和查询代码
3. **易于维护** - 集中管理，修改一处即可
4. **更好的错误处理** - 统一的异常处理和日志
5. **类型安全** - 使用类和方法，减少错误
6. **可扩展** - 容易添加新功能
