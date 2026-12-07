/**
 * 节点 HTTP API 服务
 * ------------------------------------------------------------------
 * 业务后端、命令行录入工具与运维调试都通过这组接口访问链上数据。
 * 所有写接口都会在链端重新验签 + 执行规则合约，业务后端无法绕过链端规则。
 */
const express = require('express');
const cors = require('cors');
const { syJiaoyanShijianQianming } = require('./qianmingJiaoyan.js');

/**
 * 启动区块链节点的 HTTP API 服务，供业务后端和调试工具调用
 * @param {object} canshu { apiDuankou, jiedianJuese, blockchain, p2p }
 * @returns {import('http').Server}
 */
function qidongJiedianFuwu({ apiDuankou, jiedianJuese, blockchain, p2p }) {
    const app = express();
    app.use(cors());
    app.use(express.json({ limit: '2mb' }));

    // 查看当前节点基本信息
    app.get('/nodeinfo', (req, res) => {
        const jiaoyanJieguo = blockchain.jiaoyanQukuailianXiangqing();
        res.send({
            juese: jiedianJuese,
            p2pPort: p2p.serverPort,
            apiPort: apiDuankou,
            blockCount: blockchain.blockchain.length,
            gaodu: blockchain.gaoDu,
            latestHash: blockchain.latestBlock.hash,
            valid: jiaoyanJieguo.valid,
            validReason: jiaoyanJieguo.reason,
            invalidIndex: jiaoyanJieguo.invalidIndex,
            peerCount: p2p.peers.length,
            jiaoyiChiShu: blockchain.quJiaoyiChi().length,
            tongji: blockchain.quTongji()
        });
    });

    // 获取本节点完整区块链
    app.get('/blocks', (req, res) => {
        res.send(blockchain.blockchain);
    });

    // 获取区块头列表（区块浏览器列表页，避免传输整条链）
    app.get('/blocks/tous', (req, res) => {
        res.send(
            blockchain.blockchain.map((qukuai) => {
                const tou = typeof qukuai.quTou === 'function' ? qukuai.quTou() : { ...qukuai };
                return {
                    ...tou,
                    jiaoyi: [],
                    jiaoyiZhaiyao: (qukuai.jiaoyi || []).map((xiang) => ({
                        shijianBianhao: xiang.shijianBianhao,
                        suyuanMa: xiang.suyuanMa,
                        huanjie: xiang.huanjie,
                        huanjieMingcheng: xiang.huanjieMingcheng,
                        caozuoJuese: xiang.caozuoJuese,
                        leixing: xiang.leixing
                    }))
                };
            })
        );
    });

    // 获取单个区块
    app.get('/blocks/:index', (req, res) => {
        const qukuai = blockchain.blockchain.find((xiang) => xiang.index === Number(req.params.index));
        if (!qukuai) {
            res.status(404).send({ error: '区块不存在' });
            return;
        }
        res.send(qukuai);
    });

    // 校验整条区块链完整性，并返回出错区块定位
    app.get('/validate', (req, res) => {
        res.send(blockchain.jiaoyanQukuailianXiangqing());
    });

    // 查看交易池
    app.get('/api/jiaoyiChi', (req, res) => {
        res.send(blockchain.quJiaoyiChi());
    });

    // 链上统计
    app.get('/api/tongji', (req, res) => {
        res.send(blockchain.quTongji());
    });

    // 按溯源码查询链上轨迹
    app.get('/api/suyuan/:suyuanMa', (req, res) => {
        res.send(blockchain.chaZhaoSuyuan(req.params.suyuanMa));
    });

    // 按事件编号查询交易及其 Merkle 证明
    app.get('/api/jiaoyi/:bianhao', (req, res) => {
        const jiaoyi = blockchain.chaZhaoJiaoyi(req.params.bianhao);
        if (!jiaoyi) {
            res.status(404).send({ error: '交易不存在' });
            return;
        }
        const zhengju = blockchain.quMerkleZhengju(jiaoyi.kuaimaIndex, jiaoyi.jiaoyiSuoyin);
        res.send({ jiaoyi, zhengju });
    });

    // 提交一笔已签名交易：入池 → 广播 → 立即出块
    const tijiaoJiaoyi = (req, res) => {
        const { data } = req.body || {};
        if (data === undefined || data === null || data === '') {
            res.status(400).send({ error: '缺少区块 data 参数' });
            return;
        }

        // 链端独立校验业务事件的 Ed25519 数字签名与角色权限，防止绕过业务后端伪造
        const qianmingCuowu = syJiaoyanShijianQianming(data, true);
        if (qianmingCuowu) {
            console.log('[AUTH]', `[${jiedianJuese}] 链端拦截非法上链:`, qianmingCuowu);
            res.status(403).send({ error: qianmingCuowu });
            return;
        }

        try {
            const rushiJieguo = p2p.shouliJiaoyi(data);
            if (!rushiJieguo.ok) {
                res.status(400).send({ error: rushiJieguo.reason });
                return;
            }
            // 立即打包出块（演示环境追求“提交即可见”，生产可改为定时出块）
            const xinQukuai = p2p.chuku();
            if (!xinQukuai) {
                // 交易已入池但本轮没能出块：可能是被其它节点的区块抢先打包，
                // 先回查链上是否已有这笔交易，有则返回所在区块，没有才报错。
                const yiShangLian = blockchain.chaZhaoJiaoyi(data.shijianBianhao);
                const yiZaiKuai = yiShangLian
                    ? blockchain.blockchain.find((kuai) => kuai.index === yiShangLian.kuaimaIndex)
                    : null;
                if (yiZaiKuai) {
                    res.send(yiZaiKuai);
                    return;
                }
                res.status(503).send({ error: '交易已进入交易池，但本轮出块未完成，请稍后查询确认' });
                return;
            }
            console.log('[BLOCK]', `[${jiedianJuese}] 挖矿出块并广播 #${xinQukuai.index}`);
            res.send(xinQukuai);
        } catch (err) {
            console.log('[WARN]', '挖矿出块失败:', err.message);
            res.status(500).send({ error: err.message });
        }
    };

    app.post('/mineBlock', tijiaoJiaoyi);
    // 统一交易提交别名路径
    app.post('/api/block', tijiaoJiaoyi);

    // 只入池不出块（用于批量打包测试）
    app.post('/api/jiaoyi', (req, res) => {
        const { data } = req.body || {};
        if (!data) {
            res.status(400).send({ error: '缺少交易数据' });
            return;
        }
        const jieguo = p2p.shouliJiaoyi(data);
        if (!jieguo.ok) {
            res.status(400).send({ error: jieguo.reason });
            return;
        }
        res.send({ ok: true, jiaoyiChiShu: blockchain.quJiaoyiChi().length });
    });

    // 手动触发一次出块（运维/演示用）
    app.post('/chuku', (req, res) => {
        const xinQukuai = p2p.chuku();
        if (!xinQukuai) {
            res.status(400).send({ error: '交易池为空，无需出块' });
            return;
        }
        res.send(xinQukuai);
    });

    // 查看当前已连接的 P2P 邻居节点
    app.get('/peers', (req, res) => {
        const linjuLieBiao = p2p.peers.map((peer) => {
            const host = (peer.peerInfo && peer.peerInfo.host) || peer.remoteAddress;
            const port = (peer.peerInfo && peer.peerInfo.port) || peer.remotePort;
            return {
                dizhi: `${host}:${port}`,
                juese: peer.peerInfo && peer.peerInfo.juese,
                lianjieShijian: peer.peerInfo && peer.peerInfo.connectedAt
            };
        });
        res.send(linjuLieBiao);
    });

    // 连接新的 P2P 邻居节点（兼容 { host, port } 和 { peer: "127.0.0.1:2728" }）
    app.post('/addPeer', (req, res) => {
        const qingqiuTi = req.body || {};
        let mubiaoHost = qingqiuTi.host;
        let mubiaoPort = qingqiuTi.port;

        if (!mubiaoHost && typeof qingqiuTi.peer === 'string' && qingqiuTi.peer.includes(':')) {
            const [dizhi, duankou] = qingqiuTi.peer.split(':');
            mubiaoHost = dizhi;
            mubiaoPort = duankou;
        }

        const duankouShuzi = Number(mubiaoPort);
        if (!mubiaoHost || !Number.isInteger(duankouShuzi) || duankouShuzi <= 0) {
            res.status(400).send({ error: '请传入有效的 host 和 port (或 peer: "host:port")' });
            return;
        }

        try {
            p2p.connectToPeer(mubiaoHost, duankouShuzi);
            res.send({ message: `正在连接 ${mubiaoHost}:${duankouShuzi}` });
        } catch (err) {
            res.status(400).send({ error: err.message });
        }
    });

    // 主动向邻居请求同步区块链（用于本地账本异常时手动触发恢复）
    app.post('/sync', (req, res) => {
        const yifasong = p2p.syncWithPeers();
        if (!yifasong) {
            res.status(400).send({ error: '当前没有已连接的邻居节点，无法同步' });
            return;
        }
        res.send({ message: '已向邻居节点发送同步请求，请稍后刷新查看区块状态' });
    });

    // 账本防篡改安全检测：对当前节点最新业务块注入可控字段扰动，检验全链校验报警与 P2P 恢复
    app.post('/audit/tamper', (req, res) => {
        const jieguo = blockchain.moniCuangaiZuixinKuai();
        if (!jieguo.ok) {
            res.status(400).send({ error: jieguo.reason });
            return;
        }
        res.send(jieguo);
    });

    // 健康检查
    app.get('/health', (req, res) => {
        res.send({ ok: true, juese: jiedianJuese, shijianchuo: Date.now() });
    });

    const httpFuwu = app.listen(apiDuankou, () => {
        console.log('[NODE]', `[${jiedianJuese}] HTTP API 已启动: http://127.0.0.1:${apiDuankou}`);
    });

    return httpFuwu;
}

module.exports = { qidongJiedianFuwu };
