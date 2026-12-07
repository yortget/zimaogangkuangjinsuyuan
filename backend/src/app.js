/**
 * 业务后端应用装配
 */
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { qianDuanDizhi } = require('./peizhi');

const renzhengLuyou = require('./routes/renzheng');
const shangpinLuyou = require('./routes/shangpin');
const suyuanLuyou = require('./routes/suyuan');
const lianLuyou = require('./routes/lian');

function chuangjianApp() {
    const app = express();
    app.disable('x-powered-by');
    app.use(cors({ origin: [qianDuanDizhi, 'http://localhost:5173', 'http://127.0.0.1:5173'], credentials: false }));
    app.use(express.json({ limit: '2mb' }));

    app.get('/api/jiankang', (req, res) => {
        res.json({ ok: true, fuwu: '自贸港溯源存证业务后端', shijian: new Date().toISOString() });
    });

    app.use('/api/renzheng', renzhengLuyou);
    app.use('/api', shangpinLuyou);
    app.use('/api', suyuanLuyou);
    app.use('/api', lianLuyou);

    // 生产/演示模式下由业务后端直接托管前端静态文件：
    // 启动后端后访问 http://127.0.0.1:8080 即可使用完整系统，无需另外启动前端服务
    const qianDuanMulu = path.resolve(__dirname, '..', '..', 'frontend');
    if (fs.existsSync(path.join(qianDuanMulu, 'index.html'))) {
        app.use(express.static(qianDuanMulu, { index: 'index.html', maxAge: 0 }));
    }

    // 404
    app.use((req, res) => {
        res.status(404).json({ cuowu: `接口不存在：${req.method} ${req.path}` });
    });

    // 统一错误处理
    app.use((err, req, res, next) => {
        const zhuangtai = err.zhuangtai || 500;
        if (zhuangtai >= 500) {
            console.log('=-=-=-=-=-=', '接口异常:', err.stack || err.message);
        }
        res.status(zhuangtai).json({ cuowu: err.message || '服务器内部错误' });
    });

    return app;
}

module.exports = { chuangjianApp };
