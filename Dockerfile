FROM modelscope-registry.cn-beijing.cr.aliyuncs.com/modelscope-repo/python:3.10

# 安装Node.js 18.x和中文字体
RUN apt-get update && apt-get install -y \
    curl \
    fonts-noto-cjk \
    fonts-noto-cjk-extra \
    fonts-wqy-zenhei \
    fonts-wqy-microhei \
    && curl -fsSL https://deb.nodesource.com/setup_18.x | bash - \
    && apt-get install -y nodejs \
    && fc-cache -fv \
    && rm -rf /var/lib/apt/lists/*

# 验证Node.js和npm安装
RUN node --version && npm --version

WORKDIR /home/user/app

# 复制所有文件
COPY ./ /home/user/app

# 创建必要的目录
RUN mkdir -p backend/uploads backend/database

# 安装Node.js依赖
WORKDIR /home/user/app/backend
RUN npm install --production

# 返回应用根目录
WORKDIR /home/user/app

# 暴露端口
EXPOSE 7860

# 启动应用（直接启动Node.js服务器）
ENTRYPOINT ["python", "-u", "app.py"]
