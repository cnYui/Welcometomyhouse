#!/bin/bash

# Welcome to my house - 魔搭创空间部署脚本

echo "🚀 开始部署到魔搭创空间..."

# 检查必要文件
echo "📋 检查必要文件..."
files=("app.py" "Dockerfile" "requirements.txt" ".gitignore" "README_MODELSCOPE.md")
for file in "${files[@]}"; do
    if [ -f "$file" ]; then
        echo "  ✅ $file"
    else
        echo "  ❌ $file 不存在"
        exit 1
    fi
done

# 添加文件到 git
echo ""
echo "📦 添加文件到 git..."
git add app.py Dockerfile requirements.txt .gitignore README_MODELSCOPE.md
git add src/backend/.env
git add package.json

# 提交
echo ""
echo "💾 提交更改..."
git commit -m "Deploy to ModelScope: Add deployment files and configuration"

# 推送
echo ""
echo "🚀 推送到魔搭创空间..."
git push

echo ""
echo "✅ 部署文件已推送!"
echo ""
echo "📝 接下来的步骤:"
echo "  1. 访问魔搭创空间: https://www.modelscope.cn/studios/xiaobianfuai/Welcome_to_my_house"
echo "  2. 等待自动构建和部署（可能需要几分钟）"
echo "  3. 部署完成后，访问提供的公网地址"
echo "  4. 使用测试账号登录: youyi / 123456"
echo ""
echo "🎉 祝你部署顺利!"
