const net = require('net'); // 引入 Node.js 的网络模块，用于创建 TCP 连接
const messageType = require('./messages-type.js'); // 引入消息类型
const Messages = require('./messages.js'); // 引入消息模块
const {
    REQUEST_LATEST_BLOCK,
    RECEIVE_LATEST_BLOCK,
    REQUEST_LATEST_BLOCKCHAIN,
    RECEIVE_LATEST_BLOCKCHAIN,
    HANDSHAKE,
    BROADCAST_JIAOYI,
    REQUEST_JIAOYICHI,
    RECEIVE_JIAOYICHI
} = messageType;

/**
 * P2P 网络层
 * ------------------------------------------------------------------
 * 基于 TCP + 换行分隔的 JSON（NDJSON）实现节点互通，负责：
 *   1. 握手：交换监听端口、角色与当前高度，便于邻居互相识别；
 *   2. 区块广播与最长链同步；
 *   3. 交易广播（交易池扩散）与交易池同步；
 *   4. 本地账本被篡改后的整链恢复请求。
 */
class PeerToPeer {
    /**
     * @param {Blockchain} blockchain 区块链实例
     * @param {object} xuanxiang { jiedianJuese, chukuaijianGeMiao, rizhi }
     */
    constructor(blockchain, xuanxiang = {}) {
        this.peers = []; // 存储已连接的节点
        this.blockchain = blockchain; // 引用区块链实例
        this.serverPort = null; // 存储本节点的监听端口
        this.server = null; // 存储 TCP 服务实例
        this.jiedianJuese = xuanxiang.jiedianJuese || 'weizhi';
        this.chukuaijianGeMiao = xuanxiang.chukuaijianGeMiao || 1;
        this.chukuDingshi = null;
        this.rizhi = xuanxiang.rizhi || ((...can) => console.log(...can));
    }

    // 启动服务器监听指定端口
    startServer(port) {
        this.serverPort = port;
        this.server = net
            .createServer((socket) => {
                this.initConnection(socket);
            })
            .listen(port, () => {
                console.log('[P2P]', `P2P 服务已启动，监听端口: ${port}`);
            });
        return this.server;
    }

    // 连接到指定的对等节点
    // @param {boolean} jingmo 静默模式：自动补齐连接时失败不打印错误
    connectToPeer(host, port, jingmo = false) {
        const mubiaoDuankou = Number(port);
        if (!host || !Number.isInteger(mubiaoDuankou) || mubiaoDuankou <= 0) {
            throw new Error('无效的节点地址或端口');
        }

        // 避免重复连接到同一个目标节点
        const yijingLianjie = this.peers.find((peer) => {
            return peer.peerInfo && peer.peerInfo.host === host && Number(peer.peerInfo.port) === mubiaoDuankou;
        });
        if (yijingLianjie) {
            if (!jingmo) {
                console.log('----------', `节点 ${host}:${mubiaoDuankou} 已连接，跳过重复连接`);
            }
            return;
        }
        const socket = net.connect(mubiaoDuankou, host, () => {
            console.log('==========', `已连接到邻居节点 ${host}:${mubiaoDuankou}`);
            socket.targetHost = host;
            socket.targetPort = mubiaoDuankou;
            this.initConnection(socket);
        });

        socket.on('error', (err) => {
            if (!jingmo) {
                console.log('=-=-=-=-=-=', `连接邻居节点 ${host}:${mubiaoDuankou} 失败:`, err.message);
            }
        });
    }

    // 关闭所有连接
    closeConnection() {
        this.peers.forEach((peer) => {
            try {
                peer.end();
            } catch (err) {
                console.log('=-=-=-=-=-=', `关闭连接出错: ${err.message}`);
            }
        });
        this.peers = [];
        console.log('----------', '所有 P2P 连接已关闭');
    }

    // 广播最新区块
    broadcastLatest() {
        this.broadcast(Messages.sendLatestBlock(this.blockchain.latestBlock));
    }

    // 广播一笔新交易（交易池扩散）
    broadcastJiaoyi(jiaoyi) {
        this.broadcast(Messages.sendJiaoyi(jiaoyi));
    }

    // 主动向已连接节点请求同步（本地链异常时直接请求整链，正常时请求最新块对比）
    syncWithPeers() {
        if (this.peers.length === 0) {
            return false;
        }
        if (!this.blockchain.isValidChain()) {
            this.broadcast(Messages.getBlockchain());
        } else {
            this.broadcast(Messages.getLatestBlock());
        }
        return true;
    }

    // 向所有连接的节点广播消息
    broadcast(message) {
        this.peers.forEach((peer) => {
            this.write(peer, message);
        });
    }

    // 向指定节点发送消息，使用换行符作为消息边界（NDJSON）
    write(peer, message) {
        if (!peer || peer.destroyed || !peer.writable) {
            return;
        }
        peer.write(JSON.stringify(message) + '\n');
    }

    // 初始化新连接
    initConnection(connection) {
        const yicunzai = this.peers.find((peer) => {
            return peer.remoteAddress === connection.remoteAddress && peer.remotePort === connection.remotePort;
        });
        if (yicunzai) {
            return;
        }

        connection.peerInfo = {
            host: connection.targetHost || connection.remoteAddress,
            port: connection.targetPort || connection.remotePort,
            connectedAt: new Date()
        };

        this.peers.push(connection);
        this.initMessageHandler(connection);
        this.initErrorHandler(connection);

        // 如果本节点已经启动了服务器，发送握手消息告知对方自己的端口/角色/高度
        if (this.serverPort) {
            this.write(
                connection,
                Messages.sendHandshake(this.serverPort, this.jiedianJuese, this.blockchain.blockchain.length - 1)
            );
        }

        this.write(connection, Messages.getLatestBlock());
        // 连接建立后互相同步交易池，避免离线期间的交易丢失
        this.write(connection, Messages.getJiaoyiChi());
    }

    // 初始化消息处理器（按换行符拆包）
    initMessageHandler(connection) {
        let huancun = ''; // 用于处理 TCP 粘包的数据缓冲区
        connection.on('data', (shuju) => {
            huancun += shuju.toString('utf8');
            const xiaoxiLiebiao = huancun.split('\n');
            // 最后一项可能是不完整的半包，留回缓冲区等待下一次数据
            huancun = xiaoxiLiebiao.pop();

            for (let i = 0; i < xiaoxiLiebiao.length; i++) {
                const hangWenben = xiaoxiLiebiao[i].trim();
                if (!hangWenben) {
                    continue;
                }
                try {
                    const xiaoxi = JSON.parse(hangWenben);
                    this.handleMessage(connection, xiaoxi);
                } catch (err) {
                    console.log('=-=-=-=-=-=', '解析 P2P 消息失败:', err.message);
                }
            }
        });
    }

    // 初始化错误与断开处理器
    initErrorHandler(connection) {
        connection.on('error', (err) => {
            console.log('=-=-=-=-=-=', `P2P 连接异常: ${err.message}`);
            this.peers = this.peers.filter((peer) => peer !== connection);
        });

        connection.on('close', () => {
            const jiedianBiaoshi = `${(connection.peerInfo && connection.peerInfo.host) || connection.remoteAddress}:${
                (connection.peerInfo && connection.peerInfo.port) || connection.remotePort
            }`;
            console.log('----------', `P2P 连接断开: ${jiedianBiaoshi}`);
            this.peers = this.peers.filter((peer) => peer !== connection);
        });
    }

    // 处理接收到的消息
    handleMessage(peer, message) {
        switch (message.type) {
            case HANDSHAKE:
                if (message.data && message.data.port) {
                    peer.peerInfo.port = message.data.port;
                    peer.peerInfo.juese = message.data.juese;
                    console.log(
                        '==========',
                        `收到握手信息：${message.data.juese || '未知角色'} 端口=${message.data.port} 高度=${message.data.gaodu}`
                    );
                    // 同一角色只保留一条连接（两个节点互相主动连接会产生重复链路）
                    this.quchuChongfuLianlu(peer);
                }
                break;
            case REQUEST_LATEST_BLOCK:
                this.write(peer, Messages.sendLatestBlock(this.blockchain.latestBlock));
                break;
            case REQUEST_LATEST_BLOCKCHAIN:
                this.write(peer, Messages.sendBlockchain(this.blockchain.get()));
                break;
            case RECEIVE_LATEST_BLOCK:
                this.handleReceivedLatestBlock(message, peer);
                break;
            case RECEIVE_LATEST_BLOCKCHAIN:
                this.handleReceivedBlockchain(message);
                break;
            case BROADCAST_JIAOYI:
                this.handleReceivedJiaoyi(message.data, peer);
                break;
            case REQUEST_JIAOYICHI:
                this.write(peer, Messages.sendJiaoyiChi(this.blockchain.quJiaoyiChi()));
                break;
            case RECEIVE_JIAOYICHI:
                this.handleReceivedJiaoyiChi(message.data, peer);
                break;
            default:
                console.log('=-=-=-=-=-=', '收到未知消息类型:', message.type);
        }
    }

    // 同一角色只保留一条连接：由 P2P 端口较小的一方发起，双方规则对称
    quchuChongfuLianlu(peer) {
        if (!peer.peerInfo || !peer.peerInfo.juese) {
            return;
        }
        const tongjuese = this.peers.filter(
            (xiang) => xiang !== peer && xiang.peerInfo && xiang.peerInfo.juese === peer.peerInfo.juese
        );
        if (tongjuese.length === 0) {
            return;
        }

        const benjiDuankou = Number(this.serverPort) || 0;
        const duifangDuankou = Number(peer.peerInfo.port) || 0;
        // 本节点端口更小 → 保留“我主动发起”的那条；否则保留“对方发起”的那条
        const xuyaoZhudong = benjiDuankou < duifangDuankou;
        const shifouZhudong = Boolean(peer.targetHost);

        if (shifouZhudong !== xuyaoZhudong) {
            // 当前这条不是应该保留的方向，主动关闭
            try {
                peer.end();
            } catch (err) {
                console.log('=-=-=-=-=-=', '关闭重复连接失败:', err.message);
            }
            return;
        }

        for (const chongfu of tongjuese) {
            try {
                chongfu.end();
            } catch (err) {
                console.log('=-=-=-=-=-=', '关闭重复连接失败:', err.message);
            }
        }
        console.log('----------', `已合并与角色 ${peer.peerInfo.juese} 的重复连接`);
    }

    // 处理接收到的最新区块
    handleReceivedLatestBlock(message, peer) {
        const chuanruQukuai = message.data;
        const bendiZuixinQukuai = this.blockchain.latestBlock;
        if (!chuanruQukuai) {
            return;
        }

        const bendiLianYouxiao = this.blockchain.isValidChain();

        // 若本地链已被篡改失效，直接向邻居请求整条合法链进行纠偏恢复
        if (!bendiLianYouxiao) {
            console.log('----------', '检测到本地账本异常，向邻居请求整条区块链恢复');
            this.write(peer, Messages.getBlockchain());
            return;
        }

        // 本地链有效且对方最新块与本地完全一致时直接忽略
        if (chuanruQukuai.hash === bendiZuixinQukuai.hash) {
            return;
        }

        // 刚好可接在本地链末尾
        if (bendiZuixinQukuai.hash === chuanruQukuai.previousHash && chuanruQukuai.index === bendiZuixinQukuai.index + 1) {
            try {
                this.blockchain.addBlock(chuanruQukuai);
                return;
            } catch (err) {
                console.log('=-=-=-=-=-=', '同步追加区块失败:', err.message);
            }
        }

        // 对方链更长，或同高度但哈希不同（分叉或本地账本异常），请求整条链对比
        // 同一个“对比目标”只请求一次，避免两端反复拉整链刷日志
        if (chuanruQukuai.index >= bendiZuixinQukuai.index) {
            const qingqiuBiaoshi = `${chuanruQukuai.index}:${chuanruQukuai.hash}`;
            if (peer.zuiHouQingQiuBiaoshi === qingqiuBiaoshi) {
                return;
            }
            peer.zuiHouQingQiuBiaoshi = qingqiuBiaoshi;
            console.log('----------', '检测到链状态差异，向邻居请求整条区块链同步');
            this.write(peer, Messages.getBlockchain());
        }
    }

    // 处理接收到的整个区块链
    handleReceivedBlockchain(message) {
        const chuanruLian = message.data;
        if (!Array.isArray(chuanruLian) || chuanruLian.length === 0) {
            return;
        }

        try {
            const shifouTihuan = this.blockchain.replaceChain(chuanruLian);
            if (!shifouTihuan) {
                console.log('----------', '收到的区块链不比本地更长，保持当前链不变');
            }
        } catch (err) {
            console.log('=-=-=-=-=-=', '拒绝无效的外部区块链:', err.message);
        }
    }

    // 处理邻居广播来的交易
    handleReceivedJiaoyi(jiaoyi, peer) {
        if (!jiaoyi || !jiaoyi.shijianBianhao) {
            return;
        }
        const jieguo = this.blockchain.jiaoyiRuChi(jiaoyi);
        if (jieguo.ok) {
            console.log('+++++++++++', `已接收邻居交易 ${jiaoyi.shijianBianhao}（${jiaoyi.suyuanMa || '存证'} / ${jiaoyi.huanjie || 'cunzheng'}）`);
            // 继续向其它邻居扩散（一跳转发），已在交易池中的交易不会重复入池
            this.peers.forEach((qita) => {
                if (qita !== peer) {
                    this.write(qita, Messages.sendJiaoyi(jiaoyi));
                }
            });
        } else if (!/已在交易池/.test(jieguo.reason || '')) {
            console.log('=-=-=-=-=-=', `拒绝邻居交易 ${jiaoyi.shijianBianhao}: ${jieguo.reason}`);
        }
    }

    // 处理邻居返回的交易池
    handleReceivedJiaoyiChi(jiaoyiChi) {
        if (!Array.isArray(jiaoyiChi)) {
            return;
        }
        let jieshou = 0;
        for (const jiaoyi of jiaoyiChi) {
            const jieguo = this.blockchain.jiaoyiRuChi(jiaoyi);
            if (jieguo.ok) {
                jieshou += 1;
            }
        }
        if (jieshou > 0) {
            console.log('+++++++++++', `从邻居同步了 ${jieshou} 笔待上链交易`);
        }
    }

    /**
     * 受理一笔来自业务后端的交易：入池 → 广播 → 延迟打包出块
     * 出块节点就是受理该交易的节点，避免多节点同时出块造成分叉
     */
    shouliJiaoyi(jiaoyi) {
        const jieguo = this.blockchain.jiaoyiRuChi(jiaoyi);
        if (!jieguo.ok) {
            return jieguo;
        }
        this.broadcastJiaoyi(jiaoyi);
        this.anpaiChuku();
        return { ok: true };
    }

    // 安排出块（合并 1 秒内的多笔交易，减少空块）
    anpaiChuku() {
        if (this.chukuDingshi) {
            return;
        }
        this.chukuDingshi = setTimeout(() => {
            this.chukuDingshi = null;
            this.chuku();
        }, Math.max(200, this.chukuaijianGeMiao * 1000));
    }

    // 执行出块并广播最新区块
    chuku() {
        if (this.blockchain.quJiaoyiChi().length === 0) {
            return null;
        }
        let xinQukuai = null;
        try {
            xinQukuai = this.blockchain.chuku(this.jiedianJuese);
        } catch (err) {
            console.log('=-=-=-=-=-=', '挖矿出块失败:', err.message);
            return null;
        }
        if (xinQukuai) {
            console.log('+++++++++++', `[${this.jiedianJuese}] 挖矿出块并广播 #${xinQukuai.index}`);
            this.broadcastLatest();
        }
        // 交易池里还有剩余交易（例如超过单块上限）则继续安排出块
        if (this.blockchain.quJiaoyiChi().length > 0) {
            this.anpaiChuku();
        }
        return xinQukuai;
    }
}

module.exports = PeerToPeer;
