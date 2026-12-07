/**
 * 前端冒烟测试（可选，开发者自测用）
 * ------------------------------------------------------------------
 * 用 jsdom 真实加载前端脚本（Vue3 / Element Plus / ECharts 均为 UMD 版本），
 * 连接真实业务后端，逐个页面渲染并检查关键元素与运行时错误。
 *
 * 前置：
 *   1. 系统已启动（npm start，后端 8080 可用）
 *   2. 安装测试依赖：cd frontend && npm i -D jsdom
 *
 * 运行：cd frontend && node test/maoyan.cjs
 */
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const JICHU = 'http://127.0.0.1:8080';
const HOUTAI = 'http://127.0.0.1:8080/api';

async function denglu(zhanghao) {
    const xiangying = await fetch(HOUTAI + '/renzheng/denglu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ zhanghao, mima: '123456' })
    });
    return xiangying.json();
}

function quWenben(dom) {
    const app = dom.window.document.querySelector('#app');
    return (app ? app.textContent : '').replace(/\s+/g, ' ');
}

function dengdai(ms) {
    return new Promise((j) => setTimeout(j, ms));
}

async function main() {
    const cuowu = [];
    const xunxi = new VirtualConsole();
    xunxi.on('jsdomError', (e) => {
        if (e.message && /Could not load|css/i.test(e.message)) return;
        cuowu.push('jsdomError: ' + e.message.split('\n')[0]);
    });
    xunxi.on('error', (m) => cuowu.push('console.error: ' + String(m).slice(0, 200)));

    const dom = new JSDOM('<!DOCTYPE html><html><head><link rel="stylesheet" href="http://127.0.0.1:5173/vendor/element-plus.css"></head><body><div id="app"></div></body></html>', {
        url: JICHU + '/#/denglu',
        runScripts: 'dangerously',
        resources: 'usable',
        pretendToBeVisual: true,
        virtualConsole: xunxi,
        beforeParse(window) {
            window.fetch = (url, opt) => fetch(typeof url === 'string' && url.startsWith('http') ? url : new URL(url, JICHU).toString(), opt);
            window.ResizeObserver = class {
                observe() {}
                unobserve() {}
                disconnect() {}
            };
            window.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
            window.scrollTo = () => {};
            window.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {} });
        }
    });

    // 手工插入 index.html 的脚本顺序（jsdom 直接加载本地文件不方便）
    const fs = require('fs');
    const GEN = path.resolve(__dirname, '..');
    const jiaoben = [
        'vendor/vue.global.prod.js',
        'vendor/vue-router.global.prod.js',
        'vendor/element-plus.min.js',
        'vendor/element-plus-zh-cn.min.js',
        'vendor/echarts.min.js',
        'src/api.js',
        'src/qrcode.js',
        'src/ui.js',
        'src/visuals.js',
        'src/pages/denglu.js',
        'src/pages/gaishu.js',
        'src/pages/shangpin.js',
        'src/pages/shangliang.js',
        'src/pages/suyuan.js',
        'src/pages/cunzheng.js',
        'src/pages/qukuai.js',
        'src/pages/jiedian.js',
        'src/pages/rizhi.js',
        'src/pages/yanzheng.js',
        'src/app.js'
    ];

    for (const lujing of jiaoben) {
        const neirong = fs.readFileSync(path.join(GEN, lujing), 'utf8');
        const biaoqian = dom.window.document.createElement('script');
        biaoqian.textContent = neirong + '\n//# sourceURL=' + lujing;
        dom.window.document.body.appendChild(biaoqian);
    }

    await dengdai(1200);
    const wenben1 = quWenben(dom);
    console.log('【登录页】', wenben1.includes('登录业务系统') ? '✔ 渲染成功' : '✘ 未渲染', '| 长度', wenben1.length);

    // 登录后写入 localStorage 并跳转
    const jieguo = await denglu('gys001');
    dom.window.localStorage.setItem('ftp_suyuan_lingpai', jieguo.lingpai);
    dom.window.localStorage.setItem('ftp_suyuan_yonghu', JSON.stringify(jieguo.yonghu));
    dom.window.location.hash = '#/gaishu';
    await dengdai(400);

    const yemian = [
        ['/gaishu', '数据概览', ['联盟链区块高度']],
        ['/shangpin', '商品管理', ['澳洲进口成人奶粉']],
        ['/shangliang', '环节上链', ['商品队列']],
        ['/suyuan', '溯源查询', ['澳洲进口成人奶粉']],
        ['/cunzheng', '存证中心', ['全链单据验真']],
        ['/qukuai', '区块浏览器', ['区块列表']],
        ['/jiedian', '联盟节点', ['海外供应商']]
    ];

    for (const [lujing, biaoti, guanjian] of yemian) {
        dom.window.location.hash = '#' + lujing;
        await dengdai(900);
        const wenben = quWenben(dom);
        const h2 = dom.window.document.querySelector('.ye-tou h2');
        const biaotiDui = Boolean(h2 && h2.textContent.includes(biaoti));
        const que = guanjian.filter((x) => wenben.includes(x));
        const tongguo = biaotiDui && que.length === guanjian.length;
        console.log(
            `【${lujing}】 ${tongguo ? '✔' : '✘'} 页头组件=${biaotiDui ? '有' : '无'} 关键词 ${que.length}/${guanjian.length} | 文本长度 ${wenben.length}`
        );
        if (!tongguo) {
            console.log('   缺少:', (biaotiDui ? [] : ['页头']).concat(guanjian.filter((x) => !wenben.includes(x))).join(','));
        }
        if (lujing === '/gaishu') {
            const ka = dom.window.document.querySelectorAll('.zhibiao-ka').length;
            console.log(`   指标卡数量 ${ka} ${ka === 4 ? '✔' : '✘'}`);
        }
        if (lujing === '/suyuan') {
            const jiedian = dom.window.document.querySelectorAll('.shijian-jiedian').length;
            console.log(`   时间轴环节数 ${jiedian} ${jiedian === 6 ? '✔' : '✘'}`);
        }
    }

    // 公开验真页
    dom.window.location.hash = '#/yanzheng/FTP-2026-0001';
    await dengdai(1000);
    const wenbenYz = quWenben(dom);
    console.log('【公开验真页】', wenbenYz.includes('海南自贸港跨境商品溯源存证平台') && wenbenYz.includes('澳洲进口成人奶粉') ? '✔' : '✘', '| 长度', wenbenYz.length);

    // 监管账号访问审计日志
    const jg = await denglu('jg001');
    dom.window.localStorage.setItem('ftp_suyuan_lingpai', jg.lingpai);
    dom.window.localStorage.setItem('ftp_suyuan_yonghu', JSON.stringify(jg.yonghu));
    dom.window.location.hash = '#/rizhi';
    dom.window.location.reload && null;
    await dengdai(300);
    dom.window.location.hash = '#/gaishu';
    await dengdai(400);
    dom.window.location.hash = '#/rizhi';
    await dengdai(900);
    const wenbenRz = quWenben(dom);
    console.log('【审计日志】', wenbenRz.includes('审计日志') ? '✔' : '✘');

    if (cuowu.length) {
        console.log('\n运行时错误：');
        [...new Set(cuowu)].slice(0, 12).forEach((c) => console.log(' -', c));
    } else {
        console.log('\n✔ 无运行时错误');
    }
    dom.window.close();
}

main().catch((e) => {
    console.log('测试脚本异常:', e.message);
    process.exit(1);
});
