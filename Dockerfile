# Welcome to my house - Dockerfile for ModelScope
FROM modelscope-registry.cn-beijing.cr.aliyuncs.com/modelscope-repo/python:3.10

# 设置工作目录
WORKDIR /home/user/app

# 安装 Node.js 和 npm
RUN apt-get update && apt-get install -y \
    curl \
    && curl -fsSL https://deb.nodesource.com/setup_18.x | bash - \
    && apt-get install -y nodejs \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# 复制项目文件
COPY ./ /home/user/app

# 安装 Python 依赖
RUN pip install --no-cache-dir gradio

# 安装 Node.js 后端依赖
WORKDIR /home/user/app/src/backend
RUN npm install

# 回到主目录
WORKDIR /home/user/app

# 暴露端口
EXPOSE 7860 3100

# 启动应用
ENTRYPOINT ["python", "-u", "app.py"]
