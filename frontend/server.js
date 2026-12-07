#!/usr/bin/env node
/**
 * 前端静态文件服务（零构建）
 * ------------------------------------------------------------------
 * 本项目前端不使用打包器：Vue3 / Vue Router / Element Plus / ECharts 均以
 * 浏览器可直接加载的 UMD 版本放在 vendor/ 目录，`node server.js` 即可运行。
 * 这样答辩现场不需要 npm install、不需要等待编译，双击启动即可。
 *
 * 用法：node frontend/server.js        （默认 http://127.0.0.1:5173）
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const GEN_MULU = __dirname;
const DUANKOU = Number(process.env.FRONTEND_PORT || 5173);

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.map': 'application/json'
};

const fuwu = http.createServer((qingqiu, xiangying) => {
    const lujing = decodeURIComponent((qingqiu.url || '/').split('?')[0]);
    const mubiao = lujing === '/' ? '/index.html' : lujing;
    const jueDui = path.join(GEN_MULU, path.normalize(mubiao));

    // 防止目录穿越
    if (!jueDui.startsWith(GEN_MULU)) {
        xiangying.writeHead(403);
        xiangying.end('Forbidden');
        return;
    }

    fs.readFile(jueDui, (cuowu, neirong) => {
        if (cuowu) {
            if (mubiao !== '/index.html') {
                // 单页应用兜底：未知路径返回首页
                fs.readFile(path.join(GEN_MULU, 'index.html'), (cuo2, neirong2) => {
                    if (cuo2) {
                        xiangying.writeHead(404);
                        xiangying.end('Not Found');
                        return;
                    }
                    xiangying.writeHead(200, { 'Content-Type': MIME['.html'] });
                    xiangying.end(neirong2);
                });
                return;
            }
            xiangying.writeHead(404);
            xiangying.end('Not Found');
            return;
        }
        xiangying.writeHead(200, {
            'Content-Type': MIME[path.extname(jueDui).toLowerCase()] || 'application/octet-stream',
            'Cache-Control': 'no-cache'
        });
        xiangying.end(neirong);
    });
});

fuwu.listen(DUANKOU, () => {
    console.log('+-+-+-+-+-+-+-+-+', `前端已启动: http://127.0.0.1:${DUANKOU}`);
    console.log('                 业务后端: http://127.0.0.1:8080/api');
});

// 端口被占用时给出可操作提示，而不是裸崩溃
fuwu.on('error', (cuowu) => {
    if (cuowu && cuowu.code === 'EADDRINUSE') {
        console.log('=-=-=-=-=-=', `前端端口 ${DUANKOU} 已被占用，启动失败`);
        console.log('                 可换个端口：$env:FRONTEND_PORT=5174; npm run frontend');
    } else {
        console.log('=-=-=-=-=-=', '前端服务启动失败:', (cuowu && cuowu.message) || cuowu);
    }
    process.exit(1);
});
