const messageType = require('./messages-type');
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

class Messages {
    // 请求最新区块的消息函数
    static getLatestBlock() {
        return {
            type: REQUEST_LATEST_BLOCK
        };
    }

    // 响应最新区块的消息函数（把最新的区块发送给请求方）
    static sendLatestBlock(block) {
        return {
            type: RECEIVE_LATEST_BLOCK,
            data: block
        };
    }

    // 请求整个区块链的消息函数
    static getBlockchain() {
        return {
            type: REQUEST_LATEST_BLOCKCHAIN
        };
    }

    // 响应整个区块链的消息函数
    static sendBlockchain(blockchain) {
        return {
            type: RECEIVE_LATEST_BLOCKCHAIN,
            data: blockchain
        };
    }

    // 发送握手消息，包含本节点的监听端口、角色与当前高度
    static sendHandshake(port, juese, gaodu) {
        return {
            type: HANDSHAKE,
            data: { port, juese, gaodu }
        };
    }

    // 广播一笔新交易
    static sendJiaoyi(jiaoyi) {
        return {
            type: BROADCAST_JIAOYI,
            data: jiaoyi
        };
    }

    // 请求对端交易池
    static getJiaoyiChi() {
        return {
            type: REQUEST_JIAOYICHI
        };
    }

    // 响应交易池
    static sendJiaoyiChi(jiaoyiChi) {
        return {
            type: RECEIVE_JIAOYICHI,
            data: jiaoyiChi
        };
    }
}

module.exports = Messages;
