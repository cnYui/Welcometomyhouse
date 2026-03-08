# 城市聊天室和火花功能 API 文档

## 概述

本文档描述城市聊天室和火花功能的所有 API 接口，包括请求/响应格式和错误码。

---

## 1. 城市聊天室 API

### 1.1 匹配城市用户

匹配指定城市的其他用户，用于创建临时聊天室。

**接口地址**: `POST /api/chatrooms/match`

**请求参数**:

```json
{
  "city": "南京",
  "userId": 19
}
```

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| city | string | 是 | 城市名称 |
| userId | number | 是 | 当前用户ID |

**成功响应** (200):

```json
{
  "success": true,
  "data": {
    "hasUsers": true,
    "users": [
      {
        "id": 20,
        "username": "eryu",
        "nickname": "二鱼",
        "avatar": "https://example.com/avatar.jpg",
        "journeyCount": 5
      }
    ],
    "message": ""
  }
}
```

**无匹配用户响应** (200):

```json
{
  "success": true,
  "data": {
    "hasUsers": false,
    "users": [],
    "message": "这里还未有人踏足过，你是第一位"
  }
}
```

**错误响应** (400):

```json
{
  "success": false,
  "error": "缺少必需参数: city, userId"
}
```

---

### 1.2 生成对话和火花

为当前用户和匹配的其他用户生成数字分身对话，并提取火花。

**接口地址**: `POST /api/chatrooms/generate-conversations`

**请求参数**:

```json
{
  "city": "南京",
  "userId": 19,
  "otherUserIds": [20, 21]
}
```

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| city | string | 是 | 城市名称 |
| userId | number | 是 | 当前用户ID |
| otherUserIds | array | 是 | 其他用户ID数组（最多5个） |

**成功响应** (200):

```json
{
  "success": true,
  "data": {
    "conversations": [
      {
        "otherUser": {
          "id": 20,
          "username": "eryu",
          "nickname": "二鱼",
          "avatar": "https://example.com/avatar.jpg"
        },
        "messages": [
          {
            "speaker": "youyi",
            "content": "你也来南京了？我去了夫子庙，夜景特别美！"
          },
          {
            "speaker": "eryu",
            "content": "是啊！我也去了夫子庙，秦淮河的夜景确实很美。"
          }
        ],
        "sparks": [
          {
            "content": "你也去了夫子庙？我也是！秦淮河的夜景特别美...",
            "reason": "双方都去了夫子庙，有共同的旅行体验",
            "emotionTag": "共鸣"
          }
        ]
      }
    ]
  }
}
```

**错误响应** (400):

```json
{
  "success": false,
  "error": "缺少必需参数: city, userId, otherUserIds"
}
```

**错误响应** (500):

```json
{
  "success": false,
  "error": "生成对话失败: [错误详情]"
}
```

---

## 2. 火花 API

### 2.1 保存火花

将对话中的火花保存到数据库。

**接口地址**: `POST /api/sparks`

**请求参数**:

```json
{
  "userId": 19,
  "otherUserId": 20,
  "city": "南京",
  "conversation": [
    {
      "speaker": "youyi",
      "content": "你也来南京了？"
    },
    {
      "speaker": "eryu",
      "content": "是啊！这里很美。"
    }
  ],
  "spark": {
    "content": "你也去了夫子庙？我也是！",
    "reason": "双方都去了夫子庙",
    "emotionTag": "共鸣"
  }
}
```

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| userId | number | 是 | 当前用户ID |
| otherUserId | number | 是 | 对方用户ID |
| city | string | 是 | 城市名称 |
| conversation | array | 是 | 完整对话数组 |
| spark | object | 是 | 火花对象 |

**成功响应** (200):

```json
{
  "success": true,
  "data": {
    "sparkId": 123
  }
}
```

**错误响应** (400):

```json
{
  "success": false,
  "error": "缺少必需参数: userId, otherUserId, city, conversation, spark"
}
```

**错误响应** (500):

```json
{
  "success": false,
  "error": "保存火花失败: [错误详情]"
}
```

---

### 2.2 获取用户火花列表

获取指定用户的所有火花记录。

**接口地址**: `GET /api/sparks/user/:userId`

**路径参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| userId | number | 是 | 用户ID |

**查询参数**:

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| limit | number | 否 | 返回数量限制（默认50） |
| offset | number | 否 | 偏移量（默认0） |

**成功响应** (200):

```json
{
  "success": true,
  "data": {
    "sparks": [
      {
        "id": 123,
        "user_id": 19,
        "other_user_id": 20,
        "other_user_nickname": "二鱼",
        "other_user_avatar": "https://example.com/avatar.jpg",
        "city": "南京",
        "conversation": "[{\"speaker\":\"youyi\",\"content\":\"你好\"}]",
        "spark_content": "你也去了夫子庙？我也是！",
        "spark_reason": "双方都去了夫子庙",
        "emotion_tag": "共鸣",
        "created_at": "2026-03-08 12:00:00"
      }
    ],
    "total": 10
  }
}
```

**错误响应** (404):

```json
{
  "success": false,
  "error": "用户不存在"
}
```

**错误响应** (500):

```json
{
  "success": false,
  "error": "查询火花失败: [错误详情]"
}
```

---

## 3. 图片理解 API

### 3.1 分析图片

使用 StepFun API 分析图片内容，返回文字描述。

**接口地址**: `POST /api/images/analyze`

**请求参数**:

```json
{
  "imageUrl": "https://example.com/image.jpg",
  "journeyId": 123
}
```

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| imageUrl | string | 是 | 图片URL |
| journeyId | number | 否 | 关联的旅程ID |

**成功响应** (200):

```json
{
  "success": true,
  "data": {
    "description": "这是一张夜晚的夫子庙照片，秦淮河上灯火通明，游船穿梭其间...",
    "cached": false
  }
}
```

**缓存命中响应** (200):

```json
{
  "success": true,
  "data": {
    "description": "这是一张夜晚的夫子庙照片...",
    "cached": true
  }
}
```

**错误响应** (400):

```json
{
  "success": false,
  "error": "缺少必需参数: imageUrl"
}
```

**错误响应** (500):

```json
{
  "success": false,
  "error": "图片分析失败: [错误详情]"
}
```

---

## 4. 错误码说明

| 错误码 | 说明 |
|--------|------|
| 400 | 请求参数错误或缺少必需参数 |
| 401 | 未授权（需要登录） |
| 404 | 资源不存在 |
| 500 | 服务器内部错误 |
| 503 | 外部服务不可用（如 DeepSeek API、StepFun API） |

---

## 5. 通用响应格式

所有 API 响应都遵循以下格式：

**成功响应**:

```json
{
  "success": true,
  "data": {
    // 具体数据
  }
}
```

**错误响应**:

```json
{
  "success": false,
  "error": "错误信息"
}
```

---

## 6. 认证说明

部分 API 需要用户认证，需要在请求头中包含认证信息：

```
Authorization: Bearer <token>
```

或使用 Cookie 认证（如果已登录）。

---

## 7. 限流说明

为保护服务器资源，以下 API 有限流限制：

- `/api/chatrooms/generate-conversations`: 每用户每分钟最多 5 次
- `/api/images/analyze`: 每用户每分钟最多 10 次

超过限流后会返回 429 错误：

```json
{
  "success": false,
  "error": "请求过于频繁，请稍后再试"
}
```

---

## 8. 示例代码

### JavaScript (Fetch API)

```javascript
// 匹配城市用户
async function matchCityUsers(city, userId) {
  const response = await fetch('/api/chatrooms/match', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ city, userId })
  });
  
  const data = await response.json();
  return data;
}

// 生成对话
async function generateConversations(city, userId, otherUserIds) {
  const response = await fetch('/api/chatrooms/generate-conversations', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ city, userId, otherUserIds })
  });
  
  const data = await response.json();
  return data;
}

// 获取火花列表
async function getSparks(userId) {
  const response = await fetch(`/api/sparks/user/${userId}`);
  const data = await response.json();
  return data;
}
```

---

**文档版本**: 1.0  
**最后更新**: 2026-03-08  
**维护者**: Agent Travel 开发团队
