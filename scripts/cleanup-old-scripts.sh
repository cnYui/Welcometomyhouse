#!/bin/bash

# 清理旧的工具脚本
# 这些脚本已被 scripts/db-tool.js 替代

echo "准备删除旧的工具脚本..."
echo "这些脚本已被 scripts/db-tool.js 统一替代"
echo ""
echo "按 Ctrl+C 取消，或等待 5 秒后自动执行..."
sleep 5

# 根目录的脚本
OLD_SCRIPTS=(
    "check-all-images.js"
    "check-all-tables.js"
    "check-db-tables.js"
    "check-image-path.js"
    "check-journeys.js"
    "check-movie-urls.js"
    "check-tables.js"
    "check-travel-status.js"
    "check-unused-images.js"
    "check-user-fields.js"
    "check-user19-journeys.js"
    "check-users.js"
    "check-youyi-data.js"
    "check-youyi-status.js"
    "cleanup-database.js"
    "cleanup-missing-files-records.js"
    "cleanup-unused-files.js"
    "clear-youyi-fields.js"
    "debug-checklist.js"
    "delete-wyr-data.js"
    "fix-travel-status.js"
    "fix-youyi-button.js"
)

# backend 目录的脚本
BACKEND_SCRIPTS=(
    "src/backend/check-users.js"
    "src/backend/check-latest-users.js"
)

# database 目录的脚本（部分）
DATABASE_SCRIPTS=(
    "src/backend/database/check-users.js"
    "src/backend/database/check-tables.js"
    "src/backend/database/check-agent-status.js"
    "src/backend/database/check-youyi-travel.js"
    "src/backend/database/check-users-travel.js"
    "src/backend/database/check-wyr.js"
    "src/backend/database/check-youyi-diaries.js"
    "src/backend/database/cleanup-youyi-travel.js"
)

echo ""
echo "删除根目录脚本..."
for script in "${OLD_SCRIPTS[@]}"; do
    if [ -f "$script" ]; then
        rm "$script"
        echo "  ✓ 删除 $script"
    fi
done

echo ""
echo "删除 backend 目录脚本..."
for script in "${BACKEND_SCRIPTS[@]}"; do
    if [ -f "$script" ]; then
        rm "$script"
        echo "  ✓ 删除 $script"
    fi
done

echo ""
echo "删除 database 目录脚本..."
for script in "${DATABASE_SCRIPTS[@]}"; do
    if [ -f "$script" ]; then
        rm "$script"
        echo "  ✓ 删除 $script"
    fi
done

echo ""
echo "✅ 清理完成！"
echo ""
echo "现在请使用统一的工具 CLI："
echo "  node scripts/db-tool.js help"
