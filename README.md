# 🏠 Welcome to my house

> 欢迎来到，我的主场 - AI驱动的生活记录和电影大片生成平台

[![ModelScope](https://img.shields.io/badge/ModelScope-创空间-blue)](https://www.modelscope.cn/studios/wyyyer/Welcome_to_my_house)

**版本:** v2.1 Final  
**状态:** ✅ 生产就绪

---

## ✨ 核心功能

- 📍 **行程记录** - 图片+地点+语音+14种心情emoji
- 🎬 **AI大片生成** - step-3多模态分析+经典台词仿写+拉伸式字幕
- ❤️ **收藏管理** - 一键收藏喜爱的大片
- 🗺️ **地图展示** - 高德地图API+智能城市识别（100+景点）
- 👥 **好友互动** - 共同地点发现+评论社交

---

## 🚀 快速开始

### 本地开发

```bash
# 1. 克隆项目
git clone http://oauth2:YOUR_TOKEN@www.modelscope.cn/studios/wyyyer/Welcome_to_my_house.git
cd Welcome_to_my_house

# 2. 配置环境变量
cp .env.example backend/.env
# 编辑 backend/.env 填入你的API密钥

# 3. 安装依赖
cd backend
npm install

# 4. 启动服务器
npm start

# 5. 访问应用
浏览器打开 http://localhost:7860
```

### 魔搭创空间部署

项目已配置好，可直接在魔搭创空间运行：

1. Fork本创空间
2. 在创空间设置中配置环境变量（API Keys）
3. 点击"运行"即可

---

## 🔑 环境变量配置

需要在魔搭创空间的"设置"中配置以下环境变量：

| 变量名 | 说明 | 获取方式 |
|--------|------|---------|
| `STEPFUN_API_KEY` | 阶跃星辰API密钥 | https://platform.stepfun.com |
| `MODELSCOPE_TOKEN` | 魔搭Token | https://www.modelscope.cn/my/myaccesstoken |
| `DOUBAO_API_KEY` | 火山引擎API密钥 | https://console.volcengine.com |
| `AMAP_API_KEY` | 高德地图Key | https://lbs.amap.com/api/javascript-api-v2/guide/abc/prepare |
| `AMAP_SECURITY_JS_CODE` | 高德安全密钥 | 同上 |

其他配置项（可选）：
- `HOST` - 监听地址（默认: 0.0.0.0）
- `PORT` - 端口（默认: 7860）
- `NODE_ENV` - 环境（默认: production）

---

## 🛠️ 技术栈

### 前端
- HTML5 + CSS3 + JavaScript (ES6+)
- Neo-Brutalism设计风格
- CSS Grid响应式布局
- RemixIcon 4.6.0
- 高德地图JavaScript API 2.0

### 后端
- Node.js + Express
- SQLite (better-sqlite3)
- Multer (文件上传)
- Sharp (图片处理)

### AI服务
- **step-3** - 多模态分析（阶跃星辰）
- **Doubao-Seedream-4.5** - 图片编辑（火山引擎）
- **Qwen-Image-Edit-2511** - 图片编辑备用（魔搭）
- **step-tts-2** - 语音合成（阶跃星辰）
- **step-asr** - 语音识别（阶跃星辰）
- **Sharp** - 本地图片处理（兜底）

---

## 📁 项目结构

```
Welcome_to_my_house/
├── app.py                    # Python入口（魔搭创空间）
├── Dockerfile                # Docker配置
├── requirements.txt          # Python依赖
├── .gitignore               # Git忽略文件
│
├── backend/                 # Node.js后端
│   ├── server.js           # Express服务器
│   ├── package.json        # Node依赖
│   ├── .env                # 环境变量（不上传）
│   ├── routes/             # API路由（22个接口）
│   ├── services/           # AI服务模块
│   ├── database/           # SQLite数据库
│   └── uploads/            # 文件上传目录
│
└── frontend/               # 前端页面
    ├── *.html             # 5个页面
    ├── css/               # 样式文件
    └── js/                # 脚本文件
```

---

## 🎯 功能特色

### v2.1新特性

- ✅ **响应式布局** - 自适应任何屏幕
- ✅ **收藏功能** - 悬停爱心按钮
- ✅ **14种心情** - 细腻表达情绪
- ✅ **表单验证** - 可爱emoji提醒
- ✅ **素材库** - 11张精美图片的模拟记录
- ✅ **正向心情** - 模拟好友传播正能量

### AI能力

- 🎨 **三级降级策略**: Doubao → Qwen → Sharp (100%成功)
- 🎭 **经典台词仿写**: step-3 + web_search自动创作
- 🎬 **拉伸式字幕**: 图片底部延伸技术
- 🎤 **情绪化语音**: 匹配电影风格

---

## 📊 使用统计

- **代码量**: ~13,000行
- **AI模型**: 6个
- **API接口**: 22个
- **心情emoji**: 14种（模拟好友用7种正向）
- **城市景点**: 100+智能识别

---

## 📝 文档

- [完整交接文档](📋项目交接总结文档-v2.1-最终版.md)
- [快速启动指南](🚀快速启动指南-v2.1.md)
- [v2.1更新日志](📝v2.1更新日志-2026.02.09.md)
- [功能验收清单](✅功能验收清单-v2.1.md)

---

## 🎮 快速体验

1. **上传行程** → 选择14种心情之一
2. **生成大片** → 输入喜欢的影视作品
3. **收藏管理** → 爱心按钮一键收藏
4. **好友互动** → 查看共同地点，发表评论

---

## 📄 许可证

© 2026 Welcome to my house. All Rights Reserved.

---

## 🌟 致谢

感谢以下技术和服务：
- 阶跃星辰 (step-3, step-tts-2, step-asr)
- 火山引擎 (Doubao-Seedream-4.5)
- 阿里魔搭 (Qwen-Image-Edit-2511, ModelScope平台)
- 高德地图 (JavaScript API 2.0)
- RemixIcon (图标库)

---

**让平凡生活活成电影大片！** 🎬✨
