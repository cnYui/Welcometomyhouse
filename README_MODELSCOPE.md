# Welcome to my house - 魔搭创空间部署指南

## 📦 项目简介

一个基于 AI 的旅行日记和城市聊天室应用，支持智能旅行规划、自动日记生成、城市聊天室等功能。

## 🚀 部署步骤

### 快速部署（推荐）

#### Windows 用户
```bash
deploy.bat
```

#### Linux/Mac 用户
```bash
chmod +x deploy.sh
./deploy.sh
```

### 手动部署

#### Step 1: 克隆项目空间

```bash
git lfs install
git clone http://oauth2:ms-f8900c6f-0f47-4e59-9974-d328c1dcef73@www.modelscope.cn/studios/xiaobianfuai/Welcome_to_my_house.git
cd Welcome_to_my_house
```

#### Step 2: 确认文件已创建

确保以下文件存在：
- ✅ `app.py` - Gradio 应用入口
- ✅ `Dockerfile` - Docker 构建文件
- ✅ `requirements.txt` - Python 依赖
- ✅ `.gitignore` - Git 忽略文件
- ✅ `src/backend/.env` - 环境变量配置

#### Step 3: 提交文件到魔搭

```bash
git add app.py Dockerfile requirements.txt .gitignore README_MODELSCOPE.md
git add src/backend/.env package.json
git commit -m "Deploy to ModelScope: Add deployment files and configuration"
git push
```

#### Step 4: 在魔搭创空间等待部署

1. 访问魔搭创空间: https://www.modelscope.cn/studios/xiaobianfuai/Welcome_to_my_house
2. 等待自动构建和部署（通常需要 3-5 分钟）
3. 查看构建日志，确认没有错误
4. 部署完成后，会显示公网访问地址

#### Step 5: 访问应用

部署成功后，你会看到 Gradio 界面。要访问实际应用：

- **方式1**: 在浏览器中访问 `{创空间地址}/proxy/3100/agent-travel.html`
- **方式2**: 点击 Gradio 界面中的"打开前端页面"按钮

## 🔧 配置说明

### 环境变量

在魔搭创空间的设置中添加以下环境变量：

```
DEEPSEEK_API_KEY=sk-1080b4d747534e2c8dc94703f2d29d0e
AMAP_API_KEY=eff8ab024dd806b392d1216eb0f7abdb
AMAP_SECURITY_JS_CODE=a096728c5e8eadaf7b4c2d88b2ea9f26
```

### 端口配置

- **Gradio 界面**: 7860 (主端口)
- **后端 API**: 7860
- **前端静态文件**: 3100

## 📖 使用说明

### 访问应用

部署完成后，你会看到一个 Gradio 界面，包含：
- 项目介绍
- 功能特性说明
- 访问链接

### 测试账号

- 用户名: `youyi`
- 密码: `123456`

### 主要功能

1. **旅行规划**
   - 选择出发地和目的地
   - AI 生成个性化旅行计划
   - 自动推进旅程（每个景点5秒）

2. **旅行日记**
   - 自动生成每日旅行日记
   - 基于用户记忆和旅程内容
   - 支持查看历史日记

3. **城市聊天室**
   - 发布公开行程到世界地图
   - 自动匹配同城旅行者
   - AI 生成群聊对话
   - 流式动画效果
   - 分身/真人模式切换

4. **对话火花**
   - 自动提取对话中的共鸣点
   - 显示火花原因和情感标签
   - 保存到数据库

## 🛠️ 技术架构

### 前端
- HTML5, CSS3, JavaScript
- Leaflet.js (地图)
- Neo-Brutalism 设计风格

### 后端
- Node.js + Express
- SQLite 数据库
- DeepSeek AI API
- 高德地图 API

### 部署
- Docker 容器化
- Gradio 界面包装
- 魔搭创空间托管

## 📊 项目结构

```
Welcome_to_my_house/
├── app.py                      # Gradio 入口
├── Dockerfile                  # Docker 配置
├── requirements.txt            # Python 依赖
├── src/
│   ├── backend/               # 后端代码
│   │   ├── server.js         # Express 服务器
│   │   ├── routes/           # API 路由
│   │   ├── services/         # 业务逻辑
│   │   └── database/         # 数据库
│   └── frontend/             # 前端代码
│       ├── agent-travel.html # 主页面
│       ├── js/               # JavaScript
│       └── css/              # 样式文件
└── docs/                     # 文档
```

## 🐛 故障排查

### 部署相关问题

#### 问题1: Git 推送失败

**可能原因**:
- 没有配置 Git 凭据
- 网络连接问题
- 仓库权限不足

**解决方案**:
```bash
# 检查 Git 配置
git config --list

# 重新配置远程仓库
git remote set-url origin http://oauth2:ms-f8900c6f-0f47-4e59-9974-d328c1dcef73@www.modelscope.cn/studios/xiaobianfuai/Welcome_to_my_house.git

# 再次推送
git push
```

#### 问题2: Docker 构建失败

**可能原因**:
- Dockerfile 语法错误
- 依赖安装失败
- 网络超时

**解决方案**:
- 查看魔搭创空间的构建日志
- 检查 Dockerfile 中的命令
- 确认 Node.js 和 Python 版本兼容

#### 问题3: 应用启动失败

**可能原因**:
- 端口冲突
- 环境变量缺失
- 数据库初始化失败

**解决方案**:
- 检查容器日志
- 确认 `.env` 文件已提交
- 验证数据库目录权限

### 运行时问题

#### 问题1: 后端服务无法启动

**解决方案**:
- 检查 Node.js 是否正确安装
- 检查 `src/backend/node_modules` 是否存在
- 查看容器日志

### 问题2: 前端页面无法访问

**解决方案**:
- 确认端口 3100 已开放
- 检查静态文件服务是否启动
- 使用魔搭提供的公网地址

### 问题3: AI 功能不工作

**解决方案**:
- 检查 `DEEPSEEK_API_KEY` 环境变量
- 确认 API Key 有效
- 查看后端日志

### 问题4: 地图不显示

**解决方案**:
- 检查高德地图 API Key
- 确认网络连接正常
- 使用浏览器开发者工具查看错误

## 📝 更新日志

### 2026-03-08
- ✅ 添加魔搭创空间部署支持
- ✅ 创建 Gradio 界面包装
- ✅ 优化 Docker 配置
- ✅ 添加部署文档

### 功能完成
- ✅ 城市聊天室群聊功能
- ✅ 流式动画效果
- ✅ 分身/真人模式切换
- ✅ 对话火花提取
- ✅ 旅行时间优化（5秒/景点）

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

## 📄 许可证

MIT License

## 📧 联系方式

- 魔搭创空间: https://www.modelscope.cn/studios/xiaobianfuai/Welcome_to_my_house
- GitHub: (待添加)

---

💡 **提示**: 首次部署可能需要较长时间，请耐心等待构建完成。
