# Welcome to my house - Docker 部署指南

本文件夹包含 Docker 构建所需的所有文件。

## 📦 文件说明

- `Dockerfile` - Docker 镜像构建文件
- `docker-compose.yml` - Docker Compose 配置
- `.dockerignore` - 忽略不需要的文件
- `README.md` - 本文档

## 🚀 快速开始

### 1. 准备工作

确保已安装：
- Docker (>=20.10)
- Docker Compose (>=2.0)

### 2. 构建镜像

```bash
# 在 docker-build 目录下执行
cd docker-build

# 构建镜像
docker build -t welcome-to-my-house:latest -f Dockerfile ..
```

### 3. 运行容器

#### 方式一：使用 docker run

```bash
docker run -d \
  --name welcome-to-my-house \
  -p 61150:3001 \
  -v $(pwd)/data/uploads:/app/backend/uploads \
  -v $(pwd)/data/database:/app/backend/database \
  welcome-to-my-house:latest
```

#### 方式二：使用 docker-compose

```bash
docker-compose up -d
```

### 4. 访问应用

打开浏览器访问: http://localhost:61150

## 💾 导出镜像（用于迁移）

```bash
# 导出镜像为 tar 文件
docker save -o welcome-to-my-house.tar welcome-to-my-house:latest
```

## 📤 迁移到其他服务器

### 1. 传输文件

将以下文件传输到目标服务器：
- `welcome-to-my-house.tar` (镜像文件)
- `docker-compose.yml` (可选)

### 2. 导入镜像

```bash
# 在目标服务器上执行
docker load -i welcome-to-my-house.tar
```

### 3. 运行容器

```bash
# 创建数据目录
mkdir -p data/uploads data/database

# 运行容器
docker run -d \
  --name welcome-to-my-house \
  -p 61150:3001 \
  -v $(pwd)/data/uploads:/app/backend/uploads \
  -v $(pwd)/data/database:/app/backend/database \
  welcome-to-my-house:latest
```

## 🔧 环境变量配置

如需修改 API keys，编辑容器内的配置：

```bash
# 进入容器
docker exec -it welcome-to-my-house sh

# 编辑后端配置
vi /app/backend/.env

# 编辑前端配置
vi /app/frontend/config.js

# 重启容器使配置生效
docker restart welcome-to-my-house
```

或者在运行时通过环境变量传递：

```bash
docker run -d \
  --name welcome-to-my-house \
  -p 3001:3001 \
  -e STEPFUN_API_KEY=your_key \
  -e AMAP_API_KEY=your_key \
  -v $(pwd)/data/uploads:/app/backend/uploads \
  -v $(pwd)/data/database:/app/backend/database \
  welcome-to-my-house:latest
```

## 📊 管理命令

```bash
# 查看容器日志
docker logs -f welcome-to-my-house

# 停止容器
docker stop welcome-to-my-house

# 启动容器
docker start welcome-to-my-house

# 删除容器
docker rm -f welcome-to-my-house

# 删除镜像
docker rmi welcome-to-my-house:latest
```

## ⚠️ 注意事项

1. **数据持久化**: 使用 volume 挂载确保数据不会丢失
2. **端口映射**: 默认映射 3001 端口，可根据需要修改
3. **API 密钥**: 确保在部署前配置好所有 API keys
4. **防火墙**: 确保目标服务器开放 3001 端口

## 🐛 故障排除

### 容器启动失败

```bash
# 查看详细日志
docker logs welcome-to-my-house

# 检查容器状态
docker ps -a
```

### 端口被占用

```bash
# 查看端口占用
netstat -tunlp | grep 3001

# 使用其他端口
docker run -p 8080:3001 ...
```

### 数据库问题

```bash
# 删除数据库重新初始化
rm -rf data/database/*
docker restart welcome-to-my-house
```
