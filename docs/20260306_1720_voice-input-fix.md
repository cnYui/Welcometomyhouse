# 语音输入功能修复说明

## 问题描述

用户在"上传行程记录"页面使用语音输入功能时失败，控制台报错：
```
Failed to load resource: the server responded with a status of 500 (Internal Server Error)
语音识别失败: Error: 语音识别失败
```

## 问题原因

通过检查后端日志发现根本原因：

```
❌ step-asr 调用失败: {
  error: { message: 'Incorrect API key provided', type: 'invalid_api_key' }
}
```

**STEPFUN_API_KEY 环境变量未配置或配置错误**

语音识别功能依赖阶跃星辰（StepFun）的 step-asr 语音识别服务，需要有效的 API Key。

## 解决方案

### 1. 创建 .env 文件

在项目根目录创建 `.env` 文件（如果不存在）：

```bash
# 复制示例配置文件
copy config\.env.example .env
```

### 2. 配置 STEPFUN_API_KEY

编辑 `.env` 文件，填入有效的阶跃星辰 API Key：

```env
# 阶跃星辰 API Key
STEPFUN_API_KEY=your_actual_stepfun_api_key_here

# 其他必要配置...
DOUBAO_API_KEY=your_doubao_api_key_here
MODELSCOPE_TOKEN=your_modelscope_token_here
AMAP_API_KEY=your_amap_api_key_here
AMAP_SECURITY_JS_CODE=your_amap_security_code_here
```

### 3. 获取 API Key

如果还没有阶跃星辰 API Key：

1. 访问 [阶跃星辰官网](https://platform.stepfun.com/)
2. 注册/登录账号
3. 在控制台创建 API Key
4. 复制 API Key 到 .env 文件

### 4. 重启后端服务

配置完成后，重启后端服务使环境变量生效：

```bash
# 停止当前后端进程
# 然后重新启动
node src/backend/server.js
```

## 技术细节

### 语音识别流程

1. 前端录音并生成音频 Blob
2. 通过 FormData 上传到 `/api/journeys/voice-to-text`
3. 后端调用 `transcribeAudio()` 函数
4. 该函数调用阶跃星辰 step-asr API
5. 返回识别的文字结果

### 相关代码位置

- 前端：`src/frontend/js/journey.js` (line 577-608)
- 后端路由：`src/backend/routes/journey.js` (line 193-211)
- 服务实现：`src/backend/services/stepfun.js` (line 155-176)

### API 调用详情

```javascript
// src/backend/services/stepfun.js
const response = await axios.post(
    `${BASE_URL}/audio/transcriptions`,
    formData,
    {
        headers: {
            'Authorization': `Bearer ${STEPFUN_API_KEY}`,
            ...formData.getHeaders()
        }
    }
);
```

## 验证修复

配置完成后，测试语音输入功能：

1. 打开"我的行程"页面
2. 点击"上传行程记录"
3. 在"文字记录"或"心情感想"区域点击"语音输入"按钮
4. 允许浏览器访问麦克风
5. 说话后点击"停止录音"
6. 应该能看到识别的文字自动填入输入框

## 注意事项

1. `.env` 文件包含敏感信息，不要提交到 Git 仓库
2. 确保 `.gitignore` 中已包含 `.env`
3. 阶跃星辰 API 可能有调用限额，注意使用量
4. 音频文件会临时保存在 `uploads` 目录，识别后自动删除

## 相关功能

该 API Key 同时用于以下功能：
- 语音识别（step-asr）
- 电影大片生成（step-3 多模态分析）
- AI 图片编辑（step-1v-8k）

确保配置后这些功能都能正常工作。
