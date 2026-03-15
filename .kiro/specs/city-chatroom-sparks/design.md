# Design Document: 城市聊天室和火花功能

**时间**: 2026-03-08 02:45  
**状态**: 设计阶段

---

## Overview

本设计文档描述了城市聊天室和火花功能的技术实现方案。该功能允许用户在发布记忆到世界时，自动匹配该城市的其他用户，创建临时聊天室，让数字分身进行对话，并提取对话中的"火花"展示在"我的房间"Tab。

核心特点：
- 基于城市级别的用户匹配
- 临时聊天室（不保存数据）
- 图片理解（StepFun API）
- AI 对话生成（DeepSeek API）
- 火花提取和展示

---

## Architecture

### 系统架构图

```
┌─────────────────────────────────────────────────────────────┐
│                        Frontend                              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │ Memories Tab │  │Agent Travel  │  │  Room Tab    │      │
│  │              │  │   Page       │  │              │      │
│  │ [发布记忆]   │  │ ┌──────────┐ │  │ [火花展示]   │      │
│  │              │──▶│ │聊天室UI  │ │  │              │      │
│  └──────────────┘  │ └──────────┘ │  └──────────────┘      │
│                    └──────────────┘                          │
└─────────────────────────────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                        Backend API                           │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │ Chatroom API │  │ Image API    │  │ Spark API    │      │
│  │              │  │              │  │              │      │
│  │ - 匹配用户   │  │ - 图片理解   │  │ - 提取火花   │      │
│  │ - 生成对话   │  │ - 存储描述   │  │ - 保存火花   │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└─────────────────────────────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                     External Services                        │
│  ┌──────────────┐  ┌──────────────┐                         │
│  │ StepFun API  │  │ DeepSeek API │                         │
│  │              │  │              │                         │
│  │ - 图片理解   │  │ - 对话生成   │                         │
│  │              │  │ - 火花提取   │                         │
│  └──────────────┘  └──────────────┘                         │
└─────────────────────────────────────────────────────────────┘
```

---

## Components and Interfaces

### 1. 数据库扩展

#### 1.1 journeys 表扩展

```sql
-- 添加 city 字段
ALTER TABLE journeys ADD COLUMN city TEXT;

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_journeys_city ON journeys(city);
CREATE INDEX IF NOT EXISTS idx_journeys_city_public ON journeys(city, is_public);
```

#### 1.2 image_descriptions 表

```sql
CREATE TABLE IF NOT EXISTS image_descriptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    journey_id INTEGER NOT NULL,
    image_url TEXT NOT NULL,
    description TEXT NOT NULL,
    model TEXT DEFAULT 'step-1o-turbo-vision',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (journey_id) REFERENCES journeys(id),
    UNIQUE(image_url)
);

CREATE INDEX IF NOT EXISTS idx_image_descriptions_journey_id ON image_descriptions(journey_id);
CREATE INDEX IF NOT EXISTS idx_image_descriptions_image_url ON image_descriptions(image_url);
```

#### 1.3 conversation_sparks 表

```sql
CREATE TABLE IF NOT EXISTS conversation_sparks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    other_user_id INTEGER NOT NULL,
    city TEXT NOT NULL,
    conversation_data TEXT NOT NULL,
    spark_content TEXT NOT NULL,
    spark_reason TEXT,
    emotion_tag TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (other_user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_conversation_sparks_user_id ON conversation_sparks(user_id);
CREATE INDEX IF NOT EXISTS idx_conversation_sparks_created_at ON conversation_sparks(created_at);
```

### 2. 后端服务

#### 2.1 StepFun 图片理解服务

**文件**: `src/backend/services/stepfun-vision.js`

```javascript
/**
 * 调用 StepFun 图片理解 API
 * @param {string} imageUrl - 图片 URL
 * @param {string} prompt - 提示词（可选）
 * @returns {Promise<string>} - 图片描述
 */
async function analyzeImage(imageUrl, prompt = '请详细描述这张图片中的内容，包括场景、物体、氛围等，100-200字')
```

**实现要点**：
- 使用 `step-1o-turbo-vision` 模型
- 默认开启 `detail: "high"` 模式
- 超时时间：10秒
- 失败兜底：返回"图片内容"

#### 2.2 城市聊天室服务

**文件**: `src/backend/services/city-chatroom.js`

```javascript
/**
 * 匹配城市用户
 * @param {string} city - 城市名称
 * @param {number} currentUserId - 当前用户ID
 * @returns {Promise<Array>} - 用户列表
 */
async function matchCityUsers(city, currentUserId)

/**
 * 构建用户 AI Agent 数据
 * @param {number} userId - 用户ID
 * @param {string} city - 城市名称
 * @returns {Promise<Object>} - AI Agent 数据
 */
async function buildUserAgent(userId, city)

/**
 * 生成数字分身对话
 * @param {Object} user1Agent - 用户1的AI Agent数据
 * @param {Object} user2Agent - 用户2的AI Agent数据
 * @param {string} city - 城市名称
 * @returns {Promise<Array>} - 对话数组
 */
async function generateConversation(user1Agent, user2Agent, city)

/**
 * 提取对话火花
 * @param {Array} conversation - 对话数组
 * @param {string} city - 城市名称
 * @returns {Promise<Array>} - 火花数组
 */
async function extractSparks(conversation, city)
```

### 3. 后端 API 路由

#### 3.1 图片理解 API

```
POST /api/images/analyze
```

**请求体**：
```json
{
  "imageUrl": "http://localhost:7860/uploads/xxx.jpg",
  "journeyId": 123
}
```

**响应**：
```json
{
  "success": true,
  "data": {
    "description": "图片描述内容...",
    "cached": false
  }
}
```

#### 3.2 城市聊天室匹配 API

```
POST /api/chatrooms/match
```

**请求体**：
```json
{
  "city": "南京",
  "userId": 19
}
```

**响应**：
```json
{
  "success": true,
  "data": {
    "hasUsers": true,
    "users": [
      {
        "id": 20,
        "username": "eryu",
        "nickname": "eryu",
        "avatar": "...",
        "journeyCount": 3
      }
    ]
  }
}
```

#### 3.3 生成聊天室对话 API

```
POST /api/chatrooms/generate-conversations
```

**请求体**：
```json
{
  "city": "南京",
  "userId": 19,
  "otherUserIds": [20, 21]
}
```

**响应**：
```json
{
  "success": true,
  "data": {
    "conversations": [
      {
        "otherUser": {
          "id": 20,
          "username": "eryu",
          "nickname": "eryu"
        },
        "messages": [
          {"speaker": "youyi", "content": "..."},
          {"speaker": "eryu", "content": "..."}
        ],
        "sparks": [
          {
            "content": "对话片段...",
            "reason": "火花原因",
            "emotion_tag": "共鸣"
          }
        ]
      }
    ]
  }
}
```

#### 3.4 获取用户火花列表 API

```
GET /api/sparks/user/:userId
```

**响应**：
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "otherUser": {
        "id": 20,
        "username": "eryu",
        "nickname": "eryu",
        "avatar": "..."
      },
      "city": "南京",
      "sparkContent": "对话片段...",
      "sparkReason": "火花原因",
      "emotionTag": "共鸣",
      "conversationData": "[...]",
      "createdAt": "2026-03-08 10:00:00"
    }
  ]
}
```

### 4. 前端组件

#### 4.1 聊天室 UI 组件（Agent Travel 页面）

**位置**: `src/frontend/js/agent-travel-app.js`

**状态管理**：
```javascript
AppState.cityChat room = {
  isOpen: false,
  city: null,
  conversations: [],
  loading: false,
  error: null
};
```

**核心函数**：
```javascript
// 打开聊天室
async function openCityChatroom(city, userId)

// 关闭聊天室
function closeCityChatroom()

// 渲染聊天室 UI
function renderChatroomUI(conversations)

// 显示空状态
function showEmptyChatroom(city)
```

**UI 布局**：
```html
<!-- 聊天室容器（右侧固定） -->
<div id="cityChatroomContainer" class="city-chatroom-container">
  <!-- 加载状态 -->
  <div class="chatroom-loading">
    <i class="ri-loader-4-line animate-spin"></i>
    <span>正在匹配城市旅行者...</span>
  </div>
  
  <!-- 对话列表 -->
  <div class="chatroom-conversations">
    <div class="conversation-card">
      <div class="conversation-header">
        <img src="avatar" />
        <div class="user-info">
          <div class="username">@eryu</div>
          <div class="city">📍 南京</div>
        </div>
      </div>
      <div class="conversation-messages">
        <div class="message message-self">
          <span class="speaker">我：</span>
          <span class="content">你也来南京了？</span>
        </div>
        <div class="message message-other">
          <span class="speaker">eryu：</span>
          <span class="content">是啊！南京很美。</span>
        </div>
      </div>
      <div class="conversation-sparks">
        <div class="spark-tag">🔥 共鸣</div>
        <div class="spark-content">都喜欢南京的历史文化</div>
      </div>
    </div>
  </div>
  
  <!-- 空状态 -->
  <div class="chatroom-empty">
    <i class="ri-user-search-line"></i>
    <p>这里还未有人踏足过，你是第一位</p>
  </div>
  
  <!-- 关闭按钮 -->
  <button class="chatroom-close" onclick="closeCityChatroom()">
    <i class="ri-close-line"></i>
  </button>
</div>
```

#### 4.2 火花展示组件（Room Tab）

**位置**: `src/frontend/js/agent-travel-app.js`

**核心函数**：
```javascript
// 刷新 Room Tab
async function refreshRoomTab()

// 加载火花列表
async function loadSparks(userId)

// 渲染火花列表
function renderSparks(sparks)

// 查看完整对话
function viewFullConversation(sparkId)
```

**UI 布局**：
```html
<div class="sparks-container">
  <h2>✨ 旅行火花</h2>
  
  <div class="spark-card">
    <div class="spark-header">
      <img src="avatar" />
      <div>
        <div class="spark-user">与 @eryu 的数字分身</div>
        <div class="spark-location">📍 南京 · 2026-03-08</div>
      </div>
    </div>
    
    <div class="spark-content">
      <div class="spark-tag">🔥 共鸣</div>
      <p>"都喜欢南京的历史文化..."</p>
    </div>
    
    <div class="spark-actions">
      <button onclick="viewFullConversation(1)">查看完整对话</button>
      <button onclick="showComingSoon()">继续聊天</button>
    </div>
  </div>
</div>
```

---

## Data Models

### 1. AI Agent 数据结构

```json
{
  "userId": 19,
  "username": "youyi",
  "nickname": "youyi",
  "city": "南京",
  "memories": [
    {
      "category": "个人信息",
      "title": "基本信息",
      "content": "出生年份：2003年，家乡：南京"
    },
    {
      "category": "兴趣爱好",
      "title": "旅行爱好",
      "content": "喜欢历史文化，喜欢早起看日出"
    }
  ],
  "journeys": [
    {
      "location": "夫子庙",
      "moodDetail": "夜景很美，人很多",
      "images": [
        {
          "url": "http://localhost:7860/uploads/xxx.jpg",
          "description": "夜晚的夫子庙灯火通明，秦淮河上游船往来..."
        }
      ]
    },
    {
      "location": "中山陵",
      "moodDetail": "爬了很多台阶，但风景值得",
      "images": [
        {
          "url": "http://localhost:7860/uploads/yyy.jpg",
          "description": "中山陵庄严肃穆，台阶层层递进..."
        }
      ]
    }
  ]
}
```

### 2. 对话数据结构

```json
[
  {
    "speaker": "youyi",
    "content": "你也来南京了？我去了夫子庙，夜景特别美！"
  },
  {
    "speaker": "eryu",
    "content": "是啊！我也去了夫子庙，秦淮河的夜景确实很美。"
  },
  {
    "speaker": "youyi",
    "content": "对对对！而且我还去了中山陵，爬了好多台阶。"
  },
  {
    "speaker": "eryu",
    "content": "中山陵我也去了，风景确实值得。"
  },
  {
    "speaker": "youyi",
    "content": "看来我们都喜欢南京的历史文化😊"
  }
]
```

### 3. 火花数据结构

```json
[
  {
    "content": "你也去了夫子庙？我也是！秦淮河的夜景特别美...",
    "reason": "双方都去了夫子庙，有共同的旅行体验",
    "emotionTag": "共鸣"
  },
  {
    "content": "看来我们都喜欢南京的历史文化😊",
    "reason": "双方都对历史文化感兴趣",
    "emotionTag": "契合"
  }
]
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: 城市字段完整性
*For any* journey 记录，如果 is_public=1，则 city 字段不能为空

**Validates: Requirements 1.3**

### Property 2: 图片描述唯一性
*For any* 图片 URL，在 image_descriptions 表中最多只有一条记录

**Validates: Requirements 2.4**

### Property 3: 用户匹配排除性
*For any* 城市聊天室匹配请求，返回的用户列表不包含当前用户自己

**Validates: Requirements 3.5**

### Property 4: AI Agent 数据完整性
*For any* 用户在某城市的 AI Agent 数据，必须包含该用户的 memories 和该城市的所有 journeys

**Validates: Requirements 4.2, 4.3**

### Property 5: 对话轮数限制
*For any* 生成的对话，消息数量应在 3-5 条之间

**Validates: Requirements 5.3**

### Property 6: 火花数量限制
*For any* 对话，提取的火花数量应在 1-3 个之间

**Validates: Requirements 6.2**

### Property 7: 临时数据清除
*For any* 聊天室关闭操作，AppState.cityChatroom 中的所有数据应被清空

**Validates: Requirements 9.2**

### Property 8: 火花持久化
*For any* 生成的火花，应被保存到 conversation_sparks 表

**Validates: Requirements 9.5**

### Property 9: 图片理解超时处理
*For any* 图片理解 API 调用，如果超过 10 秒未响应，应返回默认描述

**Validates: Requirements 10.3**

### Property 10: 用户数量限制
*For any* 城市聊天室，最多匹配 5 个其他用户

**Validates: Requirements 10.5**

---

## Error Handling

### 1. 图片理解失败

**场景**：StepFun API 调用失败或超时

**处理**：
- 记录错误日志
- 返回默认描述："图片内容"
- 继续后续流程（不阻塞）

### 2. 对话生成失败

**场景**：DeepSeek API 调用失败或超时

**处理**：
- 记录错误日志
- 返回默认对话：`[{"speaker": "user1", "content": "你好，我也来过这个城市"}]`
- 继续后续流程

### 3. 火花提取失败

**场景**：DeepSeek API 调用失败或无法提取火花

**处理**：
- 记录错误日志
- 返回空数组 `[]`
- 不保存火花到数据库

### 4. 城市字段缺失

**场景**：journey 记录没有 city 字段

**处理**：
- 尝试从 location_name 推断城市（使用高德地图 API）
- 如果推断失败，提示用户手动选择城市
- 不允许发布没有 city 的记忆

### 5. 无匹配用户

**场景**：该城市没有其他用户的记忆

**处理**：
- 返回 `hasUsers: false`
- 前端显示："这里还未有人踏足过，你是第一位"
- 不生成对话和火花

---

## Testing Strategy

### 1. 单元测试

**测试框架**：Jest

**测试文件**：
- `src/backend/services/stepfun-vision.test.js`
- `src/backend/services/city-chatroom.test.js`
- `src/backend/routes/chatrooms.test.js`

**测试用例**：
- 图片理解 API 调用成功
- 图片理解 API 调用失败（超时）
- 城市用户匹配（有用户）
- 城市用户匹配（无用户）
- AI Agent 数据构建
- 对话生成
- 火花提取

### 2. 属性测试

**测试框架**：fast-check

**测试文件**：
- `src/backend/services/city-chatroom.pbt.test.js`

**测试用例**：
- Property 1: 城市字段完整性
- Property 3: 用户匹配排除性
- Property 5: 对话轮数限制
- Property 6: 火花数量限制
- Property 10: 用户数量限制

### 3. 集成测试

**测试场景**：
- 用户发布记忆 → 匹配城市用户 → 生成对话 → 提取火花 → 保存火花
- 用户打开聊天室 → 显示对话 → 关闭聊天室 → 数据清除
- 用户查看火花列表 → 查看完整对话

---

**创建时间**: 2026-03-08 02:45  
**下一步**: 等待用户确认设计，然后创建 tasks.md
