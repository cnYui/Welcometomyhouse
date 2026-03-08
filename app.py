"""
Welcome to my house - 魔搭创空间部署入口
这是一个 Node.js 应用的 Python 包装器
"""
import gradio as gr
import subprocess
import os
import time
import threading

# 全局变量存储进程
backend_process = None
frontend_process = None

def start_backend():
    """启动后端服务"""
    global backend_process
    try:
        print("🚀 启动后端服务...")
        # 确保数据库目录存在
        os.makedirs("src/backend/database", exist_ok=True)
        
        backend_process = subprocess.Popen(
            ["node", "server.js"],
            cwd="src/backend",
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True
        )
        print("✅ 后端服务已启动")
        
        # 打印后端日志（用于调试）
        def print_output(pipe, prefix):
            for line in pipe:
                print(f"{prefix}: {line.strip()}")
        
        threading.Thread(target=print_output, args=(backend_process.stdout, "后端"), daemon=True).start()
        threading.Thread(target=print_output, args=(backend_process.stderr, "后端错误"), daemon=True).start()
        
    except Exception as e:
        print(f"❌ 后端启动失败: {e}")

def start_frontend():
    """启动前端服务"""
    global frontend_process
    try:
        print("🚀 启动前端服务...")
        # 使用 Python 的 http.server 作为静态文件服务器
        frontend_process = subprocess.Popen(
            ["python", "-m", "http.server", "3100"],
            cwd="src/frontend",
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True
        )
        print("✅ 前端服务已启动")
    except Exception as e:
        print(f"❌ 前端启动失败: {e}")

def create_interface():
    """创建 Gradio 界面"""
    
    # 启动服务
    threading.Thread(target=start_backend, daemon=True).start()
    time.sleep(2)  # 等待后端启动
    threading.Thread(target=start_frontend, daemon=True).start()
    
    # 创建简单的欢迎界面
    with gr.Blocks(title="Welcome to my house") as demo:
        gr.Markdown("""
        # 🏠 Welcome to my house - 欢迎来到，我的主场
        
        一个基于 AI 的旅行日记和城市聊天室应用
        
        ## 🎯 功能特性
        
        - 🗺️ **智能旅行规划**: AI 生成个性化旅行计划
        - 📝 **自动日记生成**: 基于旅程自动生成旅行日记
        - 💬 **城市聊天室**: 与同城旅行者的数字分身对话
        - ✨ **对话火花**: 自动提取对话中的共鸣点
        - 🤖 **分身模式**: AI 代理对话 vs 真人模式
        
        ## 🚀 访问应用
        
        - **前端页面**: 在魔搭创空间中，使用创空间提供的公网地址 + `/proxy/3100/agent-travel.html`
        - **后端API**: 使用创空间提供的公网地址
        - **本地测试**: [http://localhost:3100/agent-travel.html](http://localhost:3100/agent-travel.html)
        
        ## 📖 使用说明
        
        1. 访问前端页面
        2. 登录账号（测试账号: youyi / 123456）
        3. 开始你的旅行之旅！
        
        ## 🔧 技术栈
        
        - **前端**: HTML5, CSS3, JavaScript, Leaflet.js
        - **后端**: Node.js, Express, SQLite
        - **AI**: DeepSeek API
        - **地图**: 高德地图 API
        
        ---
        
        💡 提示: 如果在魔搭创空间中运行，请使用创空间提供的公网地址访问应用。
        """)
        
        with gr.Row():
            gr.Button("🌐 打开前端页面", link="http://localhost:3100/agent-travel.html")
            gr.Button("📚 查看文档", link="https://github.com/yourusername/welcome-to-my-house")
        
        gr.Markdown("""
        ## 📊 服务状态
        
        - 后端服务: 运行在 7860 端口
        - 前端服务: 运行在 3100 端口
        - 数据库: SQLite (本地存储)
        """)
    
    return demo

if __name__ == "__main__":
    demo = create_interface()
    demo.launch(
        server_name="0.0.0.0",
        server_port=7860,
        share=False
    )
