# Requirements Document: 城市聊天室和火花功能

## Introduction

本功能为 Agent Travel 应用添加基于城市的临时聊天室功能。当用户在 Memories 页面发布记忆到世界时，系统会自动匹配该城市的其他用户，创建临时聊天室，让用户的数字分身与其他用户的 AI Agent 进行对话，并提取对话中的"火花"（高光点）展示在"我的房间"Tab。

## Glossary

- **System**: Agent Travel 应用系统
- **User**: 使用应用的真实用户
- **Digital_Avatar**: 用户的数字分身（基于用户记忆和旅行经历生成的 AI Agent）
- **City_Chatroom**: 基于城市的临时聊天室
- **Spark**: 对话中的高光点（情感共鸣、有趣观点、话题契合）
- **Memory**: 用户在 Memories 页面发布的记忆（包含地点、图片、感想）
- **Journey**: 用户的打卡记录（存储在 journeys 表）
- **AI_Agent**: 基于用户数据生成的对话代理
- **Image_Understanding_API**: StepFun 图片理解 API

## Requirements

### Requirement 1: 数据库扩展

**User Story:** 作为系统开发者，我需要扩展数据库结构，以支持城市级别的聊天室功能。

#### Acceptance Criteria

1. WHEN 系统初始化时，THE System SHALL 在 journeys 表中添加 city 字段（TEXT 类型）
2. WHEN 系统初始化时，THE System SHALL 创建 image_descriptions 表用于存储图片的 AI 描述
3. WHEN 用户创建新的 journey 记录时，THE System SHALL 自动从 location_name 推断或要求用户提供 city 字段
4. WHEN 图片理解 API 返回描述时，THE System SHALL 将描述存储到 image_descriptions 表并关联到对应的 journey

### Requirement 2: 图片理解功能

**User Story:** 作为系统，我需要将用户上传的打卡图片转换为文字描述，以便构建更丰富的 AI Agent。

#### Acceptance Criteria

1. WHEN 用户在 Memories 页面发布包含图片的记忆时，THE System SHALL 调用 StepFun 图片理解 API 分析图片
2. WHEN 图片理解 API 调用成功时，THE System SHALL 返回图片的文字描述（100-200字）
3. WHEN 图片理解 API 调用失败时，THE System SHALL 使用默认描述"图片内容"并记录错误日志
4. WHEN 同一图片已有描述时，THE System SHALL 复用已有描述，不重复调用 API
5. WHEN 用户在同一城市有多张图片时，THE System SHALL 异步处理所有图片，不阻塞用户操作

### Requirement 3: 城市聊天室匹配

**User Story:** 作为用户，当我发布记忆到世界时，我希望系统自动匹配该城市的其他用户，以便与他们的数字分身聊天。

#### Acceptance Criteria

1. WHEN 用户在 Memories 页面点击"发布到世界"时，THE System SHALL 提取该记忆的城市信息
2. WHEN 城市信息提取成功时，THE System SHALL 查询该城市是否有其他用户的公开记忆（is_public=1）
3. WHEN 该城市有其他用户的记忆时，THE System SHALL 返回这些用户的列表（去重，同一用户只返回一次）
4. WHEN 该城市没有其他用户的记忆时，THE System SHALL 返回空列表并提示"这里还未有人踏足过，你是第一位"
5. WHEN 查询用户列表时，THE System SHALL 排除当前用户自己

### Requirement 4: AI Agent 构建

**User Story:** 作为系统，我需要为每个用户构建 AI Agent，基于他们在该城市的所有记忆、图片描述和个人记忆。

#### Acceptance Criteria

1. WHEN 系统需要构建某用户的 AI Agent 时，THE System SHALL 获取该用户在该城市的所有公开 journey 记录
2. WHEN 获取 journey 记录时，THE System SHALL 包含每个 journey 的地点名称、心情感想、图片 URL 和图片描述
3. WHEN 获取 journey 记录时，THE System SHALL 获取该用户的所有 memories 记录（category, title, content）
4. WHEN 构建 AI Agent 数据时，THE System SHALL 将记忆、景点感想、图片描述组合成 JSON 格式
5. WHEN AI Agent 数据构建完成时，THE System SHALL 返回包含用户信息、记忆和旅行经历的完整数据结构

### Requirement 5: 数字分身对话生成

**User Story:** 作为用户，我希望我的数字分身能与其他用户的 AI Agent 自动对话，分享旅行体验。

#### Acceptance Criteria

1. WHEN 系统匹配到该城市的其他用户时，THE System SHALL 为当前用户和每个其他用户生成一轮对话
2. WHEN 生成对话时，THE System SHALL 调用 DeepSeek API，传入双方的 AI Agent 数据
3. WHEN 调用 DeepSeek API 时，THE System SHALL 使用对话生成提示词，要求生成 3-5 轮自然对话
4. WHEN 对话生成成功时，THE System SHALL 返回 JSON 格式的对话数组（包含 speaker 和 content）
5. WHEN 对话生成失败时，THE System SHALL 返回默认对话"你好，我也来过这个城市"

### Requirement 6: 火花提取

**User Story:** 作为用户，我希望系统能自动识别对话中的高光点（火花），以便我快速了解与其他用户的共鸣。

#### Acceptance Criteria

1. WHEN 数字分身对话生成完成时，THE System SHALL 调用 DeepSeek API 分析对话内容
2. WHEN 分析对话时，THE System SHALL 提取 1-3 个火花（情感共鸣、有趣观点、话题契合）
3. WHEN 提取火花时，THE System SHALL 为每个火花生成对话片段、火花原因和情感标签
4. WHEN 火花提取成功时，THE System SHALL 返回 JSON 格式的火花数组
5. WHEN 火花提取失败时，THE System SHALL 返回空数组

### Requirement 7: 聊天室 UI 展示（Agent Travel 页面）

**User Story:** 作为用户，当我发布记忆后，我希望在 Agent Travel 页面右侧看到一个临时聊天框，显示与其他用户的对话。

#### Acceptance Criteria

1. WHEN 用户在 Memories 页面发布记忆后，THE System SHALL 在 Agent Travel 页面右侧弹出聊天框
2. WHEN 聊天框弹出时，THE System SHALL 在左侧显示"正在匹配城市旅行者..."加载提示
3. WHEN 系统匹配到其他用户时，THE System SHALL 在聊天框中显示对话内容（用户头像、昵称、对话文字）
4. WHEN 系统未匹配到其他用户时，THE System SHALL 显示"这里还未有人踏足过，你是第一位"
5. WHEN 用户关闭聊天框时，THE System SHALL 清除所有临时数据，不保存到 localStorage
6. WHEN 聊天框显示时，THE System SHALL 不阻塞页面的其他功能（左侧旅行规划正常加载）

### Requirement 8: 火花展示（我的房间 Tab）

**User Story:** 作为用户，我希望在"我的房间"Tab 查看所有与其他用户的火花，并可以查看完整对话。

#### Acceptance Criteria

1. WHEN 用户切换到"我的房间"Tab 时，THE System SHALL 显示所有火花列表
2. WHEN 显示火花时，THE System SHALL 包含对方用户头像、昵称、城市、火花内容、情感标签、时间
3. WHEN 用户点击"查看完整对话"时，THE System SHALL 弹窗显示完整的对话记录
4. WHEN 用户点击"继续聊天"时，THE System SHALL 提示"真人接管功能将在第二版实现"
5. WHEN 火花列表为空时，THE System SHALL 显示"暂无火花，去发布记忆吧"

### Requirement 9: 临时数据管理

**User Story:** 作为系统，我需要确保聊天室数据是临时的，关闭页面后不保留任何痕迹。

#### Acceptance Criteria

1. WHEN 聊天框生成时，THE System SHALL 将对话数据存储在前端内存状态（AppState）
2. WHEN 用户关闭聊天框时，THE System SHALL 清除 AppState 中的对话数据
3. WHEN 用户刷新页面时，THE System SHALL 不恢复之前的聊天室数据
4. WHEN 用户关闭浏览器时，THE System SHALL 不保存任何聊天室数据到 localStorage
5. WHEN 火花数据生成时，THE System SHALL 将火花保存到数据库（conversation_sparks 表）

### Requirement 10: 性能优化

**User Story:** 作为系统，我需要确保聊天室功能不影响页面性能和用户体验。

#### Acceptance Criteria

1. WHEN 用户发布记忆时，THE System SHALL 异步处理图片理解，不阻塞发布操作
2. WHEN 系统生成对话时，THE System SHALL 在后台异步处理，显示加载动画
3. WHEN 图片理解 API 调用超时（>10秒）时，THE System SHALL 使用默认描述并继续流程
4. WHEN 对话生成 API 调用超时（>15秒）时，THE System SHALL 使用默认对话并继续流程
5. WHEN 同时有多个用户时，THE System SHALL 限制最多生成 5 个对话（按时间倒序选择最近的用户）

---

**创建时间**: 2026-03-08 02:30  
**下一步**: 等待用户确认需求，然后创建 design.md
