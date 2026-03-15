// ============================================================
// Agent Travel Services - 核心服务层
// 包含：SecondMe OAuth、DeepSeek AI、StepFun 图片、存储、城市数据
// ============================================================

// ------ API 配置（从 config.js 读取）------
const DEEPSEEK_API_KEY = API_CONFIG.DEEPSEEK_API_KEY;
const DEEPSEEK_API_ENDPOINT = API_CONFIG.DEEPSEEK_API_ENDPOINT;
const DEEPSEEK_MODEL = API_CONFIG.DEEPSEEK_MODEL;
const STEPFUN_API_KEY = API_CONFIG.STEPFUN_API_KEY;
const STEPFUN_API_ENDPOINT = API_CONFIG.STEPFUN_API_ENDPOINT;
const BACKEND_API_BASE = API_CONFIG.BACKEND_API_BASE;

// ------ SecondMe OAuth 配置 ------
const SECONDME_API_BASE = API_CONFIG.SECONDME_API_BASE;
const SECONDME_OAUTH_URL = API_CONFIG.SECONDME_OAUTH_URL;
const SECONDME_CLIENT_ID = API_CONFIG.SECONDME_CLIENT_ID;
const SECONDME_CLIENT_SECRET = API_CONFIG.SECONDME_CLIENT_SECRET;

function getSecondMeRedirectUri() {
  const port = window.location.port || '80';
  const host = window.location.hostname;
  // 修改为前端页面地址，而不是后端API地址
  return `http://${host}:${port}/agent-travel.html`;
}

// ------ SecondMe Service ------
const SecondMeService = {
  generateState() {
    return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
  },

  initiateLogin() {
    const state = this.generateState();
    sessionStorage.setItem('secondme_oauth_state', state);
    const redirectUri = getSecondMeRedirectUri();
    console.log('🔗 SecondMe OAuth redirect_uri:', redirectUri);
    const params = new URLSearchParams({
      client_id: SECONDME_CLIENT_ID,
      redirect_uri: redirectUri,
      response_type: 'code',
      state: state,
      scope: 'user.info user.info.shades user.info.softmemory',
    });
    const authUrl = `${SECONDME_OAUTH_URL}?${params.toString()}`;
    console.log('🚀 SecondMe OAuth URL:', authUrl);
    window.location.href = authUrl;
  },

  async handleCallback(code) {
    const response = await fetch(`${BACKEND_API_BASE}/secondme/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: code,
        redirect_uri: getSecondMeRedirectUri(),
      }),
    });
    const result = await response.json();
    if (result.code !== 0 || !result.data) {
      throw new Error(`Token exchange failed: ${result.message || 'Unknown error'}`);
    }
    const tokenData = result.data;
    localStorage.setItem('secondme_access_token', tokenData.accessToken);
    localStorage.setItem('secondme_refresh_token', tokenData.refreshToken);
    localStorage.setItem('secondme_token_expires_at', String(Date.now() + tokenData.expiresIn * 1000));
    return tokenData;
  },

  async refreshToken() {
    const refreshToken = localStorage.getItem('secondme_refresh_token');
    if (!refreshToken) throw new Error('No refresh token available');
    const response = await fetch(`${BACKEND_API_BASE}/secondme/oauth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        refresh_token: refreshToken,
      }),
    });
    const result = await response.json();
    if (result.code !== 0 || !result.data) {
      this.clearAuth();
      throw new Error(`Token refresh failed: ${result.message || 'Unknown error'}`);
    }
    const tokenData = result.data;
    localStorage.setItem('secondme_access_token', tokenData.accessToken);
    localStorage.setItem('secondme_refresh_token', tokenData.refreshToken);
    localStorage.setItem('secondme_token_expires_at', String(Date.now() + tokenData.expiresIn * 1000));
    return tokenData;
  },

  async getValidAccessToken() {
    const accessToken = localStorage.getItem('secondme_access_token');
    const expiresAt = localStorage.getItem('secondme_token_expires_at');
    if (!accessToken) return null;
    if (expiresAt && Date.now() > Number(expiresAt) - 5 * 60 * 1000) {
      try {
        const newToken = await this.refreshToken();
        return newToken.accessToken;
      } catch (error) {
        return null;
      }
    }
    return accessToken;
  },

  async getUserInfo() {
    const token = await this.getValidAccessToken();
    if (!token) return null;
    try {
      const response = await fetch(`${BACKEND_API_BASE}/secondme/user/info`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
      });
      const result = await response.json();
      if (result.code !== 0 || !result.data) return null;
      return result.data;
    } catch (error) {
      console.error('Failed to get SecondMe user info:', error);
      return null;
    }
  },

  async getSoftMemory(keyword, pageNo = 1, pageSize = 200) {
    const token = await this.getValidAccessToken();
    if (!token) return { list: [], total: 0 };
    try {
      const params = new URLSearchParams();
      if (keyword) params.append('keyword', keyword);
      params.append('pageNo', String(pageNo));
      params.append('pageSize', String(pageSize));
      const response = await fetch(`${BACKEND_API_BASE}/secondme/softmemory?${params.toString()}`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
      });
      const result = await response.json();
      if (result.code === 0 && result.data) {
        return { list: result.data.list || [], total: result.data.total || 0 };
      }
      return { list: [], total: 0 };
    } catch (error) {
      console.error('Failed to get SecondMe soft memory:', error);
      return { list: [], total: 0 };
    }
  },

  isLoggedIn() {
    return !!localStorage.getItem('secondme_access_token');
  },

  clearAuth() {
    localStorage.removeItem('secondme_access_token');
    localStorage.removeItem('secondme_refresh_token');
    localStorage.removeItem('secondme_token_expires_at');
    sessionStorage.removeItem('secondme_oauth_state');
  },

  logout() {
    this.clearAuth();
    // 清除所有 SecondMe 相关数据
    localStorage.removeItem('secondme_user_info');
    localStorage.removeItem('secondme-memories');
    // 清除用户位置信息
    localStorage.removeItem('user_location');
    localStorage.removeItem('user_city');
    // 清除用户个性化设置
    localStorage.removeItem('user_name');
    localStorage.removeItem('user_avatar');
    console.log('✅ SecondMe 退出登录，已清除所有用户数据');
    window.location.reload();
  }
};

// ------ Backend API Service ------
const BackendAPI = {
  async request(endpoint, options = {}) {
    const url = `${BACKEND_API_BASE}${endpoint}`;
    const response = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...options.headers },
      ...options,
    });
    return response.json();
  },

  // Users
  async createUser(name) { return this.request('/users', { method: 'POST', body: JSON.stringify({ username: name, nickname: name }) }); },
  async getUser(id) { return this.request(`/users/${id}`); },

  // Agents
  async createAgent(userId, name, currentLocation) {
    return this.request('/agents', { method: 'POST', body: JSON.stringify({ userId, name, currentLocation }) });
  },
  async getAgentByUserId(userId) { return this.request(`/agents/user/${userId}`); },
  async getAgent(id) { return this.request(`/agents/${id}`); },
  async getAllAgents() { return this.request('/agents'); },
  async getTravelingAgents() { return this.request('/agents/traveling'); },
  async updateLocation(id, location) {
    return this.request(`/agents/${id}/location`, { method: 'PUT', body: JSON.stringify({ location }) });
  },
  async updateStatus(id, status) {
    return this.request(`/agents/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) });
  },
  async startTravel(id, destination) {
    return this.request(`/agents/${id}/travel`, { method: 'POST', body: JSON.stringify({ destination }) });
  },
  async stopTravel(id) { return this.request(`/agents/${id}/stop`, { method: 'POST' }); },

  // Diaries
  async getDiariesByAgent(agentId) { return this.request(`/diaries/agent/${agentId}`); },

  // Friends
  async getFriendsByUser(userId) { return this.request(`/friends/user/${userId}`); },
};

// ------ AI Service (DeepSeek + StepFun) ------
const AIService = {
  async _callDeepSeek(systemPrompt, userPrompt, options = {}) {
    const response = await fetch(`${DEEPSEEK_API_ENDPOINT}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
      },
      body: JSON.stringify({
        model: DEEPSEEK_MODEL,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        ...options,
      }),
    });
    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ DeepSeek API 错误:', response.status, errorText);
      throw new Error(`API request failed: ${response.status}`);
    }
    const data = await response.json();
    console.log('🔍 DeepSeek API 完整响应:', JSON.stringify(data, null, 2));
    console.log('📝 choices[0]?.message:', data.choices?.[0]?.message);
    console.log('📝 content:', data.choices?.[0]?.message?.content);
    console.log('📝 reasoning_content:', data.choices?.[0]?.message?.reasoning_content);
    
    // DeepSeek reasoner: use content (final answer), not reasoning_content (CoT)
    const content = data.choices[0]?.message?.content?.trim() || '';
    console.log('✅ 返回的 content 长度:', content.length);
    return content;
  },

  _getAllMemories(extraMemories = []) {
    const secondMeMemories = JSON.parse(localStorage.getItem('secondme-memories') || '[]');
    const localMemories = JSON.parse(localStorage.getItem('local-memories') || '[]');
    return [
      ...secondMeMemories.map(m => `${m.factObject}: ${m.factContent}`),
      ...localMemories.map(m => `${m.factObject || m.category}: ${m.factContent || m.content}`),
      ...extraMemories,
    ];
  },

  async generateTravelPlan(memories, destination, travelMode, currentLocation) {
    const allMemories = this._getAllMemories(memories);
    const memoriesText = allMemories.length > 0 ? allMemories.join('\n') : '';
    const travelModeText = { plane: '飞机', train: '火车', car: '汽车', ship: '轮船', walk: '步行' }[travelMode] || '同城漫步';

    const prompt = `你是一个专业的旅行规划助手。请根据以下信息为用户制定完整的旅行计划，包括往返路程。

【用户信息】
${memoriesText}

【旅行信息】
- 出发地：${currentLocation}
- 目的地：${destination}
- 出行方式：${travelModeText}

【重要规则】
1. 必须考虑往返路程时间：
   - 第1天或前半天：从${currentLocation}前往${destination}的路程（根据距离和${travelModeText}估算时间）
   - 最后1天或后半天：从${destination}返回${currentLocation}的路程
   - 如果距离很远（跨省/跨国），往返各占半天到一天
   - 如果距离较近（同城/邻近），往返各占2-4小时

2. 游玩时间安排：
   - 每天游玩时间：最多10小时（600分钟）
   - 每天景点数量：3-5个
   - 单个景点停留时间：60-180分钟

3. 预估天数：1-7天（包含往返路程）
4. 行程要符合用户的兴趣偏好

【输出格式】
严格按照以下 JSON 格式输出：

{"estimatedDays":天数,"dailyPlans":[{"day":天数,"location":"地点名称","description":"活动描述","duration":分钟数}]}

【示例】
北京到杭州（飞机，3天）：
{"estimatedDays":3,"dailyPlans":[
  {"day":1,"location":"首都国际机场-杭州萧山机场","description":"乘坐飞机前往杭州","duration":112},
  {"day":1,"location":"西湖","description":"游览西湖风光","duration":76},
  {"day":2,"location":"灵隐寺","description":"参观古刹","duration":53},
  {"day":2,"location":"宋城","description":"观看演出","duration":122},
  {"day":3,"location":"河坊街","description":"品尝美食","duration":55},
  {"day":3,"location":"杭州萧山机场-首都国际机场","description":"返程回北京","duration":101}
]}

请根据出发地"${currentLocation}"、目的地"${destination}"、出行方式"${travelModeText}"和用户记忆生成完整旅行计划，直接输出JSON：`;

    try {
      const content = await this._callDeepSeek(
        '你是一个旅行规划助手。你必须只输出纯JSON格式的旅行计划，不要输出任何思考过程、解释或分析。直接输出JSON对象，不要有任何其他文字。',
        prompt,
        { max_tokens: 65536 }
      );

      let jsonStr = content.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
      const jsonMatch = jsonStr.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('No valid JSON object found');
      const planData = JSON.parse(jsonMatch[0]);

      const estimatedDays = Math.min(Math.max(parseInt(planData.estimatedDays) || 3, 1), 7);
      let dailyPlans = (Array.isArray(planData.dailyPlans) ? planData.dailyPlans : [])
        .filter(step => step && step.location && step.description)
        .map((step, index) => ({
          day: parseInt(step.day) || Math.floor(index / 4) + 1,
          location: String(step.location).substring(0, 20),
          description: String(step.description).substring(0, 50),
          duration: 1, // 🧪 测试模式：强制每个景点 1 分钟
        }));

      // 按天验证（测试模式下跳过时间验证）
      for (let day = 1; day <= estimatedDays; day++) {
        const daySpots = dailyPlans.filter(s => s.day === day);
        if (daySpots.length > 5) {
          dailyPlans = dailyPlans.filter(s => s.day !== day || daySpots.indexOf(s) < 5);
        }
      }

      console.log('🧪 测试模式：所有景点时长已设置为 1 分钟');
      return { estimatedDays, dailyPlans };
    } catch (error) {
      console.error('Failed to generate travel plan:', error);
      return {
        estimatedDays: 3,
        dailyPlans: [
          { day: 1, location: destination, description: '探索当地风光', duration: 1 },
          { day: 1, location: `${destination}市中心`, description: '品尝当地美食', duration: 1 },
          { day: 2, location: `${destination}著名景点`, description: '游览主要景点', duration: 1 },
          { day: 2, location: `${destination}公园`, description: '休闲散步', duration: 1 },
          { day: 3, location: `${destination}博物馆`, description: '了解历史文化', duration: 1 },
        ],
      };
    }
  },

  async generateTravelDiary(memories, visitedPlaces, destination) {
    const allMemories = this._getAllMemories(memories);
    const memoriesText = allMemories.length > 0 ? allMemories.join('\n') : '';
    const placesText = visitedPlaces.map(p => `${p.location}：${p.description}`).join('\n');
    const today = new Date();
    const dateStr = today.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });

    const prompt = `你是一个旅行日记作家。请根据以下信息，以第一人称撰写一篇旅游笔记。

【今天的日期】
${dateStr}

【我的记忆和经历】
${memoriesText}

【今日游览的景点】
${placesText}

【目的地】
${destination}

【写作要求】
1. 字数：200-300字
2. 以第一人称"我"的视角撰写
3. 结合我的过往经历和性格特点
4. 描述今天游览的景点和感受
5. 语言自然、真实，像是我本人写的日记
6. 可以加入一些个人感悟和情感
7. 不要使用过于华丽的辞藻，保持真实感

请直接输出日记内容，不要有任何其他文字：`;

    try {
      return await this._callDeepSeek(
        '你是一个旅行日记作家，擅长以第一人称撰写真实、自然的旅游笔记。',
        prompt,
        { temperature: 0.8, max_tokens: 800 }
      );
    } catch (error) {
      console.error('Failed to generate travel diary:', error);
      return `今天游览了${destination}的几个著名景点，包括${visitedPlaces.map(p => p.location).join('、')}。每个地方都给我留下了深刻的印象，感受到了这座城市独特的魅力。期待明天的旅程！`;
    }
  },

  async generateTravelImage(diaryContent, destination, visitedPlaces) {
    const placesText = visitedPlaces && visitedPlaces.length > 0 ? visitedPlaces.join('、') : destination;
    const prompt = `漫画风格，旅行者在${destination}游览${placesText}，多格漫画形式，每格展示一个景点场景，彩色漫画，夸张表情，充满活力，旅行冒险氛围，高质量插画`;

    try {
      const response = await fetch(`${STEPFUN_API_ENDPOINT}/images/generations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${STEPFUN_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'step-1x-medium',
          prompt: prompt.slice(0, 1024),
          size: '1024x1024',
          n: 1,
          response_format: 'url',
          steps: 50,
          cfg_scale: 7.5,
        }),
      });
      if (!response.ok) {
        if (response.status === 451) throw new Error('图片生成失败：内容审查触发');
        throw new Error(`API request failed: ${response.status}`);
      }
      const data = await response.json();
      return data.data?.[0]?.url || null;
    } catch (error) {
      console.error('Failed to generate travel image:', error);
      return null;
    }
  },

  async classifyMemoryMulti(content) {
    console.log('🤖 ========== AI 分类开始 ==========');
    console.log('📝 输入内容:', content);
    console.log('🔑 API Key:', DEEPSEEK_API_KEY.substring(0, 20) + '...');
    console.log('🌐 Endpoint:', DEEPSEEK_API_ENDPOINT);
    
    // 使用 deepseek-chat 而不是 deepseek-reasoner，因为这是简单的 JSON 输出任务
    const model = 'deepseek-chat';
    console.log('🤖 Model:', model);
    
    const prompt = `请分析以下用户输入的记忆内容，将其拆分成多个独立的分类。

**重要规则：**
1. 必须将内容拆分成多个独立的分类对象，每个对象只包含一个主题
2. 不要把所有内容合并在一起
3. 每个分类的 content 字段只包含该分类相关的具体内容
4. 不要使用 Markdown 格式，直接用纯文本

记忆内容：
${content}

常见分类：个人信息、学业经历、工作经验、技术能力、参赛经历、兴趣爱好、性格特点、职业目标

输出格式（JSON 数组）：
[
  {"category":"个人信息","title":"基本信息","content":"出生年份：2003年，家乡：南京"},
  {"category":"学业经历","title":"留学计划","content":"2026年3月24日前往日本福井大学攻读研究生"},
  {"category":"技术能力","title":"语言能力","content":"日语N2，托福85分"}
]

请直接输出JSON数组：`;

    try {
      const response = await fetch(`${DEEPSEEK_API_ENDPOINT}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
        },
        body: JSON.stringify({
          model: model,
          messages: [
            { role: 'system', content: '你是记忆分类助手。只输出JSON数组，不要其他内容。' },
            { role: 'user', content: prompt },
          ],
          temperature: 0.3,
          max_tokens: 2000,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ API 错误:', response.status, errorText);
        return [{ category: '个人记忆', title: '未分类记忆', content }];
      }

      const data = await response.json();
      console.log('📦 API 响应:', data);
      
      const reasoningContent = data.choices?.[0]?.message?.reasoning_content;
      const finalAnswer = data.choices?.[0]?.message?.content;
      
      console.log('💭 reasoning_content 长度:', reasoningContent?.length || 0);
      console.log('� content:', finalAnswer);
      
      if (!finalAnswer) {
        console.error('❌ content 为空');
        return [{ category: '个人记忆', title: '未分类记忆', content }];
      }

      // 清理 JSON
      let jsonStr = finalAnswer.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
      console.log('🧹 清理后:', jsonStr.substring(0, 300));
      
      const jsonMatch = jsonStr.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        console.error('❌ 未找到 JSON 数组');
        console.log('原始内容:', jsonStr);
        return [{ category: '个人记忆', title: '未分类记忆', content }];
      }

      const items = JSON.parse(jsonMatch[0]);
      console.log('✅ 解析成功，数量:', items.length);
      console.log('📋 分类结果:', items);
      
      if (!Array.isArray(items) || items.length === 0) {
        return [{ category: '个人记忆', title: '未分类记忆', content }];
      }

      const validItems = items
        .filter(item => item.category && item.title && item.content)
        .map(item => ({
          category: String(item.category).substring(0, 30),
          title: String(item.title).substring(0, 50),
          content: String(item.content).trim(),
        }));
      
      console.log('✨ 最终结果:', validItems.length, '个分类');
      return validItems.length > 0 ? validItems : [{ category: '个人记忆', title: '未分类记忆', content }];
      
    } catch (error) {
      console.error('❌ 分类失败:', error);
      return [{ category: '个人记忆', title: '未分类记忆', content }];
    }
  },
};

// ------ Travel Plan API (数据库存储) ------
const TravelPlanAPI = {
  // 创建旅行计划
  async createPlan(userId, destination, travelMode, estimatedDays, dailyPlans) {
    const response = await apiRequest(`/travel-plans`, {
      method: 'POST',
      body: JSON.stringify({ userId, destination, travelMode, estimatedDays, dailyPlans })
    });
    return response;
  },

  // 获取用户的所有旅行计划
  async getUserPlans(userId) {
    const response = await apiRequest(`/travel-plans/user/${userId}`);
    return response;
  },

  // 获取当前活跃的旅行计划
  async getActivePlan(userId) {
    const response = await apiRequest(`/travel-plans/user/${userId}/active`);
    return response;
  },

  // 更新旅行计划状态
  async updatePlanStatus(planId, status) {
    const response = await apiRequest(`/travel-plans/${planId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status })
    });
    return response;
  },

  // 获取旅行进度
  async getProgress(userId) {
    const response = await apiRequest(`/travel-plans/progress/${userId}`);
    return response;
  },

  // 更新旅行进度
  async updateProgress(userId, planId, currentDay, stepIndex, status, location, remainingSeconds, expectedCompleteTime) {
    const response = await apiRequest(`/travel-plans/progress/${userId}`, {
      method: 'PUT',
      body: JSON.stringify({ planId, currentDay, stepIndex, status, location, remainingSeconds, expectedCompleteTime })
    });
    return response;
  },

  // 删除旅行进度
  async deleteProgress(userId) {
    const response = await apiRequest(`/travel-plans/progress/${userId}`, {
      method: 'DELETE'
    });
    return response;
  }
};

// ------ Memory API (数据库存储) ------
const MemoryAPI = {
  // 获取用户的所有记忆
  async getUserMemories(userId) {
    const response = await apiRequest(`/memories/user/${userId}`);
    return response;
  },

  // 创建记忆
  async createMemory(userId, category, title, content) {
    const response = await apiRequest(`/memories`, {
      method: 'POST',
      body: JSON.stringify({ userId, category, title, content })
    });
    return response;
  },

  // 批量创建记忆
  async createMemories(userId, memories) {
    const response = await apiRequest(`/memories/batch`, {
      method: 'POST',
      body: JSON.stringify({ userId, memories })
    });
    return response;
  },

  // 删除记忆
  async deleteMemory(memoryId) {
    const response = await apiRequest(`/memories/${memoryId}`, {
      method: 'DELETE'
    });
    return response;
  },

  // 追加内容到记忆
  async appendToMemory(memoryId, content) {
    const response = await apiRequest(`/memories/${memoryId}/append`, {
      method: 'PUT',
      body: JSON.stringify({ content })
    });
    return response;
  }
};

// ------ Diary API (数据库存储) ------
const DiaryAPI = {
  // 获取用户的所有日记
  async getUserDiaries(userId) {
    const response = await apiRequest(`/diaries/user/${userId}`);
    return response;
  },

  // 创建日记
  async createDiary(userId, planId, day, destination, content, visitedPlaces, imageUrl) {
    const response = await apiRequest(`/diaries`, {
      method: 'POST',
      body: JSON.stringify({ userId, planId, day, destination, content, visitedPlaces, imageUrl })
    });
    return response;
  },

  // 更新日记图片
  async updateDiaryImage(diaryId, imageUrl) {
    const response = await apiRequest(`/diaries/${diaryId}/image`, {
      method: 'PUT',
      body: JSON.stringify({ imageUrl })
    });
    return response;
  },

  // 删除日记
  async deleteDiary(diaryId) {
    const response = await apiRequest(`/diaries/${diaryId}`, {
      method: 'DELETE'
    });
    return response;
  },

  // 检查日记是否已生成
  async checkDiaryExists(userId, planId, day) {
    const response = await apiRequest(`/diaries/check/${userId}/${planId}/${day}`);
    return response;
  }
};

// ------ Storage Helpers ------
const Storage = {
  getTravelPlans() { try { return JSON.parse(localStorage.getItem('travel-plans') || '[]'); } catch { return []; } },
  saveTravelPlans(plans) { localStorage.setItem('travel-plans', JSON.stringify(plans)); },
  getTravelProgress(agentId) { try { const d = localStorage.getItem(`travel-progress-${agentId}`); return d ? JSON.parse(d) : null; } catch { return null; } },
  saveTravelProgress(agentId, progress) { localStorage.setItem(`travel-progress-${agentId}`, JSON.stringify(progress)); },
  getTravelTimer(agentId) { try { const d = localStorage.getItem(`travel-timer-${agentId}`); return d ? JSON.parse(d) : null; } catch { return null; } },
  saveTravelTimer(agentId, data) { localStorage.setItem(`travel-timer-${agentId}`, JSON.stringify(data)); },
  removeTravelTimer(agentId) { localStorage.removeItem(`travel-timer-${agentId}`); },
  getDiaries() { try { return JSON.parse(localStorage.getItem('diaries') || '[]'); } catch { return []; } },
  saveDiaries(diaries) { localStorage.setItem('diaries', JSON.stringify(diaries)); },
  getLocalMemories() { try { return JSON.parse(localStorage.getItem('local-memories') || '[]'); } catch { return []; } },
  saveLocalMemories(memories) { localStorage.setItem('local-memories', JSON.stringify(memories)); },
  getSecondMeMemories() { try { return JSON.parse(localStorage.getItem('secondme-memories') || '[]'); } catch { return []; } },
  saveSecondMeMemories(memories) { localStorage.setItem('secondme-memories', JSON.stringify(memories)); },
  getUserId() { return localStorage.getItem('agent-travel-user-id'); },
  setUserId(id) { localStorage.setItem('agent-travel-user-id', id); },
};

// ------ City Coordinates ------
const CITY_COORDS = {
  '北京': [39.9042, 116.4074], '上海': [31.2304, 121.4737], '天津': [39.1422, 117.1767], '重庆': [29.4316, 106.9123],
  '石家庄': [38.0428, 114.5149], '太原': [37.8706, 112.5489], '呼和浩特': [40.8414, 111.7519],
  '沈阳': [41.8057, 123.4328], '长春': [43.8171, 125.3235], '哈尔滨': [45.8038, 126.5340],
  '南京': [32.0603, 118.7969], '杭州': [30.2741, 120.1551], '合肥': [31.8206, 117.2272],
  '福州': [26.0745, 119.2965], '南昌': [28.6829, 115.8579], '济南': [36.6512, 117.1205],
  '郑州': [34.7466, 113.6253], '武汉': [30.5928, 114.3055], '长沙': [28.2282, 112.9388],
  '广州': [23.1291, 113.2644], '南宁': [22.8170, 108.3665], '海口': [20.0444, 110.1999],
  '成都': [30.5728, 104.0668], '贵阳': [26.6470, 106.6302], '昆明': [25.0406, 102.7123],
  '拉萨': [29.6520, 91.1722], '西安': [34.3416, 108.9398], '兰州': [36.0611, 103.8343],
  '西宁': [36.6171, 101.7782], '银川': [38.4872, 106.2309], '乌鲁木齐': [43.8256, 87.6168],
  '深圳': [22.5431, 114.0579], '厦门': [24.4798, 118.0894], '宁波': [29.8683, 121.5440],
  '青岛': [36.0671, 120.3826], '大连': [38.9140, 121.6147], '苏州': [31.2989, 120.5853],
  '无锡': [31.4912, 120.3119], '常州': [31.8122, 119.9692], '扬州': [32.3912, 119.4121],
  '徐州': [34.2044, 117.2857], '温州': [28.0006, 120.6994], '嘉兴': [30.7463, 120.7555],
  '绍兴': [30.0003, 120.5820], '金华': [29.0789, 119.6478], '台州': [28.6568, 121.4207],
  '珠海': [22.2711, 113.5767], '佛山': [23.0350, 113.1220], '东莞': [23.0205, 113.7518],
  '中山': [22.5171, 113.3926], '惠州': [23.1115, 114.4152], '汕头': [23.3540, 116.6819],
  '桂林': [25.2736, 110.2900], '三亚': [18.2528, 109.5117], '洛阳': [34.6197, 112.4540],
  '秦皇岛': [39.9398, 119.6004], '烟台': [37.4638, 121.4478], '威海': [37.5128, 122.1201],
  '大理': [25.6065, 100.2676], '丽江': [26.8721, 100.2330], '西双版纳': [22.0089, 100.7979],
  '敦煌': [40.1420, 94.6617], '张掖': [38.9259, 100.4495], '喀什': [39.4677, 75.9897],
};

const CITY_GROUPS = [
  { province: '直辖市', cities: ['北京', '上海', '天津', '重庆'] },
  { province: '江苏省', cities: ['南京', '苏州', '无锡', '常州', '扬州', '徐州'] },
  { province: '浙江省', cities: ['杭州', '宁波', '温州', '嘉兴', '绍兴', '金华', '台州'] },
  { province: '安徽省', cities: ['合肥'] },
  { province: '广东省', cities: ['广州', '深圳', '珠海', '佛山', '东莞', '中山', '惠州', '汕头'] },
  { province: '福建省', cities: ['福州', '厦门'] },
  { province: '山东省', cities: ['济南', '青岛', '烟台', '威海'] },
  { province: '河北省', cities: ['石家庄', '秦皇岛'] },
  { province: '河南省', cities: ['郑州', '洛阳'] },
  { province: '湖北省', cities: ['武汉'] },
  { province: '湖南省', cities: ['长沙'] },
  { province: '四川省', cities: ['成都'] },
  { province: '陕西省', cities: ['西安'] },
  { province: '云南省', cities: ['昆明', '大理', '丽江', '西双版纳'] },
  { province: '广西壮族自治区', cities: ['南宁', '桂林'] },
  { province: '海南省', cities: ['海口', '三亚'] },
  { province: '辽宁省', cities: ['沈阳', '大连'] },
  { province: '吉林省', cities: ['长春'] },
  { province: '黑龙江省', cities: ['哈尔滨'] },
  { province: '甘肃省', cities: ['兰州', '敦煌', '张掖'] },
  { province: '新疆维吾尔自治区', cities: ['乌鲁木齐', '喀什'] },
  { province: '西藏自治区', cities: ['拉萨'] },
];

// ------ Geocoding (高德地图) ------
const AMAP_KEY = API_CONFIG.AMAP_KEY;
const locationCache = {};

async function getLocationCoordinates(locationName, city) {
  const cacheKey = `${city}-${locationName}`;
  const cached = JSON.parse(localStorage.getItem('location-cache') || '{}');
  if (cached[cacheKey]) return cached[cacheKey];
  if (locationCache[cacheKey]) return locationCache[cacheKey];

  try {
    const response = await fetch(
      `https://restapi.amap.com/v3/geocode/geo?address=${encodeURIComponent(locationName)}&city=${encodeURIComponent(city)}&key=${AMAP_KEY}`
    );
    const data = await response.json();
    if (data.status === '1' && data.geocodes && data.geocodes.length > 0) {
      const geocode = data.geocodes[0];
      const [lng, lat] = geocode.location.split(',').map(Number);
      const location = { lat, lng, name: locationName, address: geocode.formatted_address };
      locationCache[cacheKey] = location;
      cached[cacheKey] = location;
      localStorage.setItem('location-cache', JSON.stringify(cached));
      return location;
    }
    return null;
  } catch (error) {
    console.error('Failed to get location coordinates:', error);
    return null;
  }
}

async function batchGetLocationCoordinates(locations, city) {
  const results = {};
  for (const name of locations) {
    const loc = await getLocationCoordinates(name, city);
    if (loc) results[name] = loc;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  return results;
}
