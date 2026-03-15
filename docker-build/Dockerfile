FROM node:18-alpine

# 安装中文字体和必要工具
RUN apk add --no-cache \
    python3 \
    make \
    g++ \
    cairo-dev \
    jpeg-dev \
    pango-dev \
    giflib-dev \
    pixman-dev \
    fontconfig \
    ttf-dejavu \
    font-noto-cjk

# 设置工作目录
WORKDIR /app

# 复制后端代码
COPY src/backend/ /app/backend/

# 复制前端代码
COPY src/frontend/ /app/frontend/

# 安装后端依赖
WORKDIR /app/backend

# 删除可能存在的 node_modules（避免平台不兼容）
RUN rm -rf node_modules

# 重新安装依赖（在 Alpine 环境中编译原生模块）
RUN npm install --production --build-from-source

# 创建必要的目录
RUN mkdir -p uploads database

# 复制.env配置文件
COPY src/backend/.env.production /app/backend/.env

# 暴露端口
EXPOSE 3001

# 启动应用
CMD ["node", "server.js"]
