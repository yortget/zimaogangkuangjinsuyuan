#!/usr/bin/env node
/**
 * 联盟链节点交互式命令行（替代课堂版的 Vorpal，避免老依赖在新版 Node 上不可用）
 * ------------------------------------------------------------------
 * 用法：node ./index.js            （不带端口参数时自动进入）
 *       npm run cli
 */
const path = require('path');
const readline = require('readline');
const { qidongJiedian } = require('../chain/index.js');
const { quQuanbuJiedian } = require('../chain/lianmengPeizhi.js');

const PORTS = { gongyingshang: 3001, wuliu: 3002, haiguan: 3003, jianguan: 3004 };

function bangzhu() {
    console.log(`
可用命令：
  help                      查看帮助
  start <角色>               在当前进程内启动一个节点（gongyingshang/wuliu/haiguan/jianguan）
  nodeinfo                  查看本节点信息
  blockchain | bc           查看整条区块链
  block <高度>              查看指定区块
  peers                     查看已连接的邻居
  mempool                   查看交易池
  validate                  校验整条链（含签名与业务规则重放）
  mine                      立即把交易池中的交易打包出块
  sync                     向邻居请求同步
  tx <json 文件路径>         提交一笔已签名的交易
  status                    查看 4 个联盟节点状态
  exit                      退出
`);
}

function zhixing(duihua, zhuangtai, hang) {
    const [mingling, ...canshu] = hang.trim().split(/\s+/);
    const canshuWenben = canshu.join(' ');
    const { blockchain, p2p } = zhuangtai;

    switch ((mingling || '').toLowerCase()) {
        case 'help':
        case '?':
            bangzhu();
            break;
        case 'start': {
            const juese = canshu[0];
            if (!juese) {
                console.log('请指定角色，例如：start gongyingshang');
                break;
            }
            const jiedian = qidongJiedian({ juese, apiDuankou: PORTS[juese], p2pDuankou: null, linjuLieBiao: [] });
            zhuangtai.blockchain = jiedian.blockchain;
            zhuangtai.p2p = jiedian.p2p;
            console.log(`节点 ${juese} 已在本进程内启动`);
            break;
        }
        case 'nodeinfo':
            if (!blockchain) {
                console.log('当前进程尚未启动节点，请先执行 start <角色>');
                break;
            }
            console.log({
                juese: blockchain.jiedianJuese,
                gaodu: blockchain.gaoDu,
                jiaoyiShu: blockchain.quQuanbuJiaoyi().length,
                jiaoyiChiShu: blockchain.quJiaoyiChi().length,
                peers: p2p ? p2p.peers.length : 0,
                valid: blockchain.jiaoyanQukuailianXiangqing().valid,
                latestHash: blockchain.latestBlock.hash
            });
            break;
        case 'blockchain':
        case 'bc':
            if (!blockchain) {
                console.log('当前进程尚未启动节点');
                break;
            }
            console.log(JSON.stringify(blockchain.get(), null, 2));
            break;
        case 'block': {
            if (!blockchain) {
                console.log('当前进程尚未启动节点');
                break;
            }
            const qukuai = blockchain.get().find((xiang) => xiang.index === Number(canshuWenben));
            console.log(qukuai ? JSON.stringify(qukuai, null, 2) : '区块不存在');
            break;
        }
        case 'peers':
            if (!p2p) {
                console.log('当前进程尚未启动节点');
                break;
            }
            if (p2p.peers.length === 0) {
                console.log('没有连接的节点');
            } else {
                p2p.peers.forEach((peer, suoyin) => {
                    console.log(`[${suoyin + 1}] ${peer.peerInfo ? peer.peerInfo.host : '?'}:${peer.peerInfo ? peer.peerInfo.port : '?'} ${peer.peerInfo ? peer.peerInfo.juese || '' : ''}`);
                });
            }
            break;
        case 'mempool':
            if (!blockchain) {
                console.log('当前进程尚未启动节点');
                break;
            }
            console.log(JSON.stringify(blockchain.quJiaoyiChi(), null, 2));
            break;
        case 'validate':
            if (!blockchain) {
                console.log('当前进程尚未启动节点');
                break;
            }
            console.log(blockchain.jiaoyanQukuailianXiangqing());
            break;
        case 'mine':
            if (!p2p) {
                console.log('当前进程尚未启动节点');
                break;
            }
            p2p.chuku();
            break;
        case 'sync':
            if (!p2p || !p2p.syncWithPeers()) {
                console.log('没有可用的邻居节点');
                break;
            }
            console.log('已向邻居请求同步');
            break;
        case 'tx': {
            if (!p2p || !canshuWenben) {
                console.log('用法：tx <已签名交易的 json 文件路径>');
                break;
            }
            try {
                const jiaoyi = require(path.resolve(process.cwd(), canshuWenben));
                const jieguo = p2p.shouliJiaoyi(jiaoyi);
                console.log(jieguo.ok ? '交易已入池' : '交易被拒绝: ' + jieguo.reason);
            } catch (err) {
                console.log('读取交易文件失败:', err.message);
            }
            break;
        }
        case 'status':
            qidongZhuangtaiJiancha();
            break;
        case 'exit':
        case 'quit':
        case 'q':
            duihua.close();
            process.exit(0);
            break;
        case '':
            break;
        default:
            console.log('未知命令，输入 help 查看帮助');
    }
}

// 汇总查看 4 个节点状态
async function qidongZhuangtaiJiancha() {
    console.log('\n*-*-*-*------****----- 联盟节点状态巡检 -----');
    for (const jiedian of quQuanbuJiedian()) {
        try {
            const xiangying = await fetch(`${jiedian.apiDizhi}/nodeinfo`, { signal: AbortSignal.timeout(2500) });
            const xinxi = await xiangying.json();
            console.log(
                `[${jiedian.juese.padEnd(13)}] ${xinxi.valid ? '正常' : '校验异常'} | 高度 ${xinxi.gaodu} | 交易 ${xinxi.tongji.jiaoyiShu} | 邻居 ${xinxi.peerCount} | ${xinxi.latestHash.slice(0, 16)}...`
            );
        } catch (err) {
            console.log(`[${jiedian.juese.padEnd(13)}] 离线（无法连接 ${jiedian.apiDizhi}）`);
        }
    }
}

function qidongCli() {
    const duihua = readline.createInterface({ input: process.stdin, output: process.stdout });
    const zhuangtai = { blockchain: null, p2p: null };

    console.log('+-+-+-+-+-+-+-+-+', '自贸港溯源联盟链命令行已启动');
    bangzhu();
    duihua.setPrompt('chain>>>> ');
    duihua.prompt();

    duihua.on('line', async (hang) => {
        try {
            await zhixing(duihua, zhuangtai, hang);
        } catch (err) {
            console.log('=-=-=-=-=-=', '命令执行异常:', err.message);
        }
        if (!duihua.closed) {
            duihua.prompt();
        }
    });
}

module.exports = { qidongCli };

if (require.main === module) {
    qidongCli();
}
