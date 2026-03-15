@echo off
REM 清理旧的工具脚本 (Windows 版本)
REM 这些脚本已被 scripts/db-tool.js 替代

echo 准备删除旧的工具脚本...
echo 这些脚本已被 scripts/db-tool.js 统一替代
echo.
echo 按 Ctrl+C 取消，或等待 5 秒后自动执行...
timeout /t 5 /nobreak >nul

echo.
echo 删除根目录脚本...

if exist "check-all-images.js" del "check-all-images.js" && echo   √ 删除 check-all-images.js
if exist "check-all-tables.js" del "check-all-tables.js" && echo   √ 删除 check-all-tables.js
if exist "check-db-tables.js" del "check-db-tables.js" && echo   √ 删除 check-db-tables.js
if exist "check-image-path.js" del "check-image-path.js" && echo   √ 删除 check-image-path.js
if exist "check-journeys.js" del "check-journeys.js" && echo   √ 删除 check-journeys.js
if exist "check-movie-urls.js" del "check-movie-urls.js" && echo   √ 删除 check-movie-urls.js
if exist "check-tables.js" del "check-tables.js" && echo   √ 删除 check-tables.js
if exist "check-travel-status.js" del "check-travel-status.js" && echo   √ 删除 check-travel-status.js
if exist "check-unused-images.js" del "check-unused-images.js" && echo   √ 删除 check-unused-images.js
if exist "check-user-fields.js" del "check-user-fields.js" && echo   √ 删除 check-user-fields.js
if exist "check-user19-journeys.js" del "check-user19-journeys.js" && echo   √ 删除 check-user19-journeys.js
if exist "check-users.js" del "check-users.js" && echo   √ 删除 check-users.js
if exist "check-youyi-data.js" del "check-youyi-data.js" && echo   √ 删除 check-youyi-data.js
if exist "check-youyi-status.js" del "check-youyi-status.js" && echo   √ 删除 check-youyi-status.js
if exist "cleanup-database.js" del "cleanup-database.js" && echo   √ 删除 cleanup-database.js
if exist "cleanup-missing-files-records.js" del "cleanup-missing-files-records.js" && echo   √ 删除 cleanup-missing-files-records.js
if exist "cleanup-unused-files.js" del "cleanup-unused-files.js" && echo   √ 删除 cleanup-unused-files.js
if exist "clear-youyi-fields.js" del "clear-youyi-fields.js" && echo   √ 删除 clear-youyi-fields.js
if exist "debug-checklist.js" del "debug-checklist.js" && echo   √ 删除 debug-checklist.js
if exist "delete-wyr-data.js" del "delete-wyr-data.js" && echo   √ 删除 delete-wyr-data.js
if exist "fix-travel-status.js" del "fix-travel-status.js" && echo   √ 删除 fix-travel-status.js
if exist "fix-youyi-button.js" del "fix-youyi-button.js" && echo   √ 删除 fix-youyi-button.js

echo.
echo 删除 backend 目录脚本...

if exist "src\backend\check-users.js" del "src\backend\check-users.js" && echo   √ 删除 src\backend\check-users.js
if exist "src\backend\check-latest-users.js" del "src\backend\check-latest-users.js" && echo   √ 删除 src\backend\check-latest-users.js

echo.
echo 删除 database 目录脚本...

if exist "src\backend\database\check-users.js" del "src\backend\database\check-users.js" && echo   √ 删除 src\backend\database\check-users.js
if exist "src\backend\database\check-tables.js" del "src\backend\database\check-tables.js" && echo   √ 删除 src\backend\database\check-tables.js
if exist "src\backend\database\check-agent-status.js" del "src\backend\database\check-agent-status.js" && echo   √ 删除 src\backend\database\check-agent-status.js
if exist "src\backend\database\check-youyi-travel.js" del "src\backend\database\check-youyi-travel.js" && echo   √ 删除 src\backend\database\check-youyi-travel.js
if exist "src\backend\database\check-users-travel.js" del "src\backend\database\check-users-travel.js" && echo   √ 删除 src\backend\database\check-users-travel.js
if exist "src\backend\database\check-wyr.js" del "src\backend\database\check-wyr.js" && echo   √ 删除 src\backend\database\check-wyr.js
if exist "src\backend\database\check-youyi-diaries.js" del "src\backend\database\check-youyi-diaries.js" && echo   √ 删除 src\backend\database\check-youyi-diaries.js
if exist "src\backend\database\cleanup-youyi-travel.js" del "src\backend\database\cleanup-youyi-travel.js" && echo   √ 删除 src\backend\database\cleanup-youyi-travel.js

echo.
echo √ 清理完成！
echo.
echo 现在请使用统一的工具 CLI：
echo   node scripts/db-tool.js help

pause
