#!/usr/bin/env node
/**
 * 停止本系统的全部服务（业务后端 + 4 个联盟节点）
 * ------------------------------------------------------------------
 * 用法：npm run stop
 *
 * 为什么需要它：
 *   直接关窗口 / 强杀终端时，node 子进程可能活下来继续占着 2727-2730、3001-3004、8080，
 *   之后再 npm start 就会满屏 EADDRINUSE。本脚本按「端口 + 接口身份」定位进程，
 *   只结束确实是本系统的进程，不会误杀别的程序。
 */
const net = require('node:net');
const http = require('node:http');
const { execFileSync } = require('node:child_process');
const { quQuanbuJiedian } = require('../contracts/chain/lianmengPeizhi.js');

const HOUDUAN_DUANKOU = Number(process.env.PORT || 8080);
const JIEDIAN_LIEBIAO = quQuanbuJiedian();
const SHI_WINDOWS = process.platform === 'win32';

function shuimian(haomiao) {
    return new Promise((jiejue) => setTimeout(jiejue, haomiao));
}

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

/**
 * 从 netstat -ano 的输出里解析出监听指定端口的 PID
 * （独立成函数便于单测：netstat 的输出格式为「协议 本地地址 外部地址 状态 PID」）
 */
function jiexiNetstatPid(shuchu, duankou) {
    for (const hang of String(shuchu || '').split(/\r?\n/)) {
        if (!/LISTENING/i.test(hang)) {
            continue;
        }
        const ziduan = hang.trim().split(/\s+/);
        const bendiDizhi = ziduan[1] || '';
        // 兼容 0.0.0.0:8080 与 [::]:8080 两种写法
        if (bendiDizhi.split(':').pop() !== String(duankou)) {
            continue;
        }
        const pid = Number(ziduan[ziduan.length - 1]);
        if (Number.isInteger(pid) && pid > 0) {
            return pid;
        }
    }
    return null;
}

/** netstat 输出缓存：整个脚本只取一次，避免为 5 个端口重复执行命令 */
let netstatHuancun = null;

/** 查找监听某个端口的 PID（非 Windows 或权限不足时返回 null） */
function chazhaoPid(duankou) {
    try {
        if (SHI_WINDOWS) {
            if (netstatHuancun === null) {
                netstatHuancun = execFileSync('netstat', ['-ano', '-p', 'TCP'], {
                    encoding: 'utf8',
                    windowsHide: true
                });
            }
            return jiexiNetstatPid(netstatHuancun, duankou);
        }
        // macOS / Linux 上试试 lsof（未安装则留给上层提示手动处理）
        const shuchu = execFileSync('lsof', ['-ti', `tcp:${duankou}`, '-sTCP:LISTEN'], { encoding: 'utf8' });
        for (const hang of shuchu.split(/\r?\n/)) {
            const pid = Number(hang.trim());
            if (Number.isInteger(pid) && pid > 0) {
                return pid;
            }
        }
    } catch (cuowu) {
        /* 命令不可用或没有权限，交给上层提示手动处理 */
    }
    return null;
}

/** 结束进程及其子进程 */
function jieshuJincheng(pid) {
    if (SHI_WINDOWS) {
        try {
            execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
            return true;
        } catch (cuowu) {
            /* taskkill 不可用时退回 process.kill */
        }
    }
    try {
        process.kill(pid, 'SIGTERM');
        return true;
    } catch (cuowu) {
        return false;
    }
}

async function zhuxing() {
    console.log('==========================================================');
    console.log(' 停止自贸港跨境商品溯源与存证系统');
    console.log('==========================================================\n');

    const mubiao = [];

    if (await duankouBeiZhanYong(HOUDUAN_DUANKOU)) {
        const jiankang = await quJiekou(`http://127.0.0.1:${HOUDUAN_DUANKOU}/api/jiankang`);
        if (jiankang && String(jiankang.fuwu || '').includes('溯源')) {
            mubiao.push({ mingcheng: '业务后端', duankou: HOUDUAN_DUANKOU, pid: chazhaoPid(HOUDUAN_DUANKOU) });
        } else {
            console.log('=-=-=-=-=-=', `端口 ${HOUDUAN_DUANKOU} 被其它程序占用（不是本系统），已跳过`);
        }
    }

    for (const jiedian of JIEDIAN_LIEBIAO) {
        if (!(await duankouBeiZhanYong(jiedian.apiDuankou))) {
            continue;
        }
        const xinxi = await quJiekou(`http://127.0.0.1:${jiedian.apiDuankou}/nodeinfo`);
        if (xinxi && xinxi.juese === jiedian.juese) {
            mubiao.push({
                mingcheng: `${jiedian.mingcheng}节点`,
                duankou: jiedian.apiDuankou,
                pid: chazhaoPid(jiedian.apiDuankou)
            });
        } else {
            console.log('=-=-=-=-=-=', `端口 ${jiedian.apiDuankou} 有进程监听但 /nodeinfo 未应答，无法确认身份，已跳过`);
        }
    }

    if (mubiao.length === 0) {
        console.log('----------', '没有检测到本系统在运行，端口均已释放，无需停止');
        return 0;
    }

    for (const { mingcheng, duankou, pid } of mubiao) {
        if (!pid) {
            console.log('=-=-=-=-=-=', `${mingcheng}（端口 ${duankou}）无法定位进程号，请按运行手册「清理残留进程」手动结束`);
            continue;
        }
        const chenggong = jieshuJincheng(pid);
        console.log(
            chenggong ? '----------' : '=-=-=-=-=-=',
            `${mingcheng}（端口 ${duankou}，PID ${pid}）${chenggong ? '已结束' : '结束失败'}`
        );
    }

    await shuimian(1000);

    const shengYu = [];
    const jianchaLiebiao = [
        HOUDUAN_DUANKOU,
        ...JIEDIAN_LIEBIAO.flatMap((jiedian) => [jiedian.apiDuankou, jiedian.p2pDuankou])
    ];
    for (const duankou of jianchaLiebiao) {
        if (await duankouBeiZhanYong(duankou)) {
            shengYu.push(duankou);
        }
    }

    if (shengYu.length === 0) {
        console.log('----------', '全部服务已停止，端口已释放，可重新执行 npm start');
        return 0;
    }

    console.log('=-=-=-=-=-=', '以下端口仍被占用：');
    for (const duankou of shengYu) {
        const pid = chazhaoPid(duankou);
        console.log(
            `                 ${duankou}` +
                (pid
                    ? SHI_WINDOWS
                        ? `（PID ${pid}，可执行 taskkill /PID ${pid} /T /F 手动结束）`
                        : `（PID ${pid}，可执行 kill -9 ${pid} 手动结束）`
                    : '（未能定位进程号，可用 netstat -ano 查看）')
        );
    }
    return 1;
}

if (require.main === module) {
    zhuxing()
        .then((daima) => {
            process.exit(daima);
        })
        .catch((cuowu) => {
            console.log('=-=-=-=-=-=', '停止脚本异常:', (cuowu && cuowu.message) || cuowu);
            process.exit(1);
        });
}

module.exports = { jiexiNetstatPid, chazhaoPid, zhuxing };
