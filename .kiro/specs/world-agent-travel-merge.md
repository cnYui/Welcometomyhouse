---
title: World 和 Agent Travel 页面合并
status: in-progress
created: 2026-03-07
updated: 2026-03-07
---

# World 和 Agent Travel 页面合并

## 目标

将 `world.html` 页面的公开行程展示功能整合到 `agent-travel.html` 页面中，实现在一个地图上同时显示：
1. 用户的分身旅行路线（agent_diaries）
2. 所有用户的公开行程（journeys where is_public=1）

## 需求

### 功能需求
- [x] 在 Agent Travel 地图上显示公开行程标记
- [x] 使用不同图标区分分身日记和公开行程
- [x] 点击公开行程标记显示详情弹窗
- [x] 添加地图图例说明不同标记类型
- [x] 删除 world.html 页面和相关文件
- [ ] 可选：保留评论功能

### 非功能需求
- 性能：支持显示 100+ 标记点
- 兼容性：使用 Leaflet 地图库
- 样式：保持 Neobrutalism 风格一致

## 技术方案

### 数据源
```javascript
// 分身日记
GET /api/agent-travel/diaries
→ agent_diaries 表

// 公开行程
GET /api/world/public-journeys
→ journeys 表 (is_public = 1)
```

### 标记样式
```javascript
// 分身日记标记
{
  icon: '🤖',
  color: '#2B59FF',  // 蓝色
  className: 'agent-marker'
}

// 公开行程标记
{
  icon: getMoodEmoji(mood),  // 😊😢🤩等
  color: '#00E676',  // 绿色
  className: 'journey-marker'
}
```

## 实施任务

### Task 1: 添加公开行程加载函数
**文件**: `src/frontend/js/agent-travel-app.js`

**目标**: 在地图初始化时加载并显示公开行程

**实现**:
1. 添加 `loadPublicJourneysOnMap()` 函数
2. 调用 `/api/world/public-journeys` API
3. 为每个行程创建 Leaflet 标记
4. 使用心情表情作为图标
5. 绑定点击事件显示详情

**验收标准**:
- [ ] 地图上显示公开行程标记
- [ ] 标记使用心情表情图标
- [ ] 标记颜色为绿色边框

### Task 2: 创建公开行程标记图标
**文件**: `src/frontend/js/agent-travel-app.js`

**目标**: 创建区分于分身标记的公开行程图标

**实现**:
1. 添加 `createPublicJourneyIcon(mood)` 函数
2. 使用 L.divIcon 创建自定义图标
3. 根据心情返回对应表情
4. 添加绿色边框样式

**验收标准**:
- [ ] 图标显示心情表情
- [ ] 图标有绿色边框
- [ ] 图标大小为 40x40px

### Task 3: 创建公开行程详情弹窗
**文件**: `src/frontend/js/agent-travel-app.js`

**目标**: 点击公开行程标记时显示详情

**实现**:
1. 添加 `createJourneyPopup(journey)` 函数
2. 显示：标题、用户、地点、图片、心情、感想
3. 添加"查看详情"按钮
4. 可选：添加评论功能

**验收标准**:
- [ ] 弹窗显示完整信息
- [ ] 图片正确加载
- [ ] 样式符合 Neobrutalism 风格

### Task 4: 添加地图图例
**文件**: `src/frontend/js/agent-travel-app.js`, `src/frontend/css/agent-travel.css`

**目标**: 在地图上添加图例说明不同标记类型

**实现**:
1. 使用 L.control 创建图例控件
2. 显示：🤖 我的分身、😊 公开行程
3. 定位在地图左上角
4. 添加样式

**验收标准**:
- [ ] 图例显示在地图左上角
- [ ] 图例清晰易读
- [ ] 样式与页面一致

### Task 5: 添加标记样式
**文件**: `src/frontend/css/agent-travel.css`

**目标**: 为公开行程标记添加 CSS 样式

**实现**:
```css
.journey-marker {
  background: #fff;
  border: 4px solid #00E676;
  border-radius: 50%;
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  box-shadow: 4px 4px 0px #000;
}

.map-legend {
  background: #fff;
  border: 4px solid #000;
  padding: 15px;
  box-shadow: 6px 6px 0px #000;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
  font-size: 14px;
  font-weight: bold;
}
```

**验收标准**:
- [ ] 标记样式符合 Neobrutalism 风格
- [ ] 图例样式清晰
- [ ] 响应式适配

### Task 6: 删除 World 页面
**文件**: 删除文件

**目标**: 删除不再需要的 World 页面文件

**实现**:
1. 删除 `src/frontend/world.html`
2. 删除 `src/frontend/js/world.js`
3. 检查并更新导航链接（如果有）

**验收标准**:
- [ ] 文件已删除
- [ ] 无残留引用
- [ ] 导航链接已更新

### Task 7: 测试和优化
**目标**: 确保功能正常且性能良好

**测试项**:
1. [ ] 分身日记标记正常显示
2. [ ] 公开行程标记正常显示
3. [ ] 点击标记显示正确详情
4. [ ] 图例显示正确
5. [ ] 样式统一美观
6. [ ] 性能测试（100+ 标记）
7. [ ] 移动端适配

**优化项**:
- [ ] 如需要，添加标记聚合
- [ ] 如需要，添加分页加载
- [ ] 优化图片加载

## 参考文档

- #[[file:docs/20260307_2315_页面合并可行性分析.md]]
- #[[file:src/frontend/js/world.js]]
- #[[file:src/frontend/js/agent-travel-app.js]]

## 风险和注意事项

1. **地图库差异**: World 使用 AMap，Agent Travel 使用 Leaflet
   - 解决：将 AMap 标记逻辑转换为 Leaflet 格式

2. **性能问题**: 大量标记可能影响性能
   - 解决：限制显示数量或使用标记聚合

3. **样式一致性**: 确保新标记与现有风格一致
   - 解决：使用相同的 Neobrutalism 样式规范

## 进度跟踪

- [x] Task 1: 添加公开行程加载函数
- [x] Task 2: 创建公开行程标记图标
- [x] Task 3: 创建公开行程详情弹窗
- [x] Task 4: 添加地图图例
- [x] Task 5: 添加标记样式
- [x] Task 6: 删除 World 页面
- [ ] Task 7: 测试和优化

## 完成标准

- [ ] 所有任务完成
- [ ] 所有测试通过
- [ ] 代码审查通过
- [ ] 文档更新完成
