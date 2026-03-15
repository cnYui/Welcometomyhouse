# 🚀 Welcome to my house - 服务器部署指南

## 📦 文件清单

迁移到新服务器需要以下文件：
- `welcome-to-my-house.tar` (约 1.17 GB - Docker 镜像文件)
- `docker-compose.yml` (可选 - Docker Compose 配置)
- 本文档 (DEPLOYMENT.md)

## 🔧 前置要求

目标服务器需要安装：
- Docker Engine >= 20.10
- Docker Compose >= 2.0 (可选)
- 开放端口 3001

### 安装 Docker (如果未安装)

#### Ubuntu/Debian:
```bash
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER
```

#### CentOS/RHEL:
```bash
sudo yum install -y yum-utils
sudo yum-config-manager --add-repo https://download.docker.com/linux/centos/docker-ce.repo
sudo yum install docker-ce docker-ce-cli containerd.io
sudo systemctl start docker
sudo systemctl enable docker
```

---

## 📤 步骤 1: 传输镜像文件到服务器

### 方法一：使用 scp
```bash
scp welcome-to-my-house.tar user@server_ip:/home/user/
scp docker-compose.yml user@server_ip:/home/user/
```

### 方法二：使用 rsync
```bash
rsync -avz --progress welcome-to-my-house.tar user@server_ip:/home/user/
```

### 方法三：使用 FTP/SFTP
使用 FileZilla 或其他 FTP 客户端上传文件

---

## 📥 步骤 2: 在目标服务器上导入镜像

登录到目标服务器后执行：

```bash
# 导入镜像
docker load -i welcome-to-my-house.tar

# 验证镜像已导入
docker images | grep welcome-to-my-house
```

预期输出：
```
welcome-to-my-house   latest   188b809ff707   1.17GB
```

---

## 🚀 步骤 3: 运行容器

### 方式一：使用 docker run（推荐新手）

```bash
# 创建数据目录
mkdir -p ~/welcome-data/uploads ~/welcome-data/database

# 运行容器
docker run -d \
  --name welcome-to-my-house \
  --restart unless-stopped \
  -p 61150:3001 \
  -v ~/welcome-data/uploads:/app/backend/uploads \
  -v ~/welcome-data/database:/app/backend/database \
  welcome-to-my-house:latest

# 查看容器状态
docker ps | grep welcome-to-my-house

# 查看容器日志
docker logs -f welcome-to-my-house
```

### 方式二：使用 docker-compose（推荐生产环境）

1. 创建工作目录：
```bash
mkdir -p ~/welcome-to-my-house
cd ~/welcome-to-my-house
```

2. 创建 docker-compose.yml 文件（或使用传输的文件）

3. 启动服务：
```bash
docker-compose up -d

# 查看状态
docker-compose ps

# 查看日志
docker-compose logs -f
```

---

## 🌐 步骤 4: 访问应用

打开浏览器访问：
- 本地访问: `http://localhost:61150`
- 远程访问: `http://服务器IP:61150`

如果无法访问，检查防火墙设置：

### Ubuntu/Debian (UFW):
```bash
sudo ufw allow 61150/tcp
sudo ufw reload
```

### CentOS/RHEL (firewalld):
```bash
sudo firewall-cmd --permanent --add-port=61150/tcp
sudo firewall-cmd --reload
```

---

## 🔐 步骤 5: 配置 API 密钥（重要）

应用需要配置 API 密钥才能正常工作。有两种方法：

### 方法一：进入容器修改配置文件

```bash
# 进入容器
docker exec -it welcome-to-my-house sh

# 编辑后端配置
vi /app/backend/.env

# 编辑前端配置
vi /app/frontend/config.js

# 退出容器
exit

# 重启容器使配置生效
docker restart welcome-to-my-house
```

### 方法二：通过环境变量传递（推荐）

删除现有容器并重新创建：
```bash
docker rm -f welcome-to-my-house

docker run -d \
  --name welcome-to-my-house \
  --restart unless-stopped \
  -p 61150:61150 \
  -e STEPFUN_API_KEY=你的StepFun_API_Key \
  -e AMAP_API_KEY=你的高德地图_API_Key \
  -e MODELSCOPE_TOKEN=你的ModelScope_Token \
  -v ~/welcome-data/uploads:/app/backend/uploads \
  -v ~/welcome-data/database:/app/backend/database \
  welcome-to-my-house:latest
```

---

## 📊 管理命令速查表

### 容器管理
```bash
# 启动容器
docker start welcome-to-my-house

# 停止容器
docker stop welcome-to-my-house

# 重启容器
docker restart welcome-to-my-house

# 删除容器
docker rm -f welcome-to-my-house

# 查看容器日志
docker logs -f welcome-to-my-house

# 查看容器资源占用
docker stats welcome-to-my-house

# 进入容器调试
docker exec -it welcome-to-my-house sh
```

### 镜像管理
```bash
# 查看镜像
docker images welcome-to-my-house

# 删除镜像
docker rmi welcome-to-my-house:latest

# 清理未使用的镜像
docker image prune -a
```

### 数据备份
```bash
# 备份上传文件
tar -czf uploads-backup.tar.gz ~/welcome-data/uploads/

# 备份数据库
cp ~/welcome-data/database/myhouse.db ~/welcome-data/database/myhouse.db.backup

# 恢复数据
docker stop welcome-to-my-house
cp ~/welcome-data/database/myhouse.db.backup ~/welcome-data/database/myhouse.db
docker start welcome-to-my-house
```

---

## 🔧 故障排除

### 问题 1: 容器启动失败

```bash
# 查看详细错误信息
docker logs welcome-to-my-house

# 检查容器状态
docker ps -a | grep welcome-to-my-house

# 检查镜像是否正确导入
docker images | grep welcome-to-my-house
```

### 问题 2: 端口被占用

```bash
# 检查端口占用
netstat -tulnp | grep 61150
# 或
lsof -i :61150

# 使用其他端口（61150-61155 可选）
docker run -p 61151:3001 ...  # 使用 61151 端口访问
```

### 问题 3: 无法访问应用

1. 检查容器是否运行：`docker ps`
2. 检查防火墙设置
3. 检查服务器安全组规则（云服务器）
4. 确认容器内应用正常启动：`docker logs welcome-to-my-house`

### 问题 4: 数据丢失

确保使用了 volume 挂载：
```bash
-v ~/welcome-data/uploads:/app/backend/uploads \
-v ~/welcome-data/database:/app/backend/database
```

### 问题 5: API 调用失败

1. 检查 API 密钥是否正确配置
2. 查看容器日志确认错误信息
3. 进入容器检查配置文件：
   ```bash
   docker exec -it welcome-to-my-house sh
   cat /app/backend/.env
   cat /app/frontend/config.js
   ```

---

## 🌟 生产环境优化建议

### 1. 使用反向代理（Nginx）

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:61150;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### 2. 配置 HTTPS (Let's Encrypt)

```bash
sudo apt-get install certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

### 3. 设置自动启动

容器已配置 `--restart unless-stopped`，会在服务器重启后自动启动。

### 4. 定期备份

创建定时任务：
```bash
crontab -e

# 每天凌晨2点备份数据库
0 2 * * * cp ~/welcome-data/database/myhouse.db ~/backups/myhouse-$(date +\%Y\%m\%d).db

# 每周备份上传文件
0 3 * * 0 tar -czf ~/backups/uploads-$(date +\%Y\%m\%d).tar.gz ~/welcome-data/uploads/
```

### 5. 监控日志大小

```bash
# 限制日志大小
docker run --log-opt max-size=10m --log-opt max-file=3 ...
```

---

## 📞 技术支持

如果遇到问题：
1. 查看容器日志：`docker logs welcome-to-my-house`
2. 检查官方文档：README.md
3. 查看故障排除指南：故障排除指南.md

---

## 📝 更新应用

当有新版本镜像时：

```bash
# 1. 停止并删除旧容器
docker stop welcome-to-my-house
docker rm welcome-to-my-house

# 2. 导入新镜像
docker load -i welcome-to-my-house-new.tar

# 3. 启动新容器（使用相同的 volume）
docker run -d \
  --name welcome-to-my-house \
  --restart unless-stopped \
  -p 61150:3001 \
  -v ~/welcome-data/uploads:/app/backend/uploads \
  -v ~/welcome-data/database:/app/backend/database \
  welcome-to-my-house:latest
```

---

**祝部署顺利！🎉**
