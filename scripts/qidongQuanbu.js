#!/usr/bin/env node
/**
 * 一键启动：4 个联盟节点 + 业务后端（后端同时托管前端页面）
 * ------------------------------------------------------------------
 * 用法：npm start（npm run dev 等价）  或  node scripts/qidongQuanbu.js
 * 打开：http://127.0.0.1:8080
 * 停止：Ctrl + C；若上一次的进程没退干净导致端口被占用，先执行 npm run stop
 *
 * 与旧版的区别（排查「启动后打不开页面」时看这里）：
 *   1. 启动前先检查 8080 与 4 个节点的 API 端口，被占用时给出明确提示，不再刷一屏 EADDRINUSE 崩溃栈；
 *   2. 检测到系统本来就在运行时，直接提示「已在运行」并退出（可重复执行 npm start）；
 *   3. 只有 4 个节点 + 后端都真正应答了才打印「系统已启动」，不再出现假成功；
 *   4. Ctrl + C 先给子进程 1.5 秒自行优雅退出，再强制结束，避免残留孤儿进程。
 *
 * 注：预检只连 HTTP 端口，不碰 P2P 端口——P2P 端口上有任何 TCP 连接都会在运行中节点的
 * 日志里留下「P2P 连接异常」，会影响演示观感；P2P 端口真被占时由节点自己给出友好提示。
 */
const path = require('node:path');
const net = require('node:net');
const http = require('node:http');
const { spawn } = require('node:child_process');
const { quQuanbuJiedian } = require('../contracts/chain/lianmengPeizhi.js');

const GEN_MULU = path.resolve(__dirname, '..');
const HOUDUAN_DUANKOU = Number(process.env.PORT || 8080);
const JIEDIAN_LIEBIAO = quQuanbuJiedian();
const SHI_WINDOWS = process.platform === 'win32';

/** 已拉起的子进程：{ ming, jc } */
const JINCHENG = [];
let zhengzaiGuanbi = false;

function shuimian(haomiao) {
    return new Promise((jiejue) => setTimeout(jiejue, haomiao));
}

/** 端口上是否已有服务在监听（连接得通即视为被占用） */
function duankouBeiZhanYong(duankou) {
    return new Promise((jiejue) => {
        const lianjie = net.connect({ host: '127.0.0.1', port: duankou });
        let yiJieshu = false;
        const jieshu = (beiZhanYong) => {
            if (yiJieshu) {
                return;
            }
            yiJieshu = true;
            lianjie.destroy();
            jiejue(beiZhanYong);
        };
        lianjie.setTimeout(700, () => jieshu(false));
        lianjie.once('connect', () => jieshu(true));
        lianjie.once('error', () => jieshu(false));
    });
}

/** 取一个接口的 JSON 结果，失败/超时返回 null（不做任何重试，避免拖慢启动） */
function quJiekou(url, chaoshiHaomiao = 1500) {
    return new Promise((jiejue) => {
        let yiJieshu = false;
        const jieshu = (shuju) => {
            if (yiJieshu) {
                return;
            }
            yiJieshu = true;
            jiejue(shuju);
        };
        const qingqiu = http.get(url, { timeout: chaoshiHaomiao }, (xiangying) => {
            let neirong = '';
            xiangying.setEncoding('utf8');
            xiangying.on('data', (kuai) => {
                neirong += kuai;
            });
            xiangying.on('end', () => {
                try {
                    jieshu(JSON.parse(neirong));
                } catch (cuowu) {
                    jieshu(null);
                }
            });
            xiangying.on('error', () => jieshu(null));
        });
        qingqiu.on('timeout', () => {
            qingqiu.destroy();
            jieshu(null);
        });
        qingqiu.on('error', () => jieshu(null));
    });
}

/** 用各服务自己的身份接口判断「端口上跑的到底是不是本系统」 */
async function jianchaFuWuShenFen() {
    const [jiankang, jiedianXinxi] = await Promise.all([
        quJiekou(`http://127.0.0.1:${HOUDUAN_DUANKOU}/api/jiankang`),
        Promise.all(JIEDIAN_LIEBIAO.map((jiedian) => quJiekou(`http://127.0.0.1:${jiedian.apiDuankou}/nodeinfo`)))
    ]);
    const houduanZaiXian = Boolean(jiankang && jiankang.ok && String(jiankang.fuwu || '').includes('溯源'));
    const jiedianZaiXian = JIEDIAN_LIEBIAO.map((jiedian, suoyin) => {
        const xinxi = jiedianXinxi[suoyin];
        return Boolean(xinxi && xinxi.juese === jiedian.juese);
    });
    return { houduanZaiXian, jiedianZaiXian };
}

function quanbuJiuXu(zhuangtai) {
    return zhuangtai.houduanZaiXian && zhuangtai.jiedianZaiXian.every(Boolean);
}

/** 列出本次启动要占用的 HTTP 端口（P2P 端口不参与预检，避免给运行中的节点刷错误日志） */
function quanbuDuankou() {
    const liebiao = [{ duankou: HOUDUAN_DUANKOU, shuoming: '业务后端 + 前端页面' }];
    for (const jiedian of JIEDIAN_LIEBIAO) {
        liebiao.push({ duankou: jiedian.apiDuankou, shuoming: `${jiedian.mingcheng} API` });
    }
    return liebiao;
}

function guanbiZhuangtai() {
    return JINCHENG.every(({ jc }) => jc.exitCode !== null || jc.signalCode !== null);
}

function youZijinchengTuichu() {
    return JINCHENG.some(({ jc }) => jc.exitCode !== null || jc.signalCode !== null);
}

async function dengdaiJinchengTuichu(zuichangHaomiao) {
    const jiezhi = Date.now() + zuichangHaomiao;
    while (!guanbiZhuangtai() && Date.now() < jiezhi) {
        await shuimian(100);
    }
}

/** 结束单个子进程；Windows 下连同它的子进程一起结束，避免留下占端口的孤儿 */
function jieshuZijincheng(jc) {
    if (jc.exitCode !== null || jc.signalCode !== null) {
        return;
    }
    if (SHI_WINDOWS && jc.pid) {
        try {
            const qingli = spawn('taskkill', ['/PID', String(jc.pid), '/T', '/F'], {
                stdio: 'ignore',
                windowsHide: true
            });
            // 没有 taskkill 时不能让它抛未捕获的 error 事件
            qingli.on('error', () => {});
        } catch (cuowu) {
            /* 忽略：下面还有 jc.kill() 兜底 */
        }
    }
    try {
        jc.kill();
    } catch (cuowu) {
        /* 进程可能已经退出 */
    }
}

function qidong(ming, jiaoben, gongzuoMulu) {
    console.log('+-+-+-+-+-+-+-+-+', `启动 ${ming} ...`);
    const jc = spawn(process.execPath, [jiaoben], {
        cwd: gongzuoMulu,
        stdio: 'inherit',
        env: { ...process.env, NODE_NO_WARNINGS: '1' }
    });
    jc.on('error', (cuowu) => {
        console.log('=-=-=-=-=-=', `${ming} 拉起失败:`, cuowu.message);
    });
    jc.on('exit', (daima) => {
        if (zhengzaiGuanbi) {
            return;
        }
        console.log('=-=-=-=-=-=', `${ming} 已退出，退出码 ${daima}`);
    });
    JINCHENG.push({ ming, jc });
    return jc;
}

/** 轮询直到节点与后端全部应答；任一子进程提前退出则立即判失败 */
async function dengdaiJiuXu(zuichangHaomiao = 40000) {
    const jiezhi = Date.now() + zuichangHaomiao;
    while (Date.now() < jiezhi) {
        const yichang = JINCHENG.find(({ jc }) => !jc.pid || jc.exitCode !== null || jc.signalCode !== null);
        if (yichang) {
            return { chenggong: false, yuanyin: `${yichang.ming} 在就绪前退出` };
        }
        const zhuangtai = await jianchaFuWuShenFen();
        if (quanbuJiuXu(zhuangtai)) {
            return { chenggong: true };
        }
        await shuimian(800);
    }
    return { chenggong: false, yuanyin: `${zuichangHaomiao / 1000} 秒内未全部就绪` };
}

async function guanbi(daima = 0) {
    if (zhengzaiGuanbi) {
        return;
    }
    zhengzaiGuanbi = true;
    if (JINCHENG.length > 0) {
        console.log('\n----------', '正在停止全部服务 ...');
        // Ctrl + C 时控制台会同时通知子进程，先给它们 1.5 秒自行优雅退出
        await dengdaiJinchengTuichu(1500);
        for (const { jc } of JINCHENG) {
            jieshuZijincheng(jc);
        }
        await dengdaiJinchengTuichu(3000);
        console.log('----------', '全部服务已停止');
    }
    process.exit(daima);
}

function dayinBiaoti() {
    console.log('==========================================================');
    console.log(' 自贸港跨境商品溯源与存证系统');
    console.log(' 4 节点联盟链 + 业务后端（前端由后端托管）');
    console.log('==========================================================\n');
}

function dayinZhanghao() {
    console.log(' 演示账号（密码均为 123456）：');
    console.log('   gys001 海外供应商 | wl001 保税物流 | hg001 自贸港海关 | jg001 口岸监管');
}

function dayinChenggong() {
    console.log('\n==========================================================');
    console.log(` 系统已启动，请用浏览器打开：http://127.0.0.1:${HOUDUAN_DUANKOU}`);
    dayinZhanghao();
    console.log(' 首次使用可另开终端执行：npm run seed  写入演示商品数据');
    console.log(' 停止系统请按 Ctrl + C；端口没释放时可执行 npm run stop');
    console.log('==========================================================\n');
}

async function zhuxing() {
    dayinBiaoti();

    if (JIEDIAN_LIEBIAO.length === 0) {
        console.log('=-=-=-=-=-=', '未找到联盟成员配置（contracts/keys/gongyaoBaimingdan.json）');
        console.log('                 请先执行 npm run miyao 生成联盟密钥与白名单');
        process.exitCode = 1;
        return;
    }

    // 1. 启动前检查端口，避免一屏 EADDRINUSE 崩溃栈
    const zhanYong = [];
    const quanbu = quanbuDuankou();
    for (const xiang of quanbu) {
        if (await duankouBeiZhanYong(xiang.duankou)) {
            zhanYong.push(xiang);
        }
    }

    if (zhanYong.length > 0) {
        const zhuangtai = await jianchaFuWuShenFen();
        if (zhanYong.length === quanbu.length && quanbuJiuXu(zhuangtai)) {
            console.log('=-=-=-=-=-=', '检测到系统已经在运行，无需重复启动。');
            console.log(`                 直接打开：http://127.0.0.1:${HOUDUAN_DUANKOU}`);
            dayinZhanghao();
            console.log('                 需要重启时：先执行 npm run stop，再 npm start');
            process.exitCode = 0;
            return;
        }

        console.log('=-=-=-=-=-=', '以下端口已被占用，本次启动已取消：');
        for (const xiang of zhanYong) {
            console.log(`                 ${String(xiang.duankou).padEnd(5)} ${xiang.shuoming}`);
        }
        if (quanbuJiuXu(zhuangtai)) {
            console.log('                 注：8080 与四个节点仍能正常应答，旧实例还在跑，可直接使用。');
        }
        console.log('                 处理办法：执行 npm run stop 清理残留进程，再重新启动。');
        process.exitCode = 1;
        return;
    }

    // 2. 拉起联盟链四节点，再拉起业务后端（等节点起床，避免首轮索引重建失败）
    qidong('联盟链四节点', path.join(GEN_MULU, 'contracts', 'scripts', 'qidongJiqun.js'), path.join(GEN_MULU, 'contracts'));
    await shuimian(3000);
    // 节点没起来就不必再拉后端，直接进入失败流程（避免白起一个连不上链的后端）
    if (!youZijinchengTuichu()) {
        qidong('业务后端', path.join(GEN_MULU, 'backend', 'src', 'server.js'), path.join(GEN_MULU, 'backend'));
    }

    // 3. 真正等到 4 个节点 + 后端都应答，才宣布启动成功
    console.log('+-+-+-+-+-+-+-+-+', '等待 4 个节点与业务后端就绪 ...');
    const jieguo = await dengdaiJiuXu(40000);
    if (!jieguo.chenggong) {
        console.log('=-=-=-=-=-=', `启动失败：${jieguo.yuanyin}`);
        console.log('                 请查看上面的日志；端口若未释放，执行 npm run stop 清理后再试');
        await guanbi(1);
        return;
    }

    dayinChenggong();
}

process.on('SIGINT', () => {
    guanbi(0);
});
process.on('SIGTERM', () => {
    guanbi(0);
});

zhuxing().catch(async (cuowu) => {
    console.log('=-=-=-=-=-=', '启动脚本异常:', (cuowu && cuowu.message) || cuowu);
    await guanbi(1);
});
