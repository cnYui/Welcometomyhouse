// 临时调试脚本 - 在浏览器控制台运行
console.log('=== 调试旅行计划显示问题 ===');
console.log('AppState.currentAgent:', AppState.currentAgent);
console.log('AppState.travelPlan:', AppState.travelPlan);
console.log('AppState.travelProgress:', AppState.travelProgress);
console.log('agent.status:', AppState.currentAgent?.status);
console.log('agent.is_traveling:', AppState.currentAgent?.is_traveling);

// 检查 localStorage
const travelPlans = JSON.parse(localStorage.getItem('travelPlans') || '[]');
console.log('localStorage travelPlans:', travelPlans);

const travelProgress = JSON.parse(localStorage.getItem('travelProgress') || '{}');
console.log('localStorage travelProgress:', travelProgress);

// 检查条件
const agent = AppState.currentAgent;
const plan = AppState.travelPlan;
const progress = AppState.travelProgress;

console.log('\n=== 条件检查 ===');
console.log('agent.status === "traveling":', agent?.status === 'traveling');
console.log('plan 存在:', !!plan);
console.log('progress 存在:', !!progress);
console.log('应该显示旅行计划:', agent?.status === 'traveling' && !!plan && !!progress);
