# 城市聊天室和火花功能 - 测试指南

## 📋 测试概述

本文档描述城市聊天室和火花功能的完整测试策略，包括单元测试、属性测试、集成测试和端到端测试。

---

## 🧪 测试类型

### 1. 单元测试 (Unit Tests)

测试单个函数和模块的功能。

**位置**: `src/backend/services/*.test.js`

**测试内容**:
- `matchCityUsers()` - 匹配城市用户
- `buildUserAgent()` - 构建 AI Agent
- `generateConversation()` - 生成对话
- `extractSparks()` - 提取火花

**运行命令**:
```bash
npm run test:unit
```

---

### 2. 属性测试 (Property-Based Tests)

使用 fast-check 生成随机数据，验证系统属性。

**位置**: `src/backend/services/*.property.test.js`

**测试属性**:

#### Property 1: 城市字段完整性
- **验证**: Requirements 1.3
- **内容**: 所有公开的 journey 记录必须有 city 字段

#### Property 3: 用户匹配排除性
- **验证**: Requirements 3.5
- **内容**: 匹配结果不包含当前用户

#### Property 5: 对话轮数限制
- **验证**: Requirements 5.3
- **内容**: 生成的对话消息数量在 2-5 条之间

#### Property 6: 火花数量限制
- **验证**: Requirements 6.2
- **内容**: 提取的火花数量在 0-3 个之间

#### Property 10: 用户数量限制
- **验证**: Requirements 10.5
- **内容**: 匹配结果最多返回 5 个用户

**运行命令**:
```bash
npm run test:property
```

---

### 3. 路由测试 (Route Tests)

测试 API 路由的请求和响应。

**位置**: `src/backend/routes/*.test.js`

**测试内容**:
- `/api/chatrooms/match` - 匹配用户 API
- `/api/chatrooms/generate-conversations` - 生成对话 API
- `/api/sparks` - 保存火花 API
- `/api/sparks/user/:userId` - 获取火花列表 API
- `/api/images/analyze` - 图片分析 API

**运行命令**:
```bash
npm run test:routes
```

---

### 4. 集成测试 (Integration Tests)

测试完整的业务流程。

**位置**: `tests/city-chatroom-integration.test.js`

**测试流程**:
1. 匹配城市用户
2. 生成对话和提取火花
3. 保存火花到数据库
4. 查询用户火花列表
5. 验证数据一致性
6. 验证性能和限制

**运行命令**:
```bash
npm run test:integration
```

---

### 5. 端到端测试 (E2E Tests)

测试前端用户交互流程。

**位置**: `tests/city-chatroom-frontend-e2e.test.html`

**测试内容**:
1. 打开聊天室并显示加载状态
2. 显示对话内容
3. 关闭聊天室并清除数据
4. 查看火花列表
5. 查看完整对话

**运行方式**:
1. 启动服务器: `npm start`
2. 在浏览器中打开: `http://localhost:7860/tests/city-chatroom-frontend-e2e.test.html`
3. 点击"运行所有测试"按钮

---

## 🚀 快速开始

### 安装依赖

```bash
npm install
```

### 运行所有测试

```bash
npm run test:all
```

### 运行特定测试

```bash
# 单元测试
npm run test:unit

# 属性测试
npm run test:property

# 集成测试
npm run test:integration

# 路由测试
npm run test:routes
```

---

## 📊 测试覆盖率

查看测试覆盖率报告：

```bash
npm run test:all -- --coverage
```

覆盖率报告会生成在 `coverage/` 目录。

---

## 🔧 测试配置

### Jest 配置

配置文件: `jest.config.js`

```javascript
module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/*.test.js'],
  collectCoverageFrom: [
    'src/**/*.js',
    '!src/**/*.test.js',
    '!src/**/*.property.test.js'
  ],
  coverageDirectory: 'coverage',
  verbose: true,
  testTimeout: 30000
};
```

### 环境变量

测试环境变量在 `jest.setup.js` 中配置：

```javascript
process.env.NODE_ENV = 'test';
process.env.DATABASE_PATH = './src/backend/database/myhouse.db';
```

---

## 📝 编写测试

### 单元测试示例

```javascript
const { matchCityUsers } = require('./city-chatroom');

describe('matchCityUsers', () => {
  test('应该返回该城市的其他用户', async () => {
    const users = await matchCityUsers('南京', 19);
    
    expect(Array.isArray(users)).toBe(true);
    expect(users.every(u => u.id !== 19)).toBe(true);
    expect(users.length).toBeLessThanOrEqual(5);
  });
});
```

### 属性测试示例

```javascript
const fc = require('fast-check');

test('matchCityUsers 永远不应该返回当前用户', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.record({
        city: fc.oneof(
          fc.constant('北京'),
          fc.constant('上海'),
          fc.constant('南京')
        ),
        currentUserId: fc.integer({ min: 1, max: 100 })
      }),
      async ({ city, currentUserId }) => {
        const users = await matchCityUsers(city, currentUserId);
        const containsCurrentUser = users.some(u => u.id === currentUserId);
        expect(containsCurrentUser).toBe(false);
        return true;
      }
    ),
    { numRuns: 50 }
  );
});
```

### 集成测试示例

```javascript
const request = require('supertest');
const app = require('../src/backend/app');

test('完整流程: 匹配 → 生成对话 → 保存火花', async () => {
  // Step 1: 匹配用户
  const matchResponse = await request(app)
    .post('/api/chatrooms/match')
    .send({ city: '南京', userId: 19 });
  
  expect(matchResponse.status).toBe(200);
  
  // Step 2: 生成对话
  const otherUserIds = matchResponse.body.data.users.map(u => u.id);
  const convResponse = await request(app)
    .post('/api/chatrooms/generate-conversations')
    .send({ city: '南京', userId: 19, otherUserIds });
  
  expect(convResponse.status).toBe(200);
  
  // Step 3: 保存火花
  const conversations = convResponse.body.data.conversations;
  for (const conv of conversations) {
    for (const spark of conv.sparks) {
      const saveResponse = await request(app)
        .post('/api/sparks')
        .send({
          userId: 19,
          otherUserId: conv.otherUser.id,
          city: '南京',
          conversation: conv.messages,
          spark: spark
        });
      
      expect(saveResponse.status).toBe(200);
    }
  }
});
```

---

## 🐛 调试测试

### 运行单个测试文件

```bash
npx jest src/backend/services/city-chatroom.test.js
```

### 运行单个测试用例

```bash
npx jest -t "应该返回该城市的其他用户"
```

### 查看详细输出

```bash
npm run test:all -- --verbose
```

### 调试模式

```bash
node --inspect-brk node_modules/.bin/jest --runInBand
```

然后在 Chrome 中打开 `chrome://inspect` 进行调试。

---

## 📈 持续集成

### GitHub Actions 配置

创建 `.github/workflows/test.yml`:

```yaml
name: Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    
    steps:
    - uses: actions/checkout@v2
    
    - name: Setup Node.js
      uses: actions/setup-node@v2
      with:
        node-version: '18'
    
    - name: Install dependencies
      run: npm install
    
    - name: Run tests
      run: npm run test:all
    
    - name: Upload coverage
      uses: codecov/codecov-action@v2
      with:
        files: ./coverage/lcov.info
```

---

## ✅ 测试检查清单

在提交代码前，确保：

- [ ] 所有单元测试通过
- [ ] 所有属性测试通过（100 次迭代）
- [ ] 所有集成测试通过
- [ ] 所有路由测试通过
- [ ] 测试覆盖率 > 80%
- [ ] 没有跳过的测试（除非有充分理由）
- [ ] 测试代码有清晰的注释
- [ ] 新功能有对应的测试

---

## 🔍 测试最佳实践

### 1. 测试命名

使用清晰的测试名称：

```javascript
// ✅ 好的命名
test('应该返回该城市的其他用户', async () => {});

// ❌ 不好的命名
test('test1', async () => {});
```

### 2. 测试隔离

每个测试应该独立运行：

```javascript
// ✅ 好的做法
beforeEach(() => {
  // 重置状态
});

// ❌ 不好的做法
let sharedState = {};
test('test1', () => { sharedState.value = 1; });
test('test2', () => { expect(sharedState.value).toBe(1); });
```

### 3. 测试数据

使用有意义的测试数据：

```javascript
// ✅ 好的做法
const testUser = {
  id: 19,
  username: 'youyi',
  city: '南京'
};

// ❌ 不好的做法
const testUser = {
  id: 1,
  username: 'test',
  city: 'test'
};
```

### 4. 异步测试

正确处理异步操作：

```javascript
// ✅ 好的做法
test('应该返回用户', async () => {
  const users = await matchCityUsers('南京', 19);
  expect(users.length).toBeGreaterThan(0);
});

// ❌ 不好的做法
test('应该返回用户', () => {
  matchCityUsers('南京', 19).then(users => {
    expect(users.length).toBeGreaterThan(0);
  });
});
```

### 5. 错误处理

测试错误场景：

```javascript
test('应该抛出错误（用户不存在）', async () => {
  await expect(buildUserAgent(99999, '南京'))
    .rejects.toThrow('用户不存在');
});
```

---

## 📚 参考资料

- [Jest 官方文档](https://jestjs.io/)
- [fast-check 官方文档](https://github.com/dubzzz/fast-check)
- [Supertest 官方文档](https://github.com/visionmedia/supertest)
- [测试最佳实践](https://github.com/goldbergyoni/javascript-testing-best-practices)

---

**文档版本**: 1.0  
**最后更新**: 2026-03-08  
**维护者**: Agent Travel 开发团队
