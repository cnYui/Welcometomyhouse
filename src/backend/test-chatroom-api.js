/**
 * 测试城市聊天室 API
 * 模拟前端调用 /api/chatrooms/match 接口
 */

const http = require('http');

const testData = {
    city: '南京',
    userId: 19
};

const options = {
    hostname: 'localhost',
    port: 7860,
    path: '/api/chatrooms/match',
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
    }
};

console.log('\n=== 测试城市聊天室匹配 API ===\n');
console.log('请求数据:', testData);
console.log('请求地址:', `http://${options.hostname}:${options.port}${options.path}\n`);

const req = http.request(options, (res) => {
    let data = '';

    res.on('data', (chunk) => {
        data += chunk;
    });

    res.on('end', () => {
        console.log('响应状态码:', res.statusCode);
        console.log('响应数据:\n');
        
        try {
            const jsonData = JSON.parse(data);
            console.log(JSON.stringify(jsonData, null, 2));
            
            if (jsonData.success) {
                console.log('\n✅ API 调用成功!');
                
                if (jsonData.data.hasUsers) {
                    console.log(`\n找到 ${jsonData.data.users.length} 个用户:`);
                    jsonData.data.users.forEach(user => {
                        console.log(`  - ${user.nickname} (ID: ${user.id}), 行程数: ${user.journeyCount}`);
                    });
                } else {
                    console.log('\n⚠️', jsonData.data.message);
                }
            } else {
                console.log('\n❌ API 调用失败:', jsonData.error);
            }
        } catch (e) {
            console.log('原始响应:', data);
            console.log('\n❌ 解析 JSON 失败:', e.message);
        }
        
        console.log('\n');
    });
});

req.on('error', (error) => {
    console.error('❌ 请求失败:', error.message);
    console.log('\n提示: 请确保后端服务器正在运行 (http://localhost:7860)\n');
});

req.write(JSON.stringify(testData));
req.end();
