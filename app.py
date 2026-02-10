#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Welcome to my house - 魔搭创空间启动脚本
直接启动Node.js服务器，不使用Gradio界面
"""

import os
import subprocess
import sys

def main():
    """直接启动Node.js服务器"""
    print("🚀 正在启动 Welcome to my house 服务器...")
    
    # 设置工作目录
    backend_dir = os.path.join(os.path.dirname(__file__), 'backend')
    
    # 检查并创建uploads目录
    uploads_dir = os.path.join(backend_dir, 'uploads')
    if not os.path.exists(uploads_dir):
        os.makedirs(uploads_dir)
        print(f"📁 创建uploads目录: {uploads_dir}")
    
    # 安装Node.js依赖
    print("📦 安装Node.js依赖...")
    result = subprocess.run(['npm', 'install'], cwd=backend_dir)
    if result.returncode != 0:
        print("❌ 依赖安装失败")
        sys.exit(1)
    
    print("✅ 依赖安装完成")
    
    # 启动Node.js服务器（前台运行）
    print("🌟 启动服务器...")
    print("=" * 60)
    
    # 直接运行，输出会实时显示
    subprocess.run(['npm', 'start'], cwd=backend_dir)

if __name__ == "__main__":
    main()
