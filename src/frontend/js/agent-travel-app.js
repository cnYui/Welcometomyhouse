// ============================================================
// Agent Travel App - Main Application Logic
// 4 Tabs: Map, Diaries, Memories, Room
// ============================================================

// ------ Global State ------
const AppState = {
  currentUser: null,
  currentAgent: null,
  allAgents: [],
  travelingAgents: [],
  friends: [],
  travelPlan: null,
  travelProgress: null,
  remainingSeconds: 0,
  timerInterval: null,
  isGeneratingDiary: false,
  isProcessingNextSpot: false,
  map: null,
  mapMarkers: [],
  mapPolylines: [],
  generatingDiaryDays: new Set(),
  expandedDays: new Set([1]),
  TEST_MODE: false,
  cityChatroom: {
    isOpen: false,
    city: null,
    conversations: [],
    loading: false,
    error: null
  }
};

// ------ Tab Switching ------
function switchTab(tabName) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
  const tabEl = document.getElementById(`tab-${tabName}`);
  if (tabEl) tabEl.classList.add('active');
  const tabBtn = document.querySelector(`.tab-btn[data-tab="${tabName}"]`);
  if (tabBtn) tabBtn.classList.add('active');

  // Refresh tab content
  if (tabName === 'map') refreshMapTab();
  if (tabName === 'diaries') refreshDiariesTab();
  if (tabName === 'memories') refreshMemoriesTab();
  if (tabName === 'room') refreshRoomTab();
}

// ============================================================
// INITIALIZATION
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
  await initApp();
});

async function initApp() {
  // 检查是否是SecondMe OAuth回调
  const urlParams = new URLSearchParams(window.location.search);
  const code = urlParams.get('code');
  const state = urlParams.get('state');
  const savedState = sessionStorage.getItem('secondme_oauth_state');
  
  if (code && state) {
    console.log('🔐 检测到SecondMe OAuth回调');
    
    // 验证state
    if (state !== savedState) {
      console.error('❌ State不匹配，可能是CSRF攻击');
      showToast('授权失败：安全验证失败', 'error');
    } else {
      try {
        showLoading('正在连接SecondMe...');
        
        // 交换code获取token
        await SecondMeService.handleCallback(code);
        
        // 获取用户信息
        const userInfo = await SecondMeService.getUserInfo();
        if (userInfo) {
          localStorage.setItem('secondme_user_info', JSON.stringify(userInfo));
          showToast(`SecondMe连接成功！欢迎 ${userInfo.name}`, 'success');
        }
        
        hideLoading();
      } catch (error) {
        console.error('❌ SecondMe OAuth失败:', error);
        showToast('SecondMe连接失败：' + error.message, 'error');
        hideLoading();
      }
    }
    
    // 清理URL参数和sessionStorage
    sessionStorage.removeItem('secondme_oauth_state');
    window.history.replaceState({}, document.title, window.location.pathname);
  }
  
  // 使用登录系统的用户信息
  const currentUser = getCurrentUser();
  if (currentUser) {
    AppState.currentUser = {
      id: currentUser.id,
      name: currentUser.nickname || currentUser.username,
      personality: currentUser.bio || ''
    };
    
    // 尝试加载用户的 agent 信息
    try {
      const agentResp = await BackendAPI.getAgentByUserId(currentUser.id);
      console.log('🔍 后端返回的 agent 数据:', agentResp);
      
      if (agentResp.data) {
        AppState.currentAgent = agentResp.data;
        
        // 统一状态：将 is_traveling 转换为 status
        if (!AppState.currentAgent.status) {
          AppState.currentAgent.status = (AppState.currentAgent.is_traveling === 1) ? 'traveling' : 'idle';
        }
        
        console.log('📊 Agent 状态:', {
          'is_traveling': AppState.currentAgent.is_traveling,
          'status': AppState.currentAgent.status,
          'location_name': AppState.currentAgent.location_name
        });
        
        // 如果agent有location_name，转换为currentLocation对象
        if (AppState.currentAgent.location_name) {
          const coords = CITY_COORDS[AppState.currentAgent.location_name] || CITY_COORDS['北京'];
          AppState.currentAgent.currentLocation = {
            name: AppState.currentAgent.location_name,
            lat: coords[0],
            lng: coords[1]
          };
          console.log('📍 用户出发地已设置:', AppState.currentAgent.currentLocation);
        } else {
          console.log('⚠️ 用户还没有设置出发地');
        }
      }
    } catch (e) { 
      console.log('ℹ️ 用户还没有agent信息', e);
    }
  }

  // Fetch all agents for map
  try {
    const allResp = await BackendAPI.getAllAgents();
    if (allResp.data) AppState.allAgents = allResp.data;
  } catch (e) {}
  try {
    const travResp = await BackendAPI.getTravelingAgents();
    if (travResp.data) AppState.travelingAgents = travResp.data;
  } catch (e) {}

  // Initialize map
  initTravelMap();

  // Load travel plan if agent is traveling
  console.log('🔍 检查是否需要加载旅行计划:', {
    'hasAgent': !!AppState.currentAgent,
    'status': AppState.currentAgent?.status,
    'is_traveling': AppState.currentAgent?.is_traveling
  });
  
  if (AppState.currentAgent && AppState.currentAgent.status === 'traveling') {
    console.log('✅ 用户正在旅行，加载旅行计划...');
    await loadTravelPlan();
  } else {
    console.log('❌ 用户未在旅行，不加载旅行计划');
  }

  // Refresh initial tab
  refreshMapTab();

  // 检查是否有待打开的聊天室
  checkPendingChatroom();

  // Periodic refresh for multi-agent and travel progress
  setInterval(async () => {
    try {
      const allResp = await BackendAPI.getAllAgents();
      if (allResp.data) AppState.allAgents = allResp.data;
      const travResp = await BackendAPI.getTravelingAgents();
      if (travResp.data) AppState.travelingAgents = travResp.data;
      
      // 🔥 定期检查旅行进度，确保状态同步
      if (AppState.currentAgent && AppState.currentAgent.status === 'traveling') {
        const progressResp = await TravelPlanAPI.getProgress(AppState.currentAgent.id);
        if (progressResp.success && progressResp.data) {
          const latestProgress = progressResp.data;
          
          // 检测状态变化
          const oldStatus = AppState.travelProgress?.status;
          const newStatus = latestProgress.status;
          
          // 如果状态从 traveling 变成 all_completed，显示完成弹窗
          if (oldStatus === 'traveling' && newStatus === 'all_completed') {
            console.log('🎉 旅行已完成（定期检查发现）');
            AppState.travelProgress = latestProgress;
            refreshMapTab();
            setTimeout(() => {
              showCompletionModal();
            }, 500);
          } else if (latestProgress.stepIndex !== AppState.travelProgress?.stepIndex) {
            // 景点已推进，更新状态
            console.log('📍 景点已推进（定期检查发现）');
            AppState.travelProgress = latestProgress;
            
            // 重新计算剩余时间
            if (latestProgress.expectedCompleteTime) {
              const now = Date.now();
              const expectedTime = new Date(latestProgress.expectedCompleteTime).getTime();
              const remainingMs = expectedTime - now;
              
              if (remainingMs > 0) {
                AppState.remainingSeconds = Math.floor(remainingMs / 1000);
                console.log(`⏰ 更新剩余时间: ${AppState.remainingSeconds} 秒`);
                
                // 重新开始倒计时
                if (latestProgress.status === 'traveling') {
                  startCountdown();
                }
              }
            }
            
            refreshMapTab();
          }
        }
      }
    } catch (e) {
      console.error('定期刷新失败:', e);
    }
  }, 30000); // 每30秒检查一次
}

// ============================================================
// MAP TAB
// ============================================================
function initTravelMap() {
  const mapContainer = document.getElementById('travelMap');
  if (!mapContainer) {
    console.error('❌ 地图容器不存在');
    return;
  }
  
  if (!window.L) {
    console.error('❌ Leaflet库未加载');
    return;
  }
  
  try {
    // 默认中心点：北京
    let center = [39.9042, 116.4074]; // Leaflet uses [lat, lng]
    
    if (AppState.currentAgent?.currentLocation) {
      center = [AppState.currentAgent.currentLocation.lat, AppState.currentAgent.currentLocation.lng];
      console.log('📍 地图中心设置为:', AppState.currentAgent.currentLocation.name, center);
    }
    
    // 创建 Leaflet 地图
    AppState.map = L.map('travelMap', {
      center: center,
      zoom: 10,
      zoomControl: true,
      attributionControl: true
    });
    
    // 添加 OpenStreetMap 瓦片层
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(AppState.map);
    
    // 添加地图图例
    addMapLegend();
    
    console.log('✅ Leaflet地图初始化成功');
  } catch (error) {
    console.error('❌ 地图初始化失败:', error);
  }
}

function refreshMapTab() {
  const agent = AppState.currentAgent;
  const plan = AppState.travelPlan;
  const progress = AppState.travelProgress;

  // 统一状态判断：将 is_traveling 转换为 status
  if (agent && !agent.status) {
    agent.status = (agent.is_traveling === 1) ? 'traveling' : 'idle';
  }

  // Show/hide empty state
  const emptyEl = document.getElementById('mapEmptyState');
  const routeEl = document.getElementById('mapRouteInfo');
  const statusEl = document.getElementById('mapTravelStatus');
  const timerEl = document.getElementById('mapTimer');
  const actionEl = document.getElementById('mapActionBtn');
  const planEl = document.getElementById('mapTravelPlan');
  const genEl = document.getElementById('mapGeneratingDiary');

  if (!agent) {
    emptyEl.style.display = 'block';
    routeEl.innerHTML = '';
    statusEl.innerHTML = '';
    timerEl.style.display = 'none';
    actionEl.innerHTML = '';
    planEl.innerHTML = '';
    genEl.style.display = 'none';
    return;
  }
  emptyEl.style.display = 'none';

  // Route info - Neo-Brutalism 风格
  if (plan || agent.destination) {
    console.log('🔍 渲染路线信息 - agent:', agent);
    console.log('🔍 agent.currentLocation:', agent.currentLocation);
    console.log('🔍 agent.location_name:', agent.location_name);
    
    const from = agent.currentLocation?.name || agent.location_name || '出发地';
    const to = plan?.destination || agent.destination || '目的地';
    const modeText = { 
      plane: '✈️ 飞机', 
      train: '🚄 火车', 
      car: '🚗 汽车', 
      ship: '🚢 轮船', 
      walk: '🚶 步行', 
      same_city: '🚶 同城漫步' 
    }[agent.travelMode] || '';
    
    routeEl.innerHTML = `
      <div style="background:linear-gradient(135deg, #E8F5E9, #E3F2FD);border:4px solid #000;padding:16px;margin-bottom:12px;">
        <div style="font-size:11px;color:#666;font-weight:700;margin-bottom:8px;text-transform:uppercase;">旅行路线</div>
        <div style="display:flex;align-items:center;gap:8px;font-size:14px;">
          <span style="font-weight:900;color:#000;">${from}</span>
          <span style="font-size:18px;font-weight:900;">→</span>
          <span style="font-weight:900;color:#2D5BFF;">${to}</span>
        </div>
        ${plan ? `
          <div style="display:flex;justify-content:space-between;margin-top:12px;padding-top:12px;border-top:2px solid rgba(0,0,0,0.1);">
            <div style="font-size:11px;">
              <div style="color:#666;margin-bottom:4px;">出行方式</div>
              <div style="font-weight:900;color:#000;">${modeText}</div>
            </div>
            <div style="font-size:11px;text-align:right;">
              <div style="color:#666;margin-bottom:4px;">预计旅途</div>
              <div style="font-weight:900;color:#000;">${plan.estimatedDays} 天</div>
            </div>
          </div>
        ` : ''}
      </div>`;
  } else {
    routeEl.innerHTML = '';
  }

  // Travel status - Neo-Brutalism 风格
  if (agent.status === 'traveling' && progress) {
    if (progress.status === 'traveling') {
      const mins = Math.floor(AppState.remainingSeconds / 60);
      const secs = AppState.remainingSeconds % 60;
      statusEl.innerHTML = `
        <div style="background:#E3F2FD;border:4px solid #000;padding:12px;margin-bottom:12px;">
          <div style="display:flex;align-items:center;gap:8px;">
            <i class="ri-navigation-line animate-pulse" style="font-size:18px;color:#2D5BFF;"></i>
            <div style="flex:1;">
              <div style="font-weight:900;color:#000;font-size:13px;">正在前往 ${progress.location}</div>
              ${AppState.remainingSeconds > 0 ? `
                <div style="font-size:11px;color:#2D5BFF;margin-top:4px;font-weight:700;">
                  剩余时间 ${mins}:${String(secs).padStart(2, '0')}
                </div>
              ` : ''}
            </div>
          </div>
        </div>`;
    } else if (progress.status === 'all_completed') {
      statusEl.innerHTML = `
        <div style="background:#E8F5E9;border:4px solid #000;padding:12px;margin-bottom:12px;">
          <div style="display:flex;align-items:center;gap:8px;">
            <i class="ri-checkbox-circle-line" style="font-size:18px;color:#00E676;"></i>
            <span style="font-weight:900;color:#000;font-size:13px;">所有旅程已完成，已回家</span>
          </div>
        </div>`;
    } else {
      statusEl.innerHTML = `
        <div style="background:#FFF8E1;border:4px solid #000;padding:12px;margin-bottom:12px;">
          <div style="display:flex;align-items:center;gap:8px;">
            <i class="ri-checkbox-circle-line" style="font-size:18px;color:#FFB300;"></i>
            <span style="font-weight:900;color:#000;font-size:13px;">第${progress.currentDay}天已完成</span>
          </div>
        </div>`;
    }
  } else {
    statusEl.innerHTML = '';
  }

  // Timer
  if (agent.status === 'traveling' && progress && progress.status === 'traveling' && AppState.remainingSeconds > 0) {
    timerEl.style.display = 'block';
    updateTimerDisplay();
  } else {
    timerEl.style.display = 'none';
  }

  // Generating diary indicator
  genEl.style.display = AppState.isGeneratingDiary ? 'block' : 'none';

  // Action button - 修复：根据状态显示正确的按钮
  if (agent.status === 'traveling') {
    actionEl.innerHTML = `<button class="nb-btn nb-btn-danger" style="width:100%;" onclick="endTravel()"><i class="ri-stop-circle-line"></i> 结束旅程</button>`;
  } else {
    actionEl.innerHTML = `<button class="nb-btn nb-btn-primary" style="width:100%;" onclick="openStartTravelModal()"><i class="ri-plane-line"></i> 开始旅行</button>`;
  }

  // Travel plan display - Neo-Brutalism 风格
  console.log('🔍 旅行计划显示检查:', {
    'agent.status': agent?.status,
    'plan存在': !!plan,
    'progress存在': !!progress,
    'plan.dailyPlans长度': plan?.dailyPlans?.length,
    'progress.currentDay': progress?.currentDay,
    'progress.stepIndex': progress?.stepIndex
  });
  
  if (agent.status === 'traveling' && plan && progress) {
    console.log('✅ 显示旅行计划，调用 renderTravelPlan');
    renderTravelPlan(plan, progress);
  } else {
    console.log('❌ 不显示旅行计划，原因:', {
      'status不是traveling': agent.status !== 'traveling',
      'plan为空': !plan,
      'progress为空': !progress
    });
    planEl.innerHTML = '';
  }

  // Update map markers
  updateMapMarkers();
}

function updateTimerDisplay() {
  const secs = AppState.remainingSeconds;
  const min = Math.floor(secs / 60);
  const sec = secs % 60;
  const display = document.getElementById('timerDisplay');
  if (display) display.textContent = `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

function renderTravelPlan(plan, progress) {
  console.log('🎨 renderTravelPlan 被调用:', {
    'plan.estimatedDays': plan.estimatedDays,
    'plan.dailyPlans.length': plan.dailyPlans.length,
    'progress.currentDay': progress.currentDay,
    'progress.stepIndex': progress.stepIndex
  });
  
  const container = document.getElementById('mapTravelPlan');
  if (!container) {
    console.error('❌ mapTravelPlan 容器不存在');
    return;
  }
  
  let html = '<div style="font-size:11px;font-weight:900;margin-bottom:12px;text-transform:uppercase;color:#666;">旅行计划</div>';

  for (let day = 1; day <= plan.estimatedDays; day++) {
    const daySpots = plan.dailyPlans.filter(s => s.day === day);
    const isCurrentDay = day === progress.currentDay;
    const isDayCompleted = day < progress.currentDay || (day === progress.currentDay && progress.status === 'all_completed');
    const isPending = day > progress.currentDay; // 未开始的天数
    const isExpanded = AppState.expandedDays.has(day);
    
    // 天数卡片样式 - 修改配色
    let dayBgColor, dayBorderColor, dayTextColor;
    
    if (isCurrentDay) {
      // 当前天：黑色边框，白色背景
      dayBgColor = '#FFF';
      dayBorderColor = '#000';
      dayTextColor = '#000';
    } else if (isDayCompleted) {
      // 已完成：黑色边框，浅灰背景
      dayBgColor = '#F5F5F5';
      dayBorderColor = '#000';
      dayTextColor = '#999';
    } else {
      // 未开始：浅灰边框，浅灰背景
      dayBgColor = '#F9F9F9';
      dayBorderColor = '#E0E0E0';
      dayTextColor = '#999';
    }

    html += `
      <div style="border:4px solid ${dayBorderColor};background:${dayBgColor};margin-bottom:8px;overflow:hidden;">
        <!-- 天数标题 -->
        <button 
          onclick="toggleDay(${day})" 
          style="width:100%;padding:12px;display:flex;align-items:center;justify-content:space-between;background:none;border:none;cursor:pointer;transition:opacity 0.2s;"
          onmouseover="this.style.opacity='0.8'" 
          onmouseout="this.style.opacity='1'"
        >
          <div style="display:flex;align-items:center;gap:8px;">
            <i class="ri-${isExpanded ? 'arrow-down' : 'arrow-right'}-s-line" style="font-size:16px;color:#666;"></i>
            <span style="font-size:14px;font-weight:900;color:${dayTextColor};">第 ${day} 天</span>
            ${isDayCompleted ? '<i class="ri-checkbox-circle-fill" style="font-size:14px;color:#00E676;"></i>' : ''}
          </div>
          <span style="font-size:11px;color:#666;font-weight:700;">${daySpots.length} 个景点</span>
        </button>
        
        <!-- 景点列表 -->
        ${isExpanded ? `
          <div style="padding:0 12px 12px 12px;">
            ${daySpots.map((spot) => {
              const globalIndex = plan.dailyPlans.findIndex(s => s === spot);
              const isCompleted = progress.status === 'all_completed' 
                ? globalIndex <= progress.stepIndex 
                : globalIndex < progress.stepIndex;
              const isCurrent = globalIndex === progress.stepIndex && progress.status === 'traveling';
              const displayDuration = AppState.TEST_MODE ? 1 : spot.duration;
              
              // Checkbox 样式
              let checkboxHtml = '';
              if (isCompleted) {
                checkboxHtml = `
                  <div style="width:20px;height:20px;border:3px solid #00E676;background:#00E676;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                    <i class="ri-check-line" style="font-size:14px;color:#fff;font-weight:900;"></i>
                  </div>`;
              } else if (isCurrent) {
                // 当前景点：蓝色高亮
                checkboxHtml = `
                  <div style="width:20px;height:20px;border:3px solid #2D5BFF;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                    <div style="width:10px;height:10px;background:#2D5BFF;border-radius:50%;animation:pulse 1.5s infinite;"></div>
                  </div>`;
              } else {
                checkboxHtml = `<div style="width:20px;height:20px;border:3px solid #ccc;flex-shrink:0;"></div>`;
              }
              
              // 当前景点：蓝色高亮背景
              const spotBg = isCurrent ? '#E3F2FD' : 'transparent';
              const spotBorder = isCurrent ? '2px solid #2D5BFF' : 'none';
              const nameColor = isCompleted ? '#999' : isCurrent ? '#2D5BFF' : '#000';
              const nameDecoration = isCompleted ? 'line-through' : 'none';
              const descColor = isCompleted ? '#ccc' : isCurrent ? '#2D5BFF' : '#666';
              
              return `
                <div style="display:flex;align-items:flex-start;gap:10px;padding:10px;margin-bottom:6px;background:${spotBg};border:${spotBorder};">
                  ${checkboxHtml}
                  <div style="flex:1;min-width:0;">
                    <div style="font-weight:900;font-size:13px;color:${nameColor};text-decoration:${nameDecoration};">${spot.location}</div>
                    <div style="font-size:11px;color:${descColor};margin-top:4px;line-height:1.4;">${spot.description}</div>
                    <div style="font-size:10px;color:#999;margin-top:4px;font-weight:700;">${displayDuration} 分钟</div>
                  </div>
                </div>`;
            }).join('')}
          </div>
        ` : ''}
      </div>`;
  }

  container.innerHTML = html;
}

function toggleDay(day) {
  if (AppState.expandedDays.has(day)) {
    AppState.expandedDays.delete(day);
  } else {
    AppState.expandedDays.add(day);
  }
  if (AppState.travelPlan && AppState.travelProgress) {
    renderTravelPlan(AppState.travelPlan, AppState.travelProgress);
  }
}

function updateMapMarkers() {
  if (!AppState.map) return;
  
  // Clear old markers/polylines
  AppState.mapMarkers.forEach(m => AppState.map.removeLayer(m));
  AppState.mapPolylines.forEach(p => AppState.map.removeLayer(p));
  AppState.mapMarkers = [];
  AppState.mapPolylines = [];

  // 🔥 优先显示当前用户的旅行路线（出发地 → 目的地）
  const agent = AppState.currentAgent;
  const plan = AppState.travelPlan;
  
  if (agent && plan && agent.currentLocation && plan.destination) {
    const startCoords = CITY_COORDS[agent.currentLocation.name];
    const endCoords = CITY_COORDS[plan.destination];
    
    console.log('🗺️ 显示旅行路线:', {
      '出发地': agent.currentLocation.name,
      '出发地坐标': startCoords,
      '目的地': plan.destination,
      '目的地坐标': endCoords
    });
    
    if (startCoords && endCoords) {
      // Start marker (出发地)
      const startMarker = L.marker([startCoords[0], startCoords[1]], {
        icon: L.divIcon({
          className: 'custom-marker',
          html: `<div style="background:#00E676;border:3px solid #000;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:16px;">📍</div>`,
          iconSize: [32, 32],
          iconAnchor: [16, 16]
        })
      }).bindPopup(`<strong>出发地</strong><br>${agent.currentLocation.name}`);
      startMarker.addTo(AppState.map);
      AppState.mapMarkers.push(startMarker);

      // End marker (目的地)
      const endMarker = L.marker([endCoords[0], endCoords[1]], {
        icon: L.divIcon({
          className: 'custom-marker',
          html: `<div style="background:#FF5A5F;border:3px solid #000;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:16px;">🎯</div>`,
          iconSize: [32, 32],
          iconAnchor: [16, 16]
        })
      }).bindPopup(`<strong>目的地</strong><br>${plan.destination}`);
      endMarker.addTo(AppState.map);
      AppState.mapMarkers.push(endMarker);

      // Polyline (虚线连接)
      const polyline = L.polyline(
        [[startCoords[0], startCoords[1]], [endCoords[0], endCoords[1]]],
        {
          color: '#FFE600',
          weight: 4,
          opacity: 0.8,
          dashArray: '10, 10'
        }
      );
      polyline.addTo(AppState.map);
      AppState.mapPolylines.push(polyline);
      
      console.log('✅ 出发地和目的地标记已添加');
    } else {
      console.warn('⚠️ 无法获取城市坐标:', {
        '出发地': agent.currentLocation.name,
        '目的地': plan.destination
      });
    }
  }

  // Show other traveling agents routes
  AppState.travelingAgents.forEach(agent => {
    // 跳过当前用户（已经显示过了）
    if (agent.id === AppState.currentAgent?.id) return;
    
    // 适配后端返回的数据格式：location_name 和 destination
    const startLocationName = agent.location_name;
    const endLocationName = agent.destination;
    
    if (!startLocationName || !endLocationName) {
      console.log(`⚠️ 用户 ${agent.nickname} 缺少出发地或目的地信息`);
      return;
    }
    
    const startCoords = CITY_COORDS[startLocationName];
    const endCoords = CITY_COORDS[endLocationName];
    
    if (!startCoords || !endCoords) {
      console.log(`⚠️ 无法获取坐标: ${startLocationName} → ${endLocationName}`);
      return;
    }

    console.log(`🗺️ 显示其他用户路线: ${agent.nickname} (${startLocationName} → ${endLocationName})`);

    const color = '#2D5BFF';

    // Start marker (Leaflet uses [lat, lng])
    const startMarker = L.marker([startCoords[0], startCoords[1]], {
      icon: L.divIcon({
        className: 'custom-marker',
        html: `<div style="background:#00E676;border:3px solid #000;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:16px;">📍</div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      })
    }).bindPopup(`<strong>${agent.nickname}</strong><br>出发地: ${startLocationName}`);
    startMarker.addTo(AppState.map);
    AppState.mapMarkers.push(startMarker);

    // End marker
    const endMarker = L.marker([endCoords[0], endCoords[1]], {
      icon: L.divIcon({
        className: 'custom-marker',
        html: `<div style="background:#FF5A5F;border:3px solid #000;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:16px;">🎯</div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      })
    }).bindPopup(`<strong>${agent.nickname}</strong><br>目的地: ${endLocationName}`);
    endMarker.addTo(AppState.map);
    AppState.mapMarkers.push(endMarker);

    // Polyline
    const polyline = L.polyline(
      [[startCoords[0], startCoords[1]], [endCoords[0], endCoords[1]]],
      {
        color: color,
        weight: 4,
        opacity: 0.8,
        dashArray: '10, 10'
      }
    );
    polyline.addTo(AppState.map);
    AppState.mapPolylines.push(polyline);
  });

  // Show current agent's travel plan spots on map
  const progress = AppState.travelProgress;
  if (plan && plan.dailyPlans) {
    plan.dailyPlans.forEach((step, index) => {
      if (!step.lat || !step.lng) return;
      const isCompleted = progress && (progress.status === 'all_completed' 
        ? index <= progress.stepIndex 
        : index < progress.stepIndex);
      const isCurrent = progress && index === progress.stepIndex;

      let bgColor = '#999';
      let textColor = '#fff';
      if (isCompleted) {
        bgColor = '#00E676';
        textColor = '#000';
      }
      if (isCurrent) {
        bgColor = '#FF5A5F';
        textColor = '#fff';
      }

      const marker = L.marker([step.lat, step.lng], {
        icon: L.divIcon({
          className: 'custom-marker',
          html: `<div style="width:28px;height:28px;border:3px solid #000;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:900;background:${bgColor};color:${textColor};">${index + 1}</div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14]
        })
      });
      
      const statusText = isCompleted ? '✓ 已完成' : isCurrent ? '● 进行中' : '○ 待前往';
      marker.bindPopup(`
        <div style="padding:8px;font-size:13px;min-width:150px;">
          <strong>${step.location}</strong><br>
          ${step.description}<br>
          停留: ${step.duration}分钟<br>
          ${statusText}
        </div>
      `);
      
      marker.addTo(AppState.map);
      AppState.mapMarkers.push(marker);
    });

    // Fit map to show all spots
    if (plan.dailyPlans.some(s => s.lat && s.lng)) {
      const validSpots = plan.dailyPlans.filter(s => s.lat && s.lng);
      if (validSpots.length > 0) {
        const bounds = L.latLngBounds(validSpots.map(s => [s.lat, s.lng]));
        AppState.map.fitBounds(bounds, { padding: [50, 50] });
      }
    }
  }
  
  // 🌍 加载公开行程（World页面功能整合）
  loadPublicJourneysOnMap();
}

// ------ Load Travel Plan from localStorage ------
async function loadTravelPlan() {
  const agent = AppState.currentAgent;
  console.log('📋 loadTravelPlan 被调用, agent:', agent);
  
  if (!agent) {
    console.log('❌ 没有 agent，退出');
    return;
  }
  
  // 统一状态判断：只使用 status 字段
  if (agent.status !== 'traveling') {
    console.log('❌ agent.status 不是 traveling，当前状态:', agent.status);
    return;
  }

  // 从数据库读取旅行计划
  try {
    const planResp = await TravelPlanAPI.getActivePlan(agent.id);
    console.log('📦 从数据库读取的旅行计划:', planResp);
    
    if (!planResp.success || !planResp.data) {
      console.log('❌ 没有找到活跃的旅行计划');
      return;
    }

    const currentPlan = planResp.data;
    console.log('✅ 找到旅行计划:', currentPlan);

    // Validate and fix: ensure all spots have day field
    currentPlan.dailyPlans = currentPlan.dailyPlans.map((spot, index) => ({
      ...spot,
      day: spot.day || Math.floor(index / 4) + 1,
    }));

    AppState.travelPlan = currentPlan;
    console.log('✅ AppState.travelPlan 已设置:', AppState.travelPlan);

    // 从数据库读取进度（后端会自动检查并推进）
    const progressResp = await TravelPlanAPI.getProgress(agent.id);
    console.log('📦 从数据库读取的 progress:', progressResp);
    
    if (progressResp.success && progressResp.data) {
      const savedProgress = progressResp.data;
      
      // 检查进度是否有效
      const savedSpot = currentPlan.dailyPlans[savedProgress.stepIndex];
      const isValid = savedSpot && savedProgress.stepIndex < currentPlan.dailyPlans.length;
      
      if (isValid) {
        if (!savedProgress.currentDay) {
          savedProgress.currentDay = savedSpot.day || 1;
        }
        
        AppState.travelProgress = savedProgress;
        
        // 🔥 核心改动：基于 expectedCompleteTime 计算剩余时间
        if (savedProgress.expectedCompleteTime) {
          const now = Date.now();
          const expectedTime = new Date(savedProgress.expectedCompleteTime).getTime();
          const remainingMs = expectedTime - now;
          
          if (remainingMs > 0) {
            AppState.remainingSeconds = Math.floor(remainingMs / 1000);
            console.log(`⏰ 基于预计完成时间计算剩余: ${AppState.remainingSeconds} 秒`);
            
            // 开始倒计时
            if (savedProgress.status === 'traveling') {
              startCountdown();
            }
          } else {
            // 时间已过，后端应该已经推进了，再次请求获取最新状态
            AppState.remainingSeconds = 0;
            console.log('⏰ 时间已过，再次请求后端获取最新进度...');
            
            // 延迟100ms后再次请求，给后端时间处理
            setTimeout(async () => {
              const latestProgressResp = await TravelPlanAPI.getProgress(agent.id);
              if (latestProgressResp.success && latestProgressResp.data) {
                const latestProgress = latestProgressResp.data;
                console.log('📦 获取到最新进度:', latestProgress);
                
                // 🎉 检测状态变化：如果从 traveling 变成 all_completed，说明刚完成
                const wasCompleted = savedProgress.status === 'all_completed';
                const isNowCompleted = latestProgress.status === 'all_completed';
                
                if (!wasCompleted && isNowCompleted) {
                  console.log('🎉 旅行刚刚完成！显示完成弹窗');
                  // 延迟显示弹窗，让界面先更新
                  setTimeout(() => {
                    showCompletionModal();
                  }, 500);
                }
                
                // 更新进度
                AppState.travelProgress = latestProgress;
                
                // 重新计算剩余时间
                if (latestProgress.expectedCompleteTime) {
                  const newNow = Date.now();
                  const newExpectedTime = new Date(latestProgress.expectedCompleteTime).getTime();
                  const newRemainingMs = newExpectedTime - newNow;
                  
                  if (newRemainingMs > 0) {
                    AppState.remainingSeconds = Math.floor(newRemainingMs / 1000);
                    console.log(`⏰ 更新后的剩余时间: ${AppState.remainingSeconds} 秒`);
                    
                    // 开始倒计时
                    if (AppState.travelProgress.status === 'traveling') {
                      startCountdown();
                    }
                  } else {
                    console.log('⏰ 最新进度时间仍已过期，可能旅行已完成');
                  }
                }
                
                // 刷新界面
                refreshMapTab();
              }
            }, 100);
            
            return; // 提前返回，等待异步更新
          }
        } else {
          // 兼容旧数据：使用 remainingSeconds
          AppState.remainingSeconds = savedProgress.remainingSeconds || 0;
        }
        
        console.log('✅ 使用已保存的 progress:', AppState.travelProgress);
        
        // Start countdown if traveling
        if (AppState.travelProgress.status === 'traveling') {
          console.log('⏱️ 开始倒计时');
          startCountdown();
        }
        
        // 刷新地图显示
        refreshMapTab();
      } else {
        console.log('⚠️ 保存的 progress 无效');
      }
    }
  } catch (error) {
    console.error('❌ 加载旅行计划失败:', error);
  }
}

// ------ Countdown Timer ------
function startCountdown() {
  if (AppState.timerInterval) clearInterval(AppState.timerInterval);

  const plan = AppState.travelPlan;
  const progress = AppState.travelProgress;
  const agent = AppState.currentAgent;
  if (!plan || !progress || !agent) return;
  if (progress.status !== 'traveling') return;

  const currentStep = plan.dailyPlans[progress.stepIndex];
  if (!currentStep) return;

  // 🔥 核心改动：完全基于 expectedCompleteTime 计算剩余时间
  if (progress.expectedCompleteTime) {
    const now = Date.now();
    const expectedTime = new Date(progress.expectedCompleteTime).getTime();
    const remainingMs = expectedTime - now;
    
    if (remainingMs > 0) {
      AppState.remainingSeconds = Math.floor(remainingMs / 1000);
      console.log(`⏰ 开始倒计时，剩余: ${AppState.remainingSeconds} 秒`);
    } else {
      console.log('⏰ 时间已过期，不启动倒计时');
      return;
    }
  } else {
    // 兜底：如果没有 expectedCompleteTime，使用固定时长
    AppState.remainingSeconds = 1 * 60; // 测试模式：固定1分钟
    console.log('⚠️ 没有 expectedCompleteTime，使用固定时长');
  }

  refreshMapTab();

  AppState.timerInterval = setInterval(async () => {
    if (AppState.travelProgress?.status !== 'traveling') {
      clearInterval(AppState.timerInterval);
      return;
    }

    AppState.remainingSeconds--;
    updateTimerDisplay();

    // 🔥 核心改动：倒计时结束时，重新加载进度（让后端自动推进）
    if (AppState.remainingSeconds <= 0) {
      clearInterval(AppState.timerInterval);
      console.log('⏰ 倒计时结束，重新加载进度...');
      
      // 重新加载旅行计划和进度（后端会自动推进）
      await loadTravelPlan();
      refreshMapTab();
    }
  }, 1000);
}

// ------ Handle Next Spot ------
async function handleNextSpot() {
  const plan = AppState.travelPlan;
  const progress = AppState.travelProgress;
  const agent = AppState.currentAgent;
  if (!plan || !progress || !agent) return;
  if (AppState.isProcessingNextSpot) return;
  if (progress.status === 'all_completed') return;

  AppState.isProcessingNextSpot = true;

  const currentDaySpots = plan.dailyPlans.filter(s => s.day === progress.currentDay);
  const currentDayIndex = currentDaySpots.findIndex(s => s.location === progress.location);

  if (currentDayIndex < currentDaySpots.length - 1) {
    // Next spot in same day
    const nextSpot = currentDaySpots[currentDayIndex + 1];
    const nextIndex = plan.dailyPlans.findIndex(s => s === nextSpot);
    AppState.travelProgress = {
      currentDay: progress.currentDay,
      stepIndex: nextIndex,
      status: 'traveling',
      location: nextSpot.location,
    };
    AppState.remainingSeconds = AppState.TEST_MODE ? 60 : nextSpot.duration * 60;
    
    // 保存进度到数据库
    await TravelPlanAPI.updateProgress(
      agent.id,
      plan.id,
      AppState.travelProgress.currentDay,
      AppState.travelProgress.stepIndex,
      AppState.travelProgress.status,
      AppState.travelProgress.location,
      AppState.remainingSeconds
    );
    
    AppState.isProcessingNextSpot = false;
    startCountdown();
    refreshMapTab();
  } else {
    // Day completed, generate diary
    console.log(`Day ${progress.currentDay} completed! Generating diary...`);
    await generateDailyDiary(progress.currentDay);

    if (progress.currentDay < plan.estimatedDays) {
      // Next day
      const nextDay = progress.currentDay + 1;
      const nextDaySpots = plan.dailyPlans.filter(s => s.day === nextDay);
      if (nextDaySpots.length > 0) {
        const firstSpot = nextDaySpots[0];
        const nextIndex = plan.dailyPlans.findIndex(s => s === firstSpot);
        AppState.travelProgress = {
          currentDay: nextDay,
          stepIndex: nextIndex,
          status: 'traveling',
          location: firstSpot.location,
        };
        AppState.remainingSeconds = AppState.TEST_MODE ? 60 : firstSpot.duration * 60;
        
        // 保存进度到数据库
        await TravelPlanAPI.updateProgress(
          agent.id,
          plan.id,
          AppState.travelProgress.currentDay,
          AppState.travelProgress.stepIndex,
          AppState.travelProgress.status,
          AppState.travelProgress.location,
          AppState.remainingSeconds
        );
        
        AppState.expandedDays.add(nextDay);
        AppState.isProcessingNextSpot = false;
        startCountdown();
        refreshMapTab();
      }
    } else {
      // All days completed
      AppState.travelProgress = {
        currentDay: progress.currentDay,
        stepIndex: plan.dailyPlans.length,
        status: 'all_completed',
        location: progress.location,
      };
      AppState.remainingSeconds = 0;
      
      // 保存完成状态到数据库
      await TravelPlanAPI.updateProgress(
        agent.id,
        plan.id,
        AppState.travelProgress.currentDay,
        AppState.travelProgress.stepIndex,
        AppState.travelProgress.status,
        AppState.travelProgress.location,
        0
      );
      
      // 更新计划状态为已完成
      await TravelPlanAPI.updatePlanStatus(plan.id, 'completed');
      
      AppState.isProcessingNextSpot = false;

      // Reset agent status
      try {
        await BackendAPI.stopTravel(agent.id);
        await BackendAPI.updateStatus(agent.id, 'idle');
        const resp = await BackendAPI.getAgent(agent.id);
        if (resp.data) {
          AppState.currentAgent = resp.data;
          // 统一状态转换
          if (!AppState.currentAgent.status) {
            AppState.currentAgent.status = (AppState.currentAgent.is_traveling === 1) ? 'traveling' : 'idle';
          }
        }
      } catch (e) { console.error('Failed to stop travel:', e); }

      refreshMapTab();
      // 完成弹窗会在 loadTravelPlan 中检测状态变化时显示
    }
  }
}

// ------ Generate Daily Diary ------
async function generateDailyDiary(day) {
  const plan = AppState.travelPlan;
  const agent = AppState.currentAgent;
  const user = AppState.currentUser;
  if (!plan || !agent || !user) return;

  // 检查是否已生成
  try {
    const checkResp = await DiaryAPI.checkDiaryExists(user.id, plan.id, day);
    if (checkResp.success && checkResp.data.exists) {
      console.log(`✅ Day ${day} diary already exists`);
      return;
    }
  } catch (error) {
    console.error('检查日记失败:', error);
  }

  const diaryKey = `diary-generating-${user.id}-${plan.id}-day-${day}`;
  const isGenerating = localStorage.getItem(diaryKey);
  if (isGenerating === 'generating') return;
  if (AppState.generatingDiaryDays.has(day)) return;

  localStorage.setItem(diaryKey, 'generating');
  AppState.generatingDiaryDays.add(day);
  AppState.isGeneratingDiary = true;
  refreshMapTab();

  try {
    const memories = [];
    if (user.name) memories.push(`姓名：${user.name}`);

    const daySpots = plan.dailyPlans.filter(s => s.day === day);
    const visitedPlaces = daySpots.map(step => ({
      location: step.location,
      description: step.description,
    }));

    const diaryContent = await AIService.generateTravelDiary(
      memories, visitedPlaces, plan.destination
    );

    // 保存到数据库
    await DiaryAPI.createDiary(
      user.id,
      plan.id,
      day,
      plan.destination,
      diaryContent,
      visitedPlaces.map(p => p.location),
      null  // imageUrl 暂时为空
    );

    localStorage.setItem(diaryKey, 'completed');
    console.log(`✅ Day ${day} diary saved to database successfully`);
  } catch (error) {
    console.error('❌ Failed to generate daily diary:', error);
    localStorage.removeItem(diaryKey);
    AppState.isProcessingNextSpot = false;
  } finally {
    AppState.isGeneratingDiary = false;
    AppState.generatingDiaryDays.delete(day);
    refreshMapTab();
  }
}

// ------ Start Travel Modal ------
function openStartTravelModal() {
  if (!AppState.currentAgent) {
    showToast('请先在"我的房间"设置起始位置', 'error');
    switchTab('room');
    return;
  }

  // 确保 currentLocation 已设置
  if (!AppState.currentAgent.currentLocation && AppState.currentAgent.location_name) {
    const coords = CITY_COORDS[AppState.currentAgent.location_name] || CITY_COORDS['北京'];
    AppState.currentAgent.currentLocation = {
      name: AppState.currentAgent.location_name,
      lat: coords[0],
      lng: coords[1]
    };
  }

  let cityOptions = '';
  CITY_GROUPS.forEach(group => {
    cityOptions += `<optgroup label="${group.province}">`;
    group.cities.forEach(city => {
      cityOptions += `<option value="${city}">${city}</option>`;
    });
    cityOptions += '</optgroup>';
  });

  const currentLocName = AppState.currentAgent.currentLocation?.name || AppState.currentAgent.location_name || '未知';
  console.log('🗺️ 开始旅行模态框 - 当前位置:', currentLocName, 'agent:', AppState.currentAgent);
  
  const overlay = document.createElement('div');
  overlay.className = 'nb-modal-overlay';
  overlay.id = 'startTravelModal';
  overlay.innerHTML = `
    <div class="nb-modal">
      <div class="nb-modal-header">
        <h2>开始新旅程</h2>
        <button class="nb-modal-close" onclick="closeModal('startTravelModal')">✕</button>
      </div>
      <div class="nb-modal-body">
        <div style="background:#E8F5E9;border:3px solid #000;padding:12px;margin-bottom:16px;display:flex;align-items:center;gap:8px;font-weight:700;">
          <i class="ri-map-pin-line" style="font-size:20px;color:#00E676;"></i>
          当前位置：${currentLocName}
        </div>

        <label class="nb-label"><i class="ri-navigation-line"></i> 目的地</label>
        <select class="nb-select" id="modalDestination" style="margin-bottom:16px;">
          <option value="">请选择目的地城市</option>
          ${cityOptions}
        </select>

        <label class="nb-label">出行方式</label>
        <div class="travel-mode-grid" id="modalTravelModes">
          <div class="travel-mode-btn selected" data-mode="plane" onclick="selectTravelMode(this,'plane')">
            <span class="mode-icon">✈️</span><span>飞机</span>
          </div>
          <div class="travel-mode-btn" data-mode="train" onclick="selectTravelMode(this,'train')">
            <span class="mode-icon">🚄</span><span>火车</span>
          </div>
          <div class="travel-mode-btn" data-mode="car" onclick="selectTravelMode(this,'car')">
            <span class="mode-icon">�</span><span>汽车</span>
          </div>
          <div class="travel-mode-btn" data-mode="ship" onclick="selectTravelMode(this,'ship')">
            <span class="mode-icon">🚢</span><span>轮船</span>
          </div>
          <div class="travel-mode-btn" data-mode="walk" onclick="selectTravelMode(this,'walk')">
            <span class="mode-icon">🚶</span><span>步行</span>
          </div>
        </div>

        <div style="display:flex;gap:12px;margin-top:20px;">
          <button class="nb-btn nb-btn-gray" style="flex:1;" onclick="closeModal('startTravelModal')">取消</button>
          <button class="nb-btn nb-btn-primary" style="flex:1;" onclick="confirmStartTravel()">开始旅行</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(overlay);
}

let selectedTravelMode = 'plane';
function selectTravelMode(el, mode) {
  selectedTravelMode = mode;
  document.querySelectorAll('#modalTravelModes .travel-mode-btn').forEach(b => b.classList.remove('selected'));
  el.classList.add('selected');
}

async function confirmStartTravel() {
  const dest = document.getElementById('modalDestination').value;
  if (!dest) { showToast('请选择目的地', 'error'); return; }
  if (!AppState.currentAgent) return;

  // 确保 currentLocation 已设置
  if (!AppState.currentAgent.currentLocation && AppState.currentAgent.location_name) {
    const coords = CITY_COORDS[AppState.currentAgent.location_name] || CITY_COORDS['北京'];
    AppState.currentAgent.currentLocation = {
      name: AppState.currentAgent.location_name,
      lat: coords[0],
      lng: coords[1]
    };
  }

  const currentLocationName = AppState.currentAgent.currentLocation?.name || AppState.currentAgent.location_name || '未知';
  console.log('🚀 开始旅行 - 出发地:', currentLocationName, '目的地:', dest);

  closeModal('startTravelModal');

  // Show preparing modal
  showPreparingModal();

  try {
    const memories = [];
    if (AppState.currentUser?.name) memories.push(`姓名：${AppState.currentUser.name}`);
    if (currentLocationName !== '未知') memories.push(`当前位置：${currentLocationName}`);

    // Generate travel plan via AI
    const travelPlanResult = await AIService.generateTravelPlan(
      memories, dest, selectedTravelMode, currentLocationName
    );

    // Get coordinates for all spots
    const locationNames = travelPlanResult.dailyPlans.map(p => p.location);
    const coords = await batchGetLocationCoordinates(locationNames, dest);

    const dailyPlansWithCoords = travelPlanResult.dailyPlans.map(p => {
      const c = coords[p.location];
      return {
        ...p,
        lat: c?.lat,
        lng: c?.lng,
        address: c?.address,
        duration: AppState.TEST_MODE ? 1 : p.duration,
      };
    });

    // 保存旅行计划到数据库
    console.log('💾 保存旅行计划到数据库...');
    const planResp = await TravelPlanAPI.createPlan(
      AppState.currentAgent.id,
      dest,
      selectedTravelMode,
      travelPlanResult.estimatedDays,
      dailyPlansWithCoords
    );
    
    if (!planResp.success) {
      throw new Error('保存旅行计划失败');
    }
    
    console.log('✅ 旅行计划已保存，ID:', planResp.data.id);

    // Start travel on backend
    await BackendAPI.startTravel(AppState.currentAgent.id, dest);
    await BackendAPI.updateStatus(AppState.currentAgent.id, 'traveling');

    // Refresh agent
    const resp = await BackendAPI.getAgent(AppState.currentAgent.id);
    if (resp.data) {
      AppState.currentAgent = resp.data;
      // 统一状态转换
      if (!AppState.currentAgent.status) {
        AppState.currentAgent.status = (AppState.currentAgent.is_traveling === 1) ? 'traveling' : 'idle';
      }
    }

    // Load new plan
    await loadTravelPlan();
    
    // 立即刷新地图显示路线和标记
    refreshMapTab();

    setTimeout(() => {
      closeModal('preparingModal');
      // 再次刷新确保界面完全更新
      refreshMapTab();
    }, 2000);
  } catch (error) {
    console.error('开始旅行失败:', error);
    closeModal('preparingModal');
    showToast('开始旅行失败，请重试', 'error');
  }
}

function showPreparingModal() {
  const overlay = document.createElement('div');
  overlay.className = 'nb-modal-overlay';
  overlay.id = 'preparingModal';
  overlay.innerHTML = `
    <div class="nb-modal" style="text-align:center;padding:40px;">
      <div style="font-size:48px;margin-bottom:16px;"><i class="ri-loader-4-line animate-spin" style="display:inline-block;"></i></div>
      <h2 style="font-size:22px;font-weight:900;margin-bottom:8px;">正在准备您的旅程</h2>
      <p style="color:#666;font-size:14px;">AI 正在为您规划最佳路线...</p>
    </div>`;
  document.body.appendChild(overlay);
}

function showCompletionModal() {
  const plan = AppState.travelPlan;
  const overlay = document.createElement('div');
  overlay.className = 'nb-modal-overlay';
  overlay.id = 'completionModal';
  overlay.innerHTML = `
    <div class="nb-modal" style="text-align:center;">
      <div style="background:#00E676;border-bottom:4px solid #000;padding:24px;">
        <div style="font-size:48px;margin-bottom:8px;">🎉</div>
        <h2 style="font-size:28px;font-weight:900;">恭喜您完成旅程！</h2>
      </div>
      <div style="padding:24px;">
        <p style="color:#555;margin-bottom:4px;">您已经完成了所有的旅游景点</p>
        <p style="color:#888;font-size:13px;margin-bottom:16px;">希望这次旅程给您留下了美好的回忆</p>
        ${plan ? `
        <div class="completion-stats">
          <div class="completion-stat">
            <div class="stat-value">${plan.estimatedDays}</div>
            <div class="stat-label">旅行天数</div>
          </div>
          <div class="completion-stat">
            <div class="stat-value">${plan.dailyPlans.length}</div>
            <div class="stat-label">游览景点</div>
          </div>
        </div>` : ''}
        <div style="display:flex;gap:12px;margin-top:16px;">
          <button class="nb-btn nb-btn-primary" style="flex:1;" onclick="closeModal('completionModal');switchTab('diaries');">查看旅游日记</button>
          <button class="nb-btn nb-btn-gray" style="flex:1;" onclick="closeModal('completionModal')">关闭</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(overlay);
}

async function endTravel() {
  if (!AppState.currentAgent) return;
  if (!confirm('确定要结束当前旅程吗？')) return;

  try {
    await BackendAPI.stopTravel(AppState.currentAgent.id);
    await BackendAPI.updateStatus(AppState.currentAgent.id, 'idle');
    const resp = await BackendAPI.getAgent(AppState.currentAgent.id);
    if (resp.data) AppState.currentAgent = resp.data;
  } catch (e) { console.error('Failed to stop travel:', e); }

  AppState.travelPlan = null;
  AppState.travelProgress = null;
  AppState.remainingSeconds = 0;
  if (AppState.timerInterval) clearInterval(AppState.timerInterval);
  if (AppState.currentAgent?.id) Storage.removeTravelTimer(AppState.currentAgent.id);

  refreshMapTab();
}

// ============================================================
// DIARIES TAB
// ============================================================
async function refreshDiariesTab() {
  const container = document.getElementById('diariesList');
  
  if (!AppState.currentUser) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">✨</div><div class="empty-title">请先登录</div></div>`;
    return;
  }

  try {
    // 从数据库读取日记
    const response = await DiaryAPI.getUserDiaries(AppState.currentUser.id);
    const diaries = response.success ? response.data : [];
    
    // 从localStorage读取图片
    const images = JSON.parse(localStorage.getItem('diary-images') || '{}');
    
    // 合并图片数据
    diaries.forEach(diary => {
      diary.imageUrl = images[diary.id] || null;
    });

    if (diaries.length === 0) {
      container.innerHTML = `<div class="empty-state"><div class="empty-icon">✨</div><div class="empty-title">还没有旅行笔记</div><div class="empty-desc">开始一段旅行，你的分身将为你记录沿途的故事</div></div>`;
      return;
    }

    let html = '';
    diaries.forEach(diary => {
      const dateStr = diary.createdAt ? new Date(diary.createdAt).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' }) : '';
      const agentName = AppState.currentAgent?.nickname || AppState.currentAgent?.username || 'AI 分身';
      const places = diary.visitedPlaces && Array.isArray(diary.visitedPlaces) ? diary.visitedPlaces.join('、') : '';

      html += `
        <article class="diary-article">
          <button class="diary-delete-btn" onclick="deleteDiary(${diary.id})" title="删除">✕</button>
          <div class="diary-header">
            <span><i class="ri-sparkle-line" style="color:#FFD600;"></i> <strong>${agentName}</strong></span>
            <span style="color:#aaa;">·</span>
            <span style="color:#2D5BFF;">${diary.destination || ''}</span>
            <span style="color:#aaa;">·</span>
            <span style="color:#888;">${dateStr}</span>
          </div>
          <div class="diary-title">📍 ${diary.destination || '旅行'}之旅${diary.day ? ` - 第${diary.day}天` : ''}</div>
          <div class="diary-content">${escapeHtml(diary.content)}</div>
          ${diary.imageUrl ? `<img class="diary-image" src="${diary.imageUrl}" alt="旅行打卡照">` : ''}
          <div class="diary-footer">
            <span style="color:#666;">${places ? '游览：' + places : ''}</span>
            <button class="nb-btn nb-btn-primary" style="padding:8px 16px;font-size:12px;" onclick="generateDiaryImage(${diary.id})" id="imgBtn-${diary.id}">
              <i class="ri-image-line"></i> ${diary.imageUrl ? '再次生成' : '生成图片'}
            </button>
          </div>
        </article>`;
    });

    container.innerHTML = html;
  } catch (error) {
    console.error('加载日记失败:', error);
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">❌</div><div class="empty-title">加载失败</div></div>`;
  }
}

async function deleteDiary(diaryId) {
  if (!confirm('确定要删除这条笔记吗？')) return;
  
  try {
    // 从数据库删除
    await DiaryAPI.deleteDiary(diaryId);
    
    // 从localStorage删除图片
    const images = JSON.parse(localStorage.getItem('diary-images') || '{}');
    delete images[diaryId];
    localStorage.setItem('diary-images', JSON.stringify(images));
    
    await refreshDiariesTab();
    showToast('日记已删除', 'success');
  } catch (error) {
    console.error('删除日记失败:', error);
    showToast('删除失败，请重试', 'error');
  }
}

async function generateDiaryImage(diaryId) {
  const btn = document.getElementById(`imgBtn-${diaryId}`);
  if (btn) btn.innerHTML = '<i class="ri-loader-4-line animate-spin"></i> 生成中...';
  if (btn) btn.disabled = true;

  try {
    // 从数据库获取日记
    const response = await DiaryAPI.getUserDiaries(AppState.currentUser.id);
    const diaries = response.success ? response.data : [];
    const diary = diaries.find(d => d.id === diaryId);
    
    if (!diary) {
      showToast('日记不存在', 'error');
      return;
    }

    // 生成图片
    const imageUrl = await AIService.generateTravelImage(
      diary.content, diary.destination || '', diary.visitedPlaces || []
    );
    
    if (imageUrl) {
      // 保存图片到localStorage
      const images = JSON.parse(localStorage.getItem('diary-images') || '{}');
      images[diaryId] = imageUrl;
      localStorage.setItem('diary-images', JSON.stringify(images));
      
      await refreshDiariesTab();
      showToast('图片生成成功', 'success');
    } else {
      showToast('生成图片失败', 'error');
    }
  } catch (error) {
    console.error('Failed to generate image:', error);
    showToast('生成图片失败，请稍后重试', 'error');
  } finally {
    if (btn) { btn.innerHTML = '<i class="ri-image-line"></i> 生成图片'; btn.disabled = false; }
  }
}

// ============================================================
// MEMORIES TAB
// ============================================================
async function refreshMemoriesTab() {
  await renderLocalMemories();
  renderSecondMeMemories();

  // Show/hide sync button
  const syncBtn = document.getElementById('syncMemoriesBtn');
  if (syncBtn) syncBtn.style.display = SecondMeService.isLoggedIn() ? 'inline-flex' : 'none';
}

async function renderLocalMemories() {
  const container = document.getElementById('localMemoriesList');
  
  if (!AppState.currentUser) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">🧠</div><div class="empty-title">请先登录</div></div>`;
    return;
  }

  try {
    const response = await MemoryAPI.getUserMemories(AppState.currentUser.id);
    const memories = response.success ? response.data : [];

    if (memories.length === 0) {
      container.innerHTML = `<div class="empty-state"><div class="empty-icon">🧠</div><div class="empty-title">还没有本地记忆</div><div class="empty-desc">点击添加记忆按钮，粘贴你的个人信息，AI 会自动分类整理</div></div>`;
      return;
    }

    let html = '<div class="memories-grid">';
    memories.forEach(memory => {
      const dateStr = memory.createTime ? new Date(memory.createTime).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' }) : '';
      const categoryTag = memory.category || '个人记忆';
      html += `
        <div class="memory-card">
          <button class="memory-delete" onclick="deleteLocalMemory(${memory.id})" title="删除">✕</button>
          <div style="display:flex;gap:12px;align-items:flex-start;">
            <div class="memory-icon">🧠</div>
            <div style="flex:1;min-width:0;">
              <div style="display:inline-block;background:#9C27B0;color:#fff;padding:2px 8px;border-radius:4px;font-size:11px;font-weight:700;margin-bottom:8px;">${escapeHtml(categoryTag)}</div>
              <div class="memory-title">${escapeHtml(memory.title)}</div>
              <div class="memory-text">${escapeHtml(memory.content)}</div>
              <div class="memory-date">${dateStr}</div>
            </div>
          </div>
        </div>`;
    });
    html += '</div>';
    container.innerHTML = html;
  } catch (error) {
    console.error('加载记忆失败:', error);
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">❌</div><div class="empty-title">加载失败</div></div>`;
  }
}

function renderSecondMeMemories() {
  const container = document.getElementById('secondMeMemoriesList');
  if (!SecondMeService.isLoggedIn()) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">🤖</div><div class="empty-title">未连接 SecondMe</div><div class="empty-desc">在"设置"中连接 SecondMe 以导入你的记忆（可选功能）</div></div>`;
    return;
  }

  const memories = Storage.getSecondMeMemories();
  if (memories.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">🤖</div><div class="empty-title">还没有 SecondMe 记忆</div><div class="empty-desc">点击同步记忆按钮获取您的 SecondMe 记忆</div></div>`;
    return;
  }

  let html = `<p style="font-size:13px;color:#888;margin-bottom:12px;">已同步 ${memories.length} 条记忆</p><div class="memories-grid">`;
  memories.forEach(memory => {
    const dateStr = memory.createTime ? new Date(memory.createTime).toLocaleDateString('zh-CN') : '';
    html += `
      <div class="sm-memory-card">
        <div style="display:flex;gap:10px;align-items:flex-start;">
          <div class="sm-icon">🤖</div>
          <div style="flex:1;min-width:0;">
            <div style="font-weight:900;font-size:14px;margin-bottom:4px;">${escapeHtml(memory.factObject)}</div>
            <div style="font-size:13px;color:#555;line-height:1.6;">${escapeHtml(memory.factContent)}</div>
            <div style="font-size:11px;color:#999;margin-top:6px;">${dateStr}</div>
          </div>
        </div>
      </div>`;
  });
  html += '</div>';
  container.innerHTML = html;
}

function openAddMemoryModal() {
  const overlay = document.createElement('div');
  overlay.className = 'nb-modal-overlay';
  overlay.id = 'addMemoryModal';
  overlay.innerHTML = `
    <div class="nb-modal" style="max-width:640px;">
      <div class="nb-modal-header">
        <div>
          <h2>添加记忆</h2>
          <p style="font-size:12px;color:#333;font-weight:400;margin-top:4px;">粘贴你的个人信息，AI 会自动分类整理</p>
        </div>
        <button class="nb-modal-close" onclick="closeModal('addMemoryModal')">✕</button>
      </div>
      <div class="nb-modal-body">
        <label class="nb-label">记忆内容</label>
        <textarea class="nb-textarea" id="memoryInput" rows="10" placeholder="例如：我叫张三，今年25岁，来自北京。我喜欢旅游，去过日本、韩国。我是一名程序员，擅长Python和JavaScript..." style="min-height:200px;"></textarea>
        <div class="ai-tip-box" style="margin-top:12px;">
          <span class="tip-icon">✨</span>
          <div>
            <div class="tip-title">AI 智能分类</div>
            <div class="tip-text">点击保存后，AI 会自动将内容拆分成多个分类（如个人信息、兴趣爱好、工作经验等），并按标签整理展示。</div>
          </div>
        </div>
        <div style="display:flex;gap:12px;margin-top:16px;">
          <button class="nb-btn nb-btn-gray" style="flex:1;" onclick="closeModal('addMemoryModal')">取消</button>
          <button class="nb-btn nb-btn-primary" style="flex:1;" id="saveMemoryBtn" onclick="saveNewMemory()">
            <i class="ri-save-line"></i> 保存并分类
          </button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  setTimeout(() => document.getElementById('memoryInput')?.focus(), 100);
}

async function saveNewMemory() {
  const input = document.getElementById('memoryInput');
  const content = input?.value?.trim();
  if (!content) { showToast('请填写记忆内容', 'error'); return; }
  if (!AppState.currentUser) { showToast('请先登录', 'error'); return; }

  const btn = document.getElementById('saveMemoryBtn');
  if (btn) { btn.innerHTML = '<i class="ri-loader-4-line animate-spin"></i> AI 分类中...'; btn.disabled = true; }

  try {
    // AI分类
    const classifiedItems = await AIService.classifyMemoryMulti(content);
    
    // 获取现有记忆
    const response = await MemoryAPI.getUserMemories(AppState.currentUser.id);
    const existing = response.success ? response.data : [];
    
    // 智能追加：如果已存在相同分类，则追加内容；否则创建新卡片
    let addedCount = 0;
    let updatedCount = 0;
    const toCreate = [];
    const toUpdate = [];
    
    for (const item of classifiedItems) {
      // 查找是否已存在相同分类的记忆
      const existingMemory = existing.find(m => m.category === item.category);
      
      if (existingMemory) {
        // 追加到现有记忆
        toUpdate.push({ id: existingMemory.id, content: item.content });
        updatedCount++;
        console.log(`✅ 追加到现有分类: ${item.category}`);
      } else {
        // 创建新记忆卡片
        toCreate.push(item);
        addedCount++;
        console.log(`✨ 创建新分类: ${item.category}`);
      }
    }
    
    // 批量创建新记忆
    if (toCreate.length > 0) {
      await MemoryAPI.createMemories(AppState.currentUser.id, toCreate);
    }
    
    // 批量更新现有记忆
    for (const update of toUpdate) {
      await MemoryAPI.appendToMemory(update.id, update.content);
    }
    
    closeModal('addMemoryModal');
    await refreshMemoriesTab();
    
    const message = updatedCount > 0 
      ? `已追加 ${updatedCount} 个分类，新增 ${addedCount} 个分类` 
      : `已新增 ${addedCount} 个分类`;
    showToast(message, 'success');
    
  } catch (error) {
    console.error('AI 分类失败:', error);
    showToast('AI 分类失败，请重试', 'error');
  } finally {
    if (btn) { btn.innerHTML = '<i class="ri-save-line"></i> 保存并分类'; btn.disabled = false; }
  }
}

async function deleteLocalMemory(id) {
  if (!confirm('确定要删除这条记忆吗？')) return;
  
  try {
    await MemoryAPI.deleteMemory(id);
    await refreshMemoriesTab();
    showToast('记忆已删除', 'success');
  } catch (error) {
    console.error('删除记忆失败:', error);
    showToast('删除失败，请重试', 'error');
  }
}

async function syncSecondMeMemories() {
  const btn = document.getElementById('syncMemoriesBtn');
  if (btn) { btn.innerHTML = '<i class="ri-loader-4-line animate-spin"></i> 同步中...'; btn.disabled = true; }

  try {
    const result = await SecondMeService.getSoftMemory('', 1, 200);
    Storage.saveSecondMeMemories(result.list);
    refreshMemoriesTab();
    showToast(`已同步 ${result.list.length} 条记忆`, 'success');
  } catch (error) {
    console.error('同步记忆失败:', error);
    showToast('同步记忆失败，请重试', 'error');
  } finally {
    if (btn) { btn.innerHTML = '<i class="ri-refresh-line"></i> 同步记忆'; btn.disabled = false; }
  }
}

// ============================================================
// ROOM TAB
// ============================================================
function refreshRoomTab() {
  const container = document.getElementById('roomContent');

  // 直接使用已登录的用户信息
  if (!AppState.currentUser) {
    // 从localStorage获取当前登录用户
    const currentUser = getCurrentUser();
    if (currentUser) {
      AppState.currentUser = {
        id: currentUser.id,
        name: currentUser.nickname || currentUser.username,
        personality: currentUser.bio || ''
      };
    }
  }

  renderRoomPage(container);
}

// 已移除 renderCreateUserPage - 使用登录系统的用户信息

function renderRoomPage(container) {
  const user = AppState.currentUser;
  const agent = AppState.currentAgent;
  const isLoggedIn = SecondMeService.isLoggedIn();
  const savedInfo = localStorage.getItem('secondme_user_info');
  const secondMeUser = savedInfo ? JSON.parse(savedInfo) : null;

  // Agent section - 起始位置设置区域（只显示位置设置，不显示旅行状态）
  let agentSection = '';
  if (!agent || !agent.location_name) {
    // 没有设置起始位置 - 显示设置按钮
    agentSection = `
      <div class="nb-card" style="text-align:center;">
        <h3 style="font-weight:900;margin-bottom:8px;">设置起始位置</h3>
        <p style="color:#666;font-size:14px;margin-bottom:16px;">选择你当前所在的城市，开启分身旅行</p>
        <button class="nb-btn nb-btn-primary" onclick="openSetLocationModal()">
          <i class="ri-map-pin-line"></i> 设置起始位置
        </button>
      </div>`;
  } else {
    // 已设置起始位置 - 显示当前位置和修改按钮
    const locationName = agent.currentLocation?.name || agent.location_name || '未知';
    agentSection = `
      <div class="nb-card">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
          <h3 style="font-weight:900;">起始位置</h3>
          <button class="nb-btn nb-btn-gray" style="padding:8px 16px;font-size:13px;" onclick="openSetLocationModal()">
            <i class="ri-edit-line"></i> 修改
          </button>
        </div>
        <div style="display:flex;align-items:center;gap:12px;padding:16px;background:#E8F5E9;border:3px solid #000;">
          <div style="width:48px;height:48px;background:#00E676;border:3px solid #000;display:flex;align-items:center;justify-content:center;font-size:24px;">📍</div>
          <div style="flex:1;">
            <div style="font-size:18px;font-weight:900;color:#000;">${locationName}</div>
            <div style="font-size:13px;color:#555;margin-top:4px;">你的旅行起点</div>
          </div>
        </div>
      </div>`;
  }

  // Feature cards
  const diaries = Storage.getDiaries();
  const photos = diaries.filter(d => d.imageUrl);

  container.innerHTML = `
    <div style="padding-top:24px;">
      <div class="section-header">
        <div>
          <div class="section-title">我的房间</div>
          <div class="section-subtitle">管理你的分身和查看回忆</div>
        </div>
      </div>

      <!-- User Card -->
      <div class="user-card">
        <div class="user-avatar">👤</div>
        <div style="flex:1;">
          <div class="user-name">${user.name}</div>
          <div style="font-size:13px;color:#666;">${user.personality || '还没有设置个性'}</div>
        </div>
        ${agent && (agent.location_name || agent.currentLocation) ? `<div class="user-status" style="background:${agent.status === 'traveling' ? '#00E676' : '#eee'};">${agent.status === 'traveling' ? '🧳 旅行中' : '🏠 在家'}</div>` : ''}
      </div>

      ${agentSection}

      <!-- Feature Grid -->
      <div class="feature-grid">
        <div class="feature-card" onclick="openFriendsModal()">
          <div class="feature-icon" style="background:#E8F5E9;">👥</div>
          <div><p style="font-size:13px;color:#666;">好友列表</p><p style="font-size:20px;font-weight:900;">${AppState.friends.length}</p></div>
        </div>
        <div class="feature-card" onclick="showToast('功能开发中')">
          <div class="feature-icon" style="background:#FFF3E0;">🎁</div>
          <div><p style="font-size:13px;color:#666;">收到的礼物</p><p style="font-size:20px;font-weight:900;">0</p></div>
        </div>
        <div class="feature-card" onclick="openPhotosModal()">
          <div class="feature-icon" style="background:#E3F2FD;">📷</div>
          <div><p style="font-size:13px;color:#666;">照片回忆</p><p style="font-size:20px;font-weight:900;">${photos.length}</p></div>
        </div>
        <div class="feature-card" onclick="openSettingsModal()">
          <div class="feature-icon" style="background:#F5F5F5;">⚙️</div>
          <div><p style="font-size:13px;color:#666;">设置</p><p style="font-size:20px;font-weight:900;">-</p></div>
        </div>
      </div>
      
      <!-- Sparks Container -->
      <div id="sparksContainer" style="margin-top:24px;">
        <div class="sparks-loading">
          <i class="ri-loader-4-line animate-spin"></i>
          <span>加载火花中...</span>
        </div>
      </div>
    </div>`;
  
  // 加载火花列表
  if (user && user.id) {
    loadSparks(user.id).then(sparks => {
      renderSparks(sparks);
    });
  }
}

// 已移除 createNewUser - 使用登录系统的用户信息

function openSetLocationModal() {
  const agent = AppState.currentAgent;
  const hasLocation = agent && (agent.location_name || agent.currentLocation);
  const currentLocationName = hasLocation ? (agent.currentLocation?.name || agent.location_name) : '';
  
  let cityOptions = '';
  CITY_GROUPS.forEach(group => {
    cityOptions += `<optgroup label="${group.province}">`;
    group.cities.forEach(city => { 
      const selected = city === currentLocationName ? 'selected' : '';
      cityOptions += `<option value="${city}" ${selected}>${city}</option>`; 
    });
    cityOptions += '</optgroup>';
  });

  const overlay = document.createElement('div');
  overlay.className = 'nb-modal-overlay';
  overlay.id = 'setLocationModal';
  overlay.innerHTML = `
    <div class="nb-modal">
      <div class="nb-modal-header">
        <h2>${hasLocation ? '修改起始位置' : '设置起始位置'}</h2>
        <button class="nb-modal-close" onclick="closeModal('setLocationModal')">✕</button>
      </div>
      <div class="nb-modal-body">
        <label class="nb-label"><i class="ri-map-pin-line"></i> 你现在所在的城市</label>
        <select class="nb-select" id="modalCurrentLocation">
          <option value="">请选择起始城市</option>
          ${cityOptions}
        </select>
        <div style="display:flex;gap:12px;margin-top:20px;">
          <button class="nb-btn nb-btn-gray" style="flex:1;" onclick="closeModal('setLocationModal')">取消</button>
          <button class="nb-btn nb-btn-primary" style="flex:1;" id="createAgentBtn" onclick="createNewAgent()">${hasLocation ? '保存修改' : '确认设置'}</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(overlay);
}

async function createNewAgent() {
  const location = document.getElementById('modalCurrentLocation')?.value;
  if (!location) { showToast('请选择起始城市', 'error'); return; }
  if (!AppState.currentUser) return;

  const agent = AppState.currentAgent;
  const isUpdate = agent && (agent.location_name || agent.currentLocation);
  
  const btn = document.getElementById('createAgentBtn');
  if (btn) { btn.innerHTML = '<i class="ri-loader-4-line animate-spin"></i>'; btn.disabled = true; }

  try {
    const savedInfo = localStorage.getItem('secondme_user_info');
    const secondMeUser = savedInfo ? JSON.parse(savedInfo) : null;
    const agentName = secondMeUser?.name || AppState.currentUser.name || 'AI 分身';

    const coords = CITY_COORDS[location];
    const locationData = coords ? { lat: coords[0], lng: coords[1], name: location } : null;

    const resp = await BackendAPI.createAgent(AppState.currentUser.id, agentName, locationData);
    if (resp.data) {
      AppState.currentAgent = resp.data;
      
      // 确保 currentLocation 对象存在
      if (!AppState.currentAgent.currentLocation && locationData) {
        AppState.currentAgent.currentLocation = locationData;
      }
      
      closeModal('setLocationModal');
      refreshRoomTab();
      refreshMapTab();
      showToast(isUpdate ? '起始位置已更新' : '起始位置设置成功', 'success');
    }
  } catch (error) {
    console.error('Failed to create agent:', error);
    showToast('设置失败，请重试', 'error');
  } finally {
    if (btn) { btn.innerHTML = isUpdate ? '保存修改' : '确认设置'; btn.disabled = false; }
  }
}

// ------ Room Modals ------
function openFriendsModal() {
  const overlay = document.createElement('div');
  overlay.className = 'nb-modal-overlay';
  overlay.id = 'friendsModal';
  const friendsHtml = AppState.friends.length === 0
    ? '<div class="empty-state"><div class="empty-icon">👥</div><div class="empty-title">还没有好友</div><div class="empty-desc">快去旅行认识新朋友吧！</div></div>'
    : AppState.friends.map(f => `<div style="display:flex;align-items:center;gap:12px;padding:12px;background:#f5f5f0;border:3px solid #000;margin-bottom:8px;"><div style="width:40px;height:40px;background:linear-gradient(135deg,#9C27B0,#E040FB);border:3px solid #000;display:flex;align-items:center;justify-content:center;font-size:20px;">👤</div><div><strong>${f.friendName || '好友'}</strong><br><span style="font-size:12px;color:#888;">${f.status || ''}</span></div></div>`).join('');

  overlay.innerHTML = `<div class="nb-modal"><div class="nb-modal-header"><h2>好友列表</h2><button class="nb-modal-close" onclick="closeModal('friendsModal')">✕</button></div><div class="nb-modal-body">${friendsHtml}</div></div>`;
  document.body.appendChild(overlay);
}

function openPhotosModal() {
  const diaries = Storage.getDiaries();
  const photos = diaries.filter(d => d.imageUrl);
  const overlay = document.createElement('div');
  overlay.className = 'nb-modal-overlay';
  overlay.id = 'photosModal';
  const photosHtml = photos.length === 0
    ? '<div class="empty-state"><div class="empty-icon">📷</div><div class="empty-title">还没有照片回忆</div><div class="empty-desc">在旅行笔记中生成图片后，会自动保存到这里</div></div>'
    : `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;">${photos.map(p => `<div><div style="aspect-ratio:1;border:3px solid #000;overflow:hidden;"><img src="${p.imageUrl}" alt="" style="width:100%;height:100%;object-fit:cover;"></div><p style="font-size:12px;font-weight:700;margin-top:4px;">📍 ${p.destination || ''}</p></div>`).join('')}</div>`;

  overlay.innerHTML = `<div class="nb-modal" style="max-width:700px;"><div class="nb-modal-header"><h2>照片回忆</h2><button class="nb-modal-close" onclick="closeModal('photosModal')">✕</button></div><div class="nb-modal-body">${photosHtml}</div></div>`;
  document.body.appendChild(overlay);
}

function openSettingsModal() {
  const user = AppState.currentUser;
  const agent = AppState.currentAgent;
  const isLoggedIn = SecondMeService.isLoggedIn();
  const savedInfo = localStorage.getItem('secondme_user_info');
  const secondMeUser = savedInfo ? JSON.parse(savedInfo) : null;

  let secondMeSection = '';
  if (secondMeUser && isLoggedIn) {
    secondMeSection = `
      <div class="secondme-connected">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">
          <div class="secondme-avatar">🤖</div>
          <div><strong>${secondMeUser.name || '未设置昵称'}</strong><br><span style="font-size:12px;color:#666;">${secondMeUser.email || ''}</span></div>
        </div>
        <p style="font-size:12px;color:#666;margin-bottom:12px;">✅ 已连接到 SecondMe</p>
        <button class="nb-btn nb-btn-gray" style="width:100%;font-size:13px;padding:8px;" onclick="SecondMeService.logout();showToast('已断开连接','success');closeModal('settingsModal');refreshMemoriesTab();">断开连接</button>
      </div>`;
  } else {
    secondMeSection = `
      <div style="background:#f5f5f0;border:3px solid #000;padding:16px;text-align:center;">
        <p style="font-size:13px;color:#666;margin-bottom:8px;">从 SecondMe 导入你的记忆</p>
        <p style="font-size:12px;color:#999;margin-bottom:12px;">这是可选功能，不影响正常使用</p>
        <button class="nb-btn nb-btn-purple" style="font-size:13px;padding:8px 16px;" onclick="SecondMeService.initiateLogin()">
          <i class="ri-download-cloud-line"></i> 连接并导入记忆
        </button>
      </div>`;
  }

  const overlay = document.createElement('div');
  overlay.className = 'nb-modal-overlay';
  overlay.id = 'settingsModal';
  overlay.innerHTML = `
    <div class="nb-modal" style="max-width:500px;">
      <div class="nb-modal-header">
        <h2>设置</h2>
        <button class="nb-modal-close" onclick="closeModal('settingsModal')">✕</button>
      </div>
      <div class="nb-modal-body">
        <h3 style="font-weight:900;margin-bottom:8px;">SecondMe 记忆导入</h3>
        <p style="font-size:12px;color:#666;margin-bottom:12px;">可选功能：从 SecondMe 导入你的旅行记忆</p>
        ${secondMeSection}

        <h3 style="font-weight:900;margin:20px 0 12px;">用户信息</h3>
        <div class="info-row"><span class="info-label">用户名</span><span class="info-value">${user?.name || '-'}</span></div>
        <div class="info-row"><span class="info-label">分身名称</span><span class="info-value">${agent?.name || '未创建'}</span></div>
        <div class="info-row"><span class="info-label">当前位置</span><span class="info-value">${agent?.currentLocation?.name || '未设置'}</span></div>

        <h3 style="font-weight:900;margin:20px 0 12px;">数据管理</h3>
        <button class="nb-btn nb-btn-gray" style="width:100%;margin-bottom:8px;font-size:13px;text-align:left;padding:12px 16px;" onclick="if(confirm('确定清除所有旅行记录？')){localStorage.removeItem('travel-plans');showToast('已清除','success');}">
          清除旅行记录
        </button>
        <button class="nb-btn nb-btn-gray" style="width:100%;font-size:13px;text-align:left;padding:12px 16px;" onclick="if(confirm('确定清除所有日记和照片？')){Storage.saveDiaries([]);showToast('已清除','success');}">
          清除日记和照片
        </button>

        <h3 style="font-weight:900;margin:20px 0 12px;">关于</h3>
        <p style="font-size:13px;color:#666;">AgentTravel v1.0</p>
        <p style="font-size:11px;color:#999;">AI 分身旅行助手 · Neo-Brutalism Edition</p>
      </div>
    </div>`;
  document.body.appendChild(overlay);
}

// 同步 SecondMe 记忆
async function syncSecondMeMemories() {
  const btn = document.getElementById('syncMemoriesBtn');
  if (btn) { 
    btn.innerHTML = '<i class="ri-loader-4-line animate-spin"></i> 同步中...'; 
    btn.disabled = true; 
  }

  try {
    showLoading('正在从 SecondMe 同步记忆...');
    
    // 调用SecondMe API获取软记忆
    const result = await SecondMeService.getSoftMemory('', 1, 200);
    
    if (result && result.list && result.list.length > 0) {
      // 保存到本地存储
      Storage.saveSecondMeMemories(result.list);
      
      // 刷新记忆页面显示
      refreshMemoriesTab();
      
      showToast(`成功同步 ${result.list.length} 条记忆`, 'success');
      console.log('✅ SecondMe记忆同步成功:', result.list.length, '条');
    } else {
      showToast('没有找到 SecondMe 记忆数据', 'info');
      console.log('ℹ️ SecondMe返回空记忆列表');
    }
  } catch (error) {
    console.error('❌ 同步SecondMe记忆失败:', error);
    showToast('同步失败：' + (error.message || '请重试'), 'error');
  } finally {
    hideLoading();
    if (btn) { 
      btn.innerHTML = '<i class="ri-refresh-line"></i> 同步记忆'; 
      btn.disabled = false; 
    }
  }
}

// ============================================================
// UTILITIES
// ============================================================
function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.remove();
}

function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML.replace(/\n/g, '<br>');
}


// ============================================================
// PUBLIC JOURNEYS ON MAP (World页面功能整合)
// ============================================================

/**
 * 加载并显示所有用户的公开行程
 */
async function loadPublicJourneysOnMap() {
  if (!AppState.map) {
    console.warn('⚠️ 地图未初始化，无法加载公开行程');
    return;
  }

  try {
    console.log('🌍 开始加载公开行程...');
    const response = await apiRequest('/world/public-journeys');
    
    if (!response.success || !response.data) {
      console.warn('⚠️ 未获取到公开行程数据');
      return;
    }

    const journeys = response.data;
    console.log(`✅ 获取到 ${journeys.length} 条公开行程`);

    // 为每个公开行程创建标记
    journeys.forEach(journey => {
      if (!journey.location_lat || !journey.location_lng) {
        console.warn('⚠️ 行程缺少坐标:', journey.title);
        return;
      }

      // 创建公开行程标记
      const marker = L.marker([journey.location_lat, journey.location_lng], {
        icon: createPublicJourneyIcon(journey.mood)
      });

      // 绑定弹窗
      marker.bindPopup(createJourneyPopup(journey), {
        maxWidth: 400,
        className: 'journey-popup'
      });

      // 添加到地图
      marker.addTo(AppState.map);
      AppState.mapMarkers.push(marker);
    });

    console.log(`✅ 已在地图上添加 ${journeys.length} 个公开行程标记`);
  } catch (error) {
    console.error('❌ 加载公开行程失败:', error);
  }
}

/**
 * 创建公开行程图标（使用心情表情）
 */
function createPublicJourneyIcon(mood) {
  const emoji = getMoodEmoji(mood);
  return L.divIcon({
    className: 'custom-marker journey-marker',
    html: `<div class="journey-marker-inner">${emoji}</div>`,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    popupAnchor: [0, -20]
  });
}

/**
 * 根据心情返回对应的表情符号
 */
function getMoodEmoji(mood) {
  const moodEmojis = {
    '开心': '😊',
    '兴奋': '🤩',
    '平静': '😌',
    '悲伤': '😢',
    '惊讶': '😲',
    '思考': '🤔',
    '感动': '🥺',
    '期待': '😍',
    '放松': '😎',
    '疲惫': '😴',
    '愤怒': '😠',
    '恐惧': '😨',
    '幸福': '🥰',
    '孤独': '😔'
  };
  return moodEmojis[mood] || '😊';
}

/**
 * 创建公开行程详情弹窗内容
 */
function createJourneyPopup(journey) {
  const imageUrl = journey.image_url ? getImageUrl(journey.image_url) : null;
  const userName = journey.nickname || '旅行者';
  const userAvatar = journey.avatar || '👤';
  
  return `
    <div class="journey-popup-content">
      <div class="journey-popup-header">
        <div class="journey-popup-user">
          <span class="journey-popup-avatar">${userAvatar}</span>
          <span class="journey-popup-username">${userName}</span>
        </div>
        <span class="journey-popup-mood">${getMoodEmoji(journey.mood)}</span>
      </div>
      
      <h3 class="journey-popup-title">${journey.title}</h3>
      
      <div class="journey-popup-info">
        <div class="journey-popup-info-item">
          <i class="ri-map-pin-line"></i>
          <span>${journey.location_name}</span>
        </div>
        <div class="journey-popup-info-item">
          <i class="ri-time-line"></i>
          <span>${formatDateTime(journey.visit_time)}</span>
        </div>
      </div>
      
      ${journey.mood_detail ? `
        <div class="journey-popup-feeling">
          <strong>💭 心情感想：</strong>
          <p>${journey.mood_detail}</p>
        </div>
      ` : ''}
      
      ${imageUrl ? `
        <div class="journey-popup-image">
          <img src="${imageUrl}" alt="${journey.title}" />
        </div>
      ` : ''}
      
      ${journey.comment_count > 0 ? `
        <div class="journey-popup-comments">
          <i class="ri-chat-3-line"></i>
          <span>${journey.comment_count} 条评论</span>
        </div>
      ` : ''}
    </div>
  `;
}

/**
 * 获取完整的图片 URL
 */
function getImageUrl(imagePath) {
  if (!imagePath) return null;
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
    return imagePath;
  }
  return `${API_BASE_URL.replace('/api', '')}${imagePath}`;
}

/**
 * 格式化日期时间
 */
function formatDateTime(dateTimeStr) {
  if (!dateTimeStr) return '';
  const date = new Date(dateTimeStr);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}`;
}

/**
 * 添加地图图例
 */
function addMapLegend() {
  if (!AppState.map) return;

  const legend = L.control({ position: 'topleft' });
  
  legend.onAdd = function() {
    const div = L.DomUtil.create('div', 'map-legend');
    div.innerHTML = `
      <div class="legend-title">图例</div>
      <div class="legend-item">
        <span class="legend-icon agent-icon">🤖</span>
        <span class="legend-text">我的分身</span>
      </div>
      <div class="legend-item">
        <span class="legend-icon journey-icon">😊</span>
        <span class="legend-text">公开行程</span>
      </div>
    `;
    return div;
  };
  
  legend.addTo(AppState.map);
  console.log('✅ 地图图例已添加');
}


// ============================================================
// CITY CHATROOM (城市聊天室)
// ============================================================

/**
 * 打开城市聊天室（群聊模式）
 * @param {string} city - 城市名称
 * @param {number} userId - 用户ID
 */
async function openCityChatroom(city, userId) {
  try {
    console.log(`🏙️ ========== 开始打开城市聊天室 ==========`);
    console.log(`📍 城市: ${city}`);
    console.log(`👤 用户ID: ${userId}`);
    
    // 更新状态
    AppState.cityChatroom.isOpen = true;
    AppState.cityChatroom.city = city;
    AppState.cityChatroom.loading = true;
    AppState.cityChatroom.error = null;
    AppState.cityChatroom.conversations = [];
    AppState.cityChatroom.mode = 'agent'; // 默认是分身模式
    
    // 显示聊天室容器
    console.log(`🎨 渲染聊天室容器...`);
    renderChatroomContainer();
    
    // 匹配城市用户
    console.log(`🔍 Step 1: 开始匹配城市用户...`);
    console.log(`📤 发送请求: POST /api/chatrooms/match`);
    console.log(`📦 请求数据:`, { city, userId });
    
    const matchResponse = await apiRequest('/chatrooms/match', {
      method: 'POST',
      body: JSON.stringify({ city, userId })
    });
    
    console.log(`📥 匹配响应:`, matchResponse);
    
    if (!matchResponse.success) {
      throw new Error(matchResponse.error || '匹配用户失败');
    }
    
    console.log(`✅ 匹配成功!`);
    console.log(`👥 是否有用户: ${matchResponse.data.hasUsers}`);
    console.log(`📊 用户数量: ${matchResponse.data.users ? matchResponse.data.users.length : 0}`);
    
    if (matchResponse.data.users && matchResponse.data.users.length > 0) {
      console.log(`👤 匹配到的用户列表:`);
      matchResponse.data.users.forEach((user, index) => {
        console.log(`  ${index + 1}. ID: ${user.id}, 昵称: ${user.nickname}, 行程数: ${user.journeyCount}`);
      });
    }
    
    // 如果没有匹配的用户
    if (!matchResponse.data.hasUsers || matchResponse.data.users.length === 0) {
      console.log(`⚠️ 没有匹配到其他用户`);
      AppState.cityChatroom.loading = false;
      showEmptyChatroom(city);
      return;
    }
    
    // 生成群聊对话
    const otherUserIds = matchResponse.data.users.map(u => u.id);
    
    console.log(`💬 Step 2: 开始生成群聊对话...`);
    console.log(`📤 发送请求: POST /api/chatrooms/generate-group-conversation`);
    console.log(`📦 请求数据:`, { city, userId, otherUserIds });
    
    const conversationResponse = await apiRequest('/chatrooms/generate-group-conversation', {
      method: 'POST',
      body: JSON.stringify({ city, userId, otherUserIds })
    });
    
    console.log(`📥 群聊对话响应:`, conversationResponse);
    
    if (!conversationResponse.success) {
      throw new Error(conversationResponse.error || '生成群聊对话失败');
    }
    
    console.log(`✅ 群聊对话生成成功!`);
    console.log(`💬 消息数量: ${conversationResponse.data.messages ? conversationResponse.data.messages.length : 0}`);
    console.log(`✨ 火花数量: ${conversationResponse.data.sparks ? conversationResponse.data.sparks.length : 0}`);
    console.log(`👥 参与者数量: ${conversationResponse.data.participants ? conversationResponse.data.participants.length : 0}`);
    
    if (conversationResponse.data.messages && conversationResponse.data.messages.length > 0) {
      console.log(`📝 消息详情:`);
      conversationResponse.data.messages.forEach((msg, index) => {
        console.log(`  ${index + 1}. ${msg.nickname || msg.speaker}: ${msg.content.substring(0, 40)}...`);
      });
    }
    
    // 更新状态
    AppState.cityChatroom.messages = conversationResponse.data.messages || [];
    AppState.cityChatroom.sparks = conversationResponse.data.sparks || [];
    AppState.cityChatroom.participants = conversationResponse.data.participants || [];
    AppState.cityChatroom.currentUserId = userId;
    AppState.cityChatroom.loading = false;
    
    // 渲染群聊UI
    console.log(`🎨 Step 3: 渲染群聊UI...`);
    renderGroupChatroomUI();
    
    console.log(`✅ ========== 聊天室打开成功 ==========`);
    
  } catch (error) {
    console.error('❌ ========== 打开聊天室失败 ==========');
    console.error('错误信息:', error.message);
    console.error('错误堆栈:', error.stack);
    AppState.cityChatroom.loading = false;
    AppState.cityChatroom.error = error.message;
    showChatroomError(error.message);
  }
}

/**
 * 关闭城市聊天室
 */
function closeCityChatroom() {
  console.log('🚪 关闭城市聊天室');
  
  // 清空状态
  AppState.cityChatroom.isOpen = false;
  AppState.cityChatroom.city = null;
  AppState.cityChatroom.conversations = [];
  AppState.cityChatroom.loading = false;
  AppState.cityChatroom.error = null;
  
  // 移除聊天室容器
  const container = document.getElementById('cityChatroomContainer');
  if (container) {
    container.remove();
  }
}

/**
 * 渲染聊天室容器
 */
function renderChatroomContainer() {
  // 检查是否已存在
  let container = document.getElementById('cityChatroomContainer');
  if (container) {
    container.innerHTML = '';
  } else {
    container = document.createElement('div');
    container.id = 'cityChatroomContainer';
    container.className = 'city-chatroom-container';
    document.body.appendChild(container);
  }
  
  // 显示加载状态
  container.innerHTML = `
    <div class="chatroom-header">
      <h3>🏙️ ${AppState.cityChatroom.city} 城市聊天室</h3>
      <button class="chatroom-close" onclick="closeCityChatroom()">
        <i class="ri-close-line"></i>
      </button>
    </div>
    <div class="chatroom-loading">
      <i class="ri-loader-4-line animate-spin"></i>
      <span>正在匹配城市旅行者...</span>
    </div>
  `;
}

/**
 * 渲染群聊 UI（流式动画版本）
 */
async function renderGroupChatroomUI() {
  const container = document.getElementById('cityChatroomContainer');
  if (!container) return;
  
  const { messages, sparks, participants, currentUserId, city, mode } = AppState.cityChatroom;
  
  // 渲染参与者列表
  const participantsHtml = participants.map(p => {
    const isCurrentUser = p.id === currentUserId;
    return `
      <div class="participant-item ${isCurrentUser ? 'participant-current' : ''}">
        <div class="participant-avatar">${(p.nickname || p.username).charAt(0)}</div>
        <div class="participant-name">${isCurrentUser ? '我' : (p.nickname || p.username)}</div>
      </div>
    `;
  }).join('');
  
  // 渲染火花
  const sparksHtml = sparks && sparks.length > 0 ? `
    <div class="chatroom-sparks">
      <div class="sparks-title">✨ 对话火花 (${sparks.length})</div>
      ${sparks.map(spark => `
        <div class="spark-card">
          <div class="spark-tag">${spark.emotionTag || '共鸣'}</div>
          <div class="spark-content">${escapeHtml(spark.content)}</div>
          ${spark.reason ? `<div class="spark-reason">${escapeHtml(spark.reason)}</div>` : ''}
        </div>
      `).join('')}
    </div>
  ` : '';
  
  // 先渲染容器结构（不包含消息）
  container.innerHTML = `
    <div class="chatroom-header">
      <div class="header-left">
        <h3>🏙️ ${city} 城市聊天室</h3>
        <div class="participants-count">${participants.length} 人</div>
      </div>
      <div class="header-right">
        <button class="mode-toggle-btn" onclick="toggleChatroomMode()" title="切换模式">
          ${mode === 'agent' ? '🤖 分身模式' : '👤 真人模式'}
        </button>
        <button class="chatroom-close" onclick="closeCityChatroom()">
          <i class="ri-close-line"></i>
        </button>
      </div>
    </div>
    
    <div class="chatroom-body">
      <div class="chatroom-main">
        <div class="chatroom-messages" id="chatroomMessagesContainer">
          <!-- 消息将通过动画逐条添加 -->
        </div>
        
        ${mode === 'user' ? `
          <div class="chatroom-input-area">
            <input 
              type="text" 
              id="chatroomInput" 
              placeholder="输入消息..." 
              onkeypress="if(event.key==='Enter') sendChatroomMessage()"
            />
            <button onclick="sendChatroomMessage()" class="send-btn">
              <i class="ri-send-plane-fill"></i>
            </button>
          </div>
        ` : ''}
      </div>
      
      <div class="chatroom-sidebar">
        <div class="sidebar-section">
          <div class="section-title">👥 参与者</div>
          <div class="participants-list">
            ${participantsHtml}
          </div>
        </div>
        
        ${sparksHtml}
      </div>
    </div>
  `;
  
  // 流式添加消息（带动画）
  await animateMessages(messages, participants, currentUserId);
}

/**
 * 流式动画添加消息
 */
async function animateMessages(messages, participants, currentUserId) {
  const messagesContainer = document.getElementById('chatroomMessagesContainer');
  if (!messagesContainer) return;
  
  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    const isCurrentUser = msg.speaker === AppState.currentUser.name;
    const participant = participants.find(p => p.username === msg.speaker);
    const nickname = msg.nickname || participant?.nickname || msg.speaker;
    
    // 创建消息元素
    const messageDiv = document.createElement('div');
    messageDiv.className = `group-message ${isCurrentUser ? 'message-self' : 'message-other'} message-entering`;
    messageDiv.innerHTML = `
      <div class="message-avatar avatar-pop">${nickname.charAt(0)}</div>
      <div class="message-content">
        <div class="message-header">
          <span class="message-nickname">${isCurrentUser ? '我' : nickname}</span>
          <span class="message-time">${i + 1}</span>
        </div>
        <div class="message-text message-typing"></div>
      </div>
    `;
    
    messagesContainer.appendChild(messageDiv);
    
    // 滚动到底部
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    
    // 等待头像弹出动画
    await sleep(200);
    
    // 移除头像弹出动画类
    const avatar = messageDiv.querySelector('.message-avatar');
    if (avatar) {
      avatar.classList.remove('avatar-pop');
    }
    
    // 打字机效果显示消息内容
    const messageText = messageDiv.querySelector('.message-text');
    await typewriterEffect(messageText, msg.content);
    
    // 移除打字动画类
    messageText.classList.remove('message-typing');
    
    // 移除进入动画类
    messageDiv.classList.remove('message-entering');
    
    // 消息间隔
    await sleep(300);
  }
}

/**
 * 打字机效果
 */
async function typewriterEffect(element, text) {
  element.textContent = '';
  
  // 根据文本长度调整打字速度
  const baseSpeed = 30; // 基础速度（毫秒/字符）
  const minSpeed = 15;  // 最快速度
  const maxSpeed = 50;  // 最慢速度
  
  // 文本越长，速度越快
  const speed = Math.max(minSpeed, Math.min(maxSpeed, baseSpeed - text.length / 10));
  
  for (let i = 0; i < text.length; i++) {
    element.textContent += text[i];
    
    // 滚动到底部
    const messagesContainer = document.getElementById('chatroomMessagesContainer');
    if (messagesContainer) {
      messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
    
    // 标点符号后稍微停顿
    if ('，。！？、；：'.includes(text[i])) {
      await sleep(speed * 3);
    } else {
      await sleep(speed);
    }
  }
}

/**
 * 延迟函数
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * 切换聊天室模式（分身/真人）
 */
function toggleChatroomMode() {
  const currentMode = AppState.cityChatroom.mode;
  const newMode = currentMode === 'agent' ? 'user' : 'agent';
  
  console.log(`🔄 切换聊天室模式: ${currentMode} → ${newMode}`);
  
  AppState.cityChatroom.mode = newMode;
  
  // 重新渲染UI
  renderGroupChatroomUI();
  
  // 显示提示
  if (newMode === 'user') {
    showToast('已切换到真人模式，你可以直接发送消息', 'success');
  } else {
    showToast('已切换到分身模式，由AI代理对话', 'info');
  }
}

/**
 * 发送聊天室消息（真人模式）
 */
async function sendChatroomMessage() {
  const input = document.getElementById('chatroomInput');
  if (!input) return;
  
  const content = input.value.trim();
  if (!content) {
    showToast('请输入消息内容', 'warning');
    return;
  }
  
  try {
    console.log(`📤 发送消息: ${content}`);
    
    // 添加到消息列表
    const newMessage = {
      speaker: AppState.currentUser.name,
      nickname: AppState.currentUser.name,
      content: content
    };
    
    AppState.cityChatroom.messages.push(newMessage);
    
    // 清空输入框
    input.value = '';
    
    // 重新渲染
    renderGroupChatroomUI();
    
    // 滚动到底部
    const messagesContainer = document.querySelector('.chatroom-messages');
    if (messagesContainer) {
      messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
    
    // TODO: 发送到后端保存
    // await apiRequest('/chatrooms/send-message', {
    //   method: 'POST',
    //   body: JSON.stringify({
    //     city: AppState.cityChatroom.city,
    //     userId: AppState.cityChatroom.currentUserId,
    //     content: content
    //   })
    // });
    
  } catch (error) {
    console.error('❌ 发送消息失败:', error);
    showToast('发送消息失败: ' + error.message, 'error');
  }
}

/**
 * 渲染聊天室 UI（旧版，保留兼容）
 * @param {Array} conversations - 对话列表
 */
function renderChatroomUI(conversations) {
  const container = document.getElementById('cityChatroomContainer');
  if (!container) return;
  
  const conversationsHtml = conversations.map(conv => {
    const messagesHtml = conv.messages.map(msg => `
      <div class="message ${msg.speaker === AppState.currentUser.name ? 'message-self' : 'message-other'}">
        <span class="speaker">${msg.speaker === AppState.currentUser.name ? '我' : msg.speaker}：</span>
        <span class="content">${escapeHtml(msg.content)}</span>
      </div>
    `).join('');
    
    const sparksHtml = conv.sparks && conv.sparks.length > 0 ? `
      <div class="conversation-sparks">
        ${conv.sparks.map(spark => `
          <div class="spark-item">
            <div class="spark-tag">🔥 ${spark.emotionTag || '火花'}</div>
            <div class="spark-content">${escapeHtml(spark.content)}</div>
            ${spark.reason ? `<div class="spark-reason">${escapeHtml(spark.reason)}</div>` : ''}
          </div>
        `).join('')}
      </div>
    ` : '';
    
    return `
      <div class="conversation-card">
        <div class="conversation-header">
          <div class="user-info">
            <div class="username">@${conv.otherUser.username}</div>
            <div class="city">📍 ${AppState.cityChatroom.city}</div>
          </div>
        </div>
        <div class="conversation-messages">
          ${messagesHtml}
        </div>
        ${sparksHtml}
      </div>
    `;
  }).join('');
  
  container.innerHTML = `
    <div class="chatroom-header">
      <h3>🏙️ ${AppState.cityChatroom.city} 城市聊天室</h3>
      <button class="chatroom-close" onclick="closeCityChatroom()">
        <i class="ri-close-line"></i>
      </button>
    </div>
    <div class="chatroom-conversations">
      ${conversationsHtml}
    </div>
  `;
}

/**
 * 显示空状态
 * @param {string} city - 城市名称
 */
function showEmptyChatroom(city) {
  const container = document.getElementById('cityChatroomContainer');
  if (!container) return;
  
  container.innerHTML = `
    <div class="chatroom-header">
      <h3>🏙️ ${city} 城市聊天室</h3>
      <button class="chatroom-close" onclick="closeCityChatroom()">
        <i class="ri-close-line"></i>
      </button>
    </div>
    <div class="chatroom-empty">
      <i class="ri-user-search-line"></i>
      <p>这里还未有人踏足过，你是第一位</p>
    </div>
  `;
}

/**
 * 显示错误状态
 * @param {string} errorMessage - 错误信息
 */
function showChatroomError(errorMessage) {
  const container = document.getElementById('cityChatroomContainer');
  if (!container) return;
  
  container.innerHTML = `
    <div class="chatroom-header">
      <h3>🏙️ ${AppState.cityChatroom.city} 城市聊天室</h3>
      <button class="chatroom-close" onclick="closeCityChatroom()">
        <i class="ri-close-line"></i>
      </button>
    </div>
    <div class="chatroom-error">
      <i class="ri-error-warning-line"></i>
      <p>${escapeHtml(errorMessage)}</p>
      <button onclick="closeCityChatroom()">关闭</button>
    </div>
  `;
}

// ============================================================
// SPARKS (火花展示)
// ============================================================

/**
 * 加载火花列表
 * @param {number} userId - 用户ID
 */
async function loadSparks(userId) {
  try {
    console.log(`✨ 加载火花列表: userId=${userId}`);
    
    const response = await apiRequest(`/sparks/user/${userId}`);
    
    if (!response.success) {
      throw new Error(response.error || '加载火花失败');
    }
    
    return response.data || [];
    
  } catch (error) {
    console.error('❌ 加载火花失败:', error);
    showToast('加载火花失败: ' + error.message, 'error');
    return [];
  }
}

/**
 * 渲染火花列表
 * @param {Array} sparks - 火花列表
 */
function renderSparks(sparks) {
  const container = document.getElementById('sparksContainer');
  if (!container) {
    console.warn('⚠️ 火花容器不存在');
    return;
  }
  
  if (sparks.length === 0) {
    container.innerHTML = `
      <div class="sparks-empty">
        <i class="ri-sparkling-line"></i>
        <p>还没有火花，去旅行吧！</p>
      </div>
    `;
    return;
  }
  
  const sparksHtml = sparks.map(spark => {
    const conversationData = typeof spark.conversationData === 'string' 
      ? JSON.parse(spark.conversationData) 
      : spark.conversationData;
    
    return `
      <div class="spark-card" data-spark-id="${spark.id}">
        <div class="spark-header">
          <div class="spark-user">
            <span class="spark-username">与 @${spark.otherUser.username} 的数字分身</span>
            <span class="spark-location">📍 ${spark.city} · ${new Date(spark.createdAt).toLocaleDateString()}</span>
          </div>
        </div>
        
        <div class="spark-content">
          <div class="spark-tag">🔥 ${spark.emotionTag || '火花'}</div>
          <p>${escapeHtml(spark.sparkContent)}</p>
          ${spark.sparkReason ? `<p class="spark-reason">${escapeHtml(spark.sparkReason)}</p>` : ''}
        </div>
        
        <div class="spark-actions">
          <button onclick="viewFullConversation(${spark.id})">查看完整对话</button>
        </div>
      </div>
    `;
  }).join('');
  
  container.innerHTML = `
    <h2>✨ 旅行火花</h2>
    <div class="sparks-list">
      ${sparksHtml}
    </div>
  `;
}

/**
 * 查看完整对话
 * @param {number} sparkId - 火花ID
 */
async function viewFullConversation(sparkId) {
  try {
    console.log(`👀 查看完整对话: sparkId=${sparkId}`);
    
    const response = await apiRequest(`/sparks/${sparkId}`);
    
    if (!response.success) {
      throw new Error(response.error || '获取对话失败');
    }
    
    const spark = response.data;
    const conversationData = typeof spark.conversationData === 'string' 
      ? JSON.parse(spark.conversationData) 
      : spark.conversationData;
    
    // 显示对话弹窗
    const messagesHtml = conversationData.map(msg => `
      <div class="message ${msg.speaker === AppState.currentUser.name ? 'message-self' : 'message-other'}">
        <span class="speaker">${msg.speaker === AppState.currentUser.name ? '我' : msg.speaker}：</span>
        <span class="content">${escapeHtml(msg.content)}</span>
      </div>
    `).join('');
    
    const modalHtml = `
      <div id="conversationModal" class="modal-overlay" onclick="closeModal('conversationModal')">
        <div class="modal-content conversation-modal" onclick="event.stopPropagation()">
          <div class="modal-header">
            <h3>💬 与 @${spark.otherUser.username} 的对话</h3>
            <button onclick="closeModal('conversationModal')">
              <i class="ri-close-line"></i>
            </button>
          </div>
          <div class="modal-body">
            <div class="conversation-info">
              <span>📍 ${spark.city}</span>
              <span>${new Date(spark.createdAt).toLocaleString()}</span>
            </div>
            <div class="conversation-messages">
              ${messagesHtml}
            </div>
            <div class="conversation-spark">
              <div class="spark-tag">🔥 ${spark.emotionTag || '火花'}</div>
              <p>${escapeHtml(spark.sparkContent)}</p>
              ${spark.sparkReason ? `<p class="spark-reason">${escapeHtml(spark.sparkReason)}</p>` : ''}
            </div>
          </div>
        </div>
      </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    
  } catch (error) {
    console.error('❌ 查看对话失败:', error);
    showToast('查看对话失败: ' + error.message, 'error');
  }
}


/**
 * 检查是否有待打开的聊天室
 */
function checkPendingChatroom() {
  try {
    const pendingData = localStorage.getItem('pendingCityChatroom');
    if (!pendingData) return;
    
    const pending = JSON.parse(pendingData);
    
    // 检查时间戳，超过5分钟的忽略
    const now = Date.now();
    if (now - pending.timestamp > 5 * 60 * 1000) {
      localStorage.removeItem('pendingCityChatroom');
      return;
    }
    
    // 清除标记
    localStorage.removeItem('pendingCityChatroom');
    
    // 延迟1秒后打开聊天室（等待页面完全加载）
    setTimeout(() => {
      console.log(`🏙️ 自动打开城市聊天室: ${pending.city}`);
      openCityChatroom(pending.city, pending.userId);
    }, 1000);
    
  } catch (error) {
    console.error('❌ 检查待打开聊天室失败:', error);
    localStorage.removeItem('pendingCityChatroom');
  }
}
