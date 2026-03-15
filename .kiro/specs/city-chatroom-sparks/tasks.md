# Implementation Plan: 城市聊天室和火花功能

## Overview

本任务列表将城市聊天室和火花功能的实现分解为离散的编码步骤。每个任务都包含明确的目标、相关需求和实现细节。

---

## Tasks

- [x] 1. 数据库扩展和迁移
  - 为 journeys 表添加 city 字段
  - 创建 image_descriptions 表
  - 创建 conversation_sparks 表
  - 创建相关索引
  - _Requirements: 1.1, 1.2, 1.4_

- [x] 1.1 编写数据库迁移脚本
  - 创建 `src/backend/database/migrations/add-city-chatroom-tables.js`
  - 实现 ALTER TABLE 和 CREATE TABLE 语句
  - 添加索引创建语句
  - _Requirements: 1.1, 1.2_

- [x] 1.2 测试数据库迁移
  - 验证表结构正确性
  - 验证索引创建成功
  - _Requirements: 1.1, 1.2_

- [x] 2. StepFun 图片理解服务
  - [x] 2.1 创建 StepFun 图片理解服务
    - 创建 `src/backend/services/stepfun-vision.js`
    - 实现 `analyzeImage()` 函数
    - 配置 API Key 和 endpoint
    - 实现超时处理（10秒）
    - 实现失败兜底（返回默认描述）
    - _Requirements: 2.1, 2.2, 2.3, 10.3_

  - [x] 2.2 编写图片理解单元测试
    - 测试成功场景
    - 测试超时场景
    - 测试失败兜底
    - _Requirements: 2.1, 2.2, 2.3_

- [-] 3. 图片描述存储和缓存
  - [x] 3.1 创建图片描述 API 路由
    - 创建 `src/backend/routes/images.js`
    - 实现 `POST /api/images/analyze` 接口
    - 检查图片是否已有描述（缓存）
    - 调用 StepFun API 分析图片
    - 保存描述到 image_descriptions 表
    - _Requirements: 2.1, 2.4, 10.4_

  - [x] 3.2 编写图片描述 API 测试
    - 测试新图片分析
    - 测试缓存命中
    - 测试并发请求
    - _Requirements: 2.4_

- [x] 4. 城市聊天室服务
  - [x] 4.1 创建城市聊天室服务
    - 创建 `src/backend/services/city-chatroom.js`
    - 实现 `matchCityUsers()` 函数（匹配城市用户）
    - 实现 `buildUserAgent()` 函数（构建 AI Agent 数据）
    - 实现 `generateConversation()` 函数（生成对话）
    - 实现 `extractSparks()` 函数（提取火花）
    - _Requirements: 3.1, 3.2, 3.3, 4.1, 4.2, 4.3, 5.1, 5.2, 6.1, 6.2_

  - [x] 4.2 编写城市聊天室服务单元测试
    - 测试用户匹配（有用户）
    - 测试用户匹配（无用户）
    - 测试 AI Agent 构建
    - 测试对话生成
    - 测试火花提取
    - _Requirements: 3.1, 3.2, 3.3, 4.1, 4.2, 4.3, 5.1, 5.2, 6.1, 6.2_

- [x] 5. 城市聊天室 API 路由
  - [x] 5.1 创建聊天室 API 路由
    - 创建 `src/backend/routes/chatrooms.js`
    - 实现 `POST /api/chatrooms/match` 接口（匹配用户）
    - 实现 `POST /api/chatrooms/generate-conversations` 接口（生成对话）
    - 添加 authMiddleware 认证
    - _Requirements: 3.1, 3.2, 3.3, 5.1, 5.2, 6.1, 6.2_

  - [x] 5.2 编写聊天室 API 集成测试
    - 测试完整流程：匹配 → 生成对话 → 提取火花
    - 测试空状态（无匹配用户）
    - 测试错误处理
    - _Requirements: 3.1, 3.2, 3.3, 5.1, 5.2, 6.1, 6.2_

- [x] 6. 火花存储和查询
  - [x] 6.1 创建火花 API 路由
    - 创建 `src/backend/routes/sparks.js`
    - 实现 `GET /api/sparks/user/:userId` 接口（获取用户火花列表）
    - 实现 `POST /api/sparks` 接口（保存火花）
    - 添加 authMiddleware 认证
    - _Requirements: 6.1, 6.2, 6.3, 9.5_

  - [x] 6.2 编写火花 API 测试
    - 测试火花保存
    - 测试火花查询
    - 测试分页和排序
    - _Requirements: 6.1, 6.2, 6.3, 9.5_

- [x] 7. 前端：聊天室 UI 组件
  - [x] 7.1 创建聊天室状态管理
    - 在 `src/frontend/js/agent-travel-app.js` 中添加 `AppState.cityChatroom`
    - 实现 `openCityChatroom()` 函数
    - 实现 `closeCityChatroom()` 函数
    - 实现临时数据清除逻辑
    - _Requirements: 7.1, 7.5, 9.1, 9.2_

  - [x] 7.2 创建聊天室 UI 组件
    - 在 `src/frontend/js/agent-travel-app.js` 中添加聊天室函数
    - 实现 `renderChatroomUI()` 函数（渲染对话列表）
    - 实现 `showEmptyChatroom()` 函数（显示空状态）
    - 添加加载动画
    - 添加关闭按钮
    - _Requirements: 7.2, 7.3, 7.4, 7.6_

  - [x] 7.3 创建聊天室 CSS 样式
    - 在 `src/frontend/css/agent-travel.css` 中添加聊天室样式
    - 实现右侧固定布局
    - 实现 Neo-Brutalism 风格
    - 实现响应式设计
    - _Requirements: 7.1, 7.2_

- [x] 8. 前端：Memories 页面集成
  - [x] 8.1 修改 Memories 页面发布逻辑
    - 在 `src/frontend/js/memory.js` 中修改发布函数
    - 发布成功后，将城市信息存储到 localStorage
    - 跳转到 agent-travel.html 页面
    - _Requirements: 3.1, 3.2, 3.3, 7.1, 10.1_

  - [x] 8.2 测试 Memories 页面集成
    - 测试发布记忆 → 打开聊天室流程
    - 测试无匹配用户场景
    - 测试异步加载不阻塞页面
    - _Requirements: 3.1, 3.2, 3.3, 7.1, 10.1_

- [x] 9. 前端：火花展示组件
  - [x] 9.1 创建火花展示组件
    - 在 `src/frontend/js/agent-travel-app.js` 中实现 `refreshRoomTab()` 函数
    - 实现 `loadSparks()` 函数（加载火花列表）
    - 实现 `renderSparks()` 函数（渲染火花列表）
    - 实现 `viewFullConversation()` 函数（查看完整对话）
    - _Requirements: 8.1, 8.2, 8.3_

  - [x] 9.2 创建火花 UI 和样式
    - 在 `src/frontend/js/agent-travel-app.js` 中添加火花容器
    - 在 `src/frontend/css/agent-travel.css` 中添加火花样式
    - 实现火花卡片布局
    - 实现完整对话弹窗
    - _Requirements: 8.1, 8.2, 8.3, 8.4_

- [x] 10. 城市字段自动填充
  - [x] 10.1 实现城市推断逻辑
    - 在 `src/backend/services/city-inference.js` 中创建城市推断服务
    - 使用高德地图 API 从 location_name 推断城市
    - 实现缓存机制（避免重复调用）
    - _Requirements: 1.3_

  - [x] 10.2 修改 Journey 创建逻辑
    - 在 `src/backend/routes/journey.js` 中修改创建接口
    - 如果 city 字段为空，自动调用城市推断
    - 如果推断失败，返回错误提示
    - _Requirements: 1.3_

- [x] 11. 性能优化
  - [x] 11.1 实现图片理解异步处理
    - 修改图片理解 API，支持异步模式
    - 发布记忆时，图片理解在后台处理
    - 不阻塞发布操作
    - _Requirements: 10.1, 10.2_

  - [x] 11.2 实现用户数量限制
    - 在 `matchCityUsers()` 函数中限制最多返回 5 个用户
    - 按时间倒序选择最近的用户
    - _Requirements: 10.5_

  - [x] 11.3 实现超时处理
    - 为所有外部 API 调用添加超时配置
    - 图片理解：10秒
    - 对话生成：15秒
    - _Requirements: 10.3, 10.4_

- [x] 12. 属性测试
  - [x] 12.1 编写城市字段完整性属性测试
    - **Property 1: 城市字段完整性**
    - **Validates: Requirements 1.3**
    - 使用 fast-check 生成随机 journey 数据
    - 验证 is_public=1 的记录必须有 city 字段

  - [x] 12.2 编写用户匹配排除性属性测试
    - **Property 3: 用户匹配排除性**
    - **Validates: Requirements 3.5**
    - 使用 fast-check 生成随机用户和城市
    - 验证匹配结果不包含当前用户

  - [x] 12.3 编写对话轮数限制属性测试
    - **Property 5: 对话轮数限制**
    - **Validates: Requirements 5.3**
    - 使用 fast-check 生成随机 AI Agent 数据
    - 验证生成的对话消息数量在 3-5 条之间

  - [x] 12.4 编写火花数量限制属性测试
    - **Property 6: 火花数量限制**
    - **Validates: Requirements 6.2**
    - 使用 fast-check 生成随机对话数据
    - 验证提取的火花数量在 1-3 个之间

  - [x] 12.5 编写用户数量限制属性测试
    - **Property 10: 用户数量限制**
    - **Validates: Requirements 10.5**
    - 使用 fast-check 生成随机城市和用户数据
    - 验证匹配结果最多返回 5 个用户

- [x] 13. 集成测试和端到端测试
  - [x] 13.1 编写完整流程集成测试
    - 测试：发布记忆 → 图片理解 → 匹配用户 → 生成对话 → 提取火花 → 保存火花
    - 验证每个步骤的数据正确性
    - _Requirements: 所有需求_

  - [x] 13.2 编写前端端到端测试
    - 测试：打开聊天室 → 显示对话 → 关闭聊天室 → 数据清除
    - 测试：查看火花列表 → 查看完整对话
    - _Requirements: 7.1-7.6, 8.1-8.4, 9.1-9.4_

- [x] 14. 文档和部署
  - [x] 14.1 更新 API 文档
    - 记录所有新增 API 接口
    - 记录请求/响应格式
    - 记录错误码

  - [x] 14.2 更新用户文档
    - 记录城市聊天室功能使用方法
    - 记录火花功能使用方法
    - 添加截图和示例

---

## Notes

- 所有任务都是必需的，确保全面的测试覆盖和文档完整性
- 每个任务都引用了具体的需求编号，确保可追溯性
- 属性测试使用 fast-check 库，每个测试运行 100 次迭代
- 集成测试确保整个流程的正确性
- 建议按顺序执行任务，确保依赖关系正确

---

**创建时间**: 2026-03-08 03:00  
**下一步**: 开始执行任务，从数据库扩展开始
