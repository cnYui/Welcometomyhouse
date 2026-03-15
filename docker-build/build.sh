#!/bin/bash
# Welcome to my house - Docker 镜像构建脚本

set -e

echo "🚀 开始构建 Welcome to my house Docker 镜像..."

# 检查 Docker 是否运行
if ! docker info > /dev/null 2>&1; then
    echo "❌ 错误: Docker 未运行，请先启动 Docker Desktop"
    exit 1
fi

# 构建镜像
echo "📦 正在构建镜像..."
cd ..
docker build -t welcome-to-my-house:latest -f docker-build/Dockerfile .

echo "✅ 镜像构建完成！"
echo ""
echo "📋 镜像信息:"
docker images | grep welcome-to-my-house

echo ""
echo "💾 导出镜像用于迁移:"
echo "   docker save -o welcome-to-my-house.tar welcome-to-my-house:latest"
echo ""
echo "🚀 运行容器:"
echo "   cd docker-build"
echo "   docker-compose up -d"
