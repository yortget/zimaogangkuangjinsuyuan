#!/usr/bin/env node
/**
 * 自贸港溯源联盟链 —— 节点启动入口
 * ------------------------------------------------------------------
 * 用法：
 *   node ./index.js --juese gongyingshang --p2p 2727 --api 3001
 *   node ./index.js --juese wuliu --p2p 2728 --api 3002 --peers 127.0.0.1:2727
 *   node ./index.js            # 不带参数时进入交互式命令行
 */
const path = require('path');
const Blockchain = require('./Blockchain.js');
const PeerToPeer = require('./P2p.js');
const { qidongJiedianFuwu } = require('./jiedianFuwu.js');
const { jiexiQidongCanshu } = require('./qidongCanshu.js');
const { quChengyuanBiao, quJiedianPeizhi, quQuanbuJiedian, quXieyiCanshu } = require('./lianmengPeizhi.js');

const SHUJU_MULU = path.resolve(__dirname, '..', 'data');

/**
 * 监听端口出错时给出可操作的提示，而不是抛出未捕获的 EADDRINUSE 崩溃栈
 * （端口被上一次没关干净的节点占着是最常见的启动失败原因）
 */
function jiankongDuankouCuowu(fuwu, leixing, duankou) {
    if (!fuwu || typeof fuwu.on !== 'function') {
        return;
    }
    fuwu.on('error', (cuowu) => {
        if (cuowu && cuowu.code === 'EADDRINUSE') {
            console.log('=-=-=-=-=-=', `${leixing} 端口 ${duankou} 已被占用，本节点无法启动`);
            console.log('                 多为上一次的系统没有关干净：先在项目根目录执行 npm run stop');
        } else {
            console.log('=-=-=-=-=-=', `${leixing} 服务异常:`, (cuowu && cuowu.message) || cuowu);
        }
        process.exit(1);
    });
}

/**
 * 启动一个联盟节点
 * @param {object} canshu { juese, p2pDuankou, apiDuankou, linjuLieBiao }
 */
function qidongJiedian(canshu) {
    const juese = canshu.juese;
    const peizhi = juese ? quJiedianPeizhi(juese) : null;
    if (!peizhi) {
        console.log('=-=-=-=-=-=', `未知或不完整的节点角色: ${juese}`);
        console.log('可选角色：' + Object.keys(quChengyuanBiao()).join(' / '));
        process.exit(1);
    }

    const p2pDuankou = canshu.p2pDuankou || peizhi.p2pDuankou;
    const apiDuankou = canshu.apiDuankou || peizhi.apiDuankou;
    const cunchuLujing = path.join(SHUJU_MULU, `chain-${p2pDuankou}.json`);
    const xieyi = quXieyiCanshu();

    console.log('+-+-+-+-+-+-+-+-+', `启动联盟节点：${peizhi.mingcheng} (${juese})`);
    console.log('                  API 端口', apiDuankou, '| P2P 端口', p2pDuankou, '| 角色', juese);

    const blockchain = new Blockchain(cunchuLujing, {
        nandu: xieyi.gongzuoliangNandu,
        zuidaJiaoyiShu: xieyi.zuidaJiaoyiShu,
        jiedianJuese: juese,
        chengyuanBiao: quChengyuanBiao()
    });

    const p2p = new PeerToPeer(blockchain, {
        jiedianJuese: juese,
        chukuaijianGeMiao: xieyi.chukuaijianGeMiao
    });

    p2p.startServer(p2pDuankou);
    const httpFuwu = qidongJiedianFuwu({ apiDuankou, jiedianJuese: juese, blockchain, p2p });

    // 监听失败（端口被占用等）时给出提示，避免裸崩溃
    jiankongDuankouCuowu(p2p.server, 'P2P', p2pDuankou);
    jiankongDuankouCuowu(httpFuwu, 'HTTP API', apiDuankou);

    // 启动参数里显式给出的邻居
    const mingqueLinju = (canshu.linjuLieBiao || []).filter(Boolean);
    const qitaJiedian = quQuanbuJiedian().filter((xiang) => xiang.juese !== juese);

    // 连接指定邻居
    setTimeout(() => {
        for (const linju of mingqueLinju) {
            const [host, port] = String(linju).split(':');
            if (host && port) {
                p2p.connectToPeer(host, Number(port), true);
            }
        }
    }, 500);

    // 自动补齐全网连接：节点启动顺序不同也能最终组成联盟链
    const changshiShijian = new Map();
    const lianjieLianmeng = () => {
        for (const qita of qitaJiedian) {
            // 定向连接规则：只由 P2P 端口较小的一方主动发起，避免同一对节点出现两条链路
            if (Number(p2pDuankou) > Number(qita.p2pDuankou)) {
                continue;
            }
            const yilian = p2p.peers.some(
                (peer) => Number(peer.peerInfo && peer.peerInfo.port) === qita.p2pDuankou
            );
            if (yilian) {
                changshiShijian.delete(qita.p2pDuankou);
                continue;
            }
            const shangci = changshiShijian.get(qita.p2pDuankou) || 0;
            // 15 秒内不重复尝试，避免刷屏
            if (Date.now() - shangci < 15000) {
                continue;
            }
            changshiShijian.set(qita.p2pDuankou, Date.now());
            p2p.connectToPeer('127.0.0.1', qita.p2pDuankou, true);
        }
    };

    setTimeout(lianjieLianmeng, 1200);
    const buduanLianjie = setInterval(lianjieLianmeng, 6000);

    if (typeof buduanLianjie.unref === 'function') {
        buduanLianjie.unref();
    }

    // 优雅退出：关闭 HTTP、P2P 与定时器
    const guanbi = () => {
        console.log('\n----------', '正在关闭节点...');
        clearInterval(buduanLianjie);
        p2p.closeConnection();
        if (p2p.server) {
            p2p.server.close();
        }
        if (httpFuwu) {
            httpFuwu.close();
        }
        setTimeout(() => process.exit(0), 200);
    };
    process.on('SIGINT', guanbi);
    process.on('SIGTERM', guanbi);

    return { blockchain, p2p, httpFuwu };
}

function zhuxing() {
    const canshu = jiexiQidongCanshu(process.argv.slice(2));

    if (canshu.bangzhu) {
        console.log('用法: node ./index.js --juese <角色> --p2p <端口> --api <端口> [--peers host:port,...]');
        return;
    }

    // 未传端口参数时，进入原有的交互式命令行
    if (!canshu.p2pDuankou && !canshu.apiDuankou) {
        require('../cli/index.js').qidongCli();
        return;
    }

    if (!canshu.juese) {
        console.log('=-=-=-=-=-=', '缺少 --juese 参数，例如：--juese gongyingshang');
        return;
    }

    qidongJiedian(canshu);
}

if (require.main === module) {
    zhuxing();
}

module.exports = { qidongJiedian, zhuxing, SHUJU_MULU };
