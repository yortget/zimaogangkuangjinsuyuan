/**
 * P2P 消息类型
 * ------------------------------------------------------------------
 * 在课堂基础协议（0~4）之上，联盟链增加了“交易广播/交易池同步”两类消息，
 * 使得任意节点都可以把新交易扩散到全网，出块节点再统一打包。
 */
const messageType = {
    REQUEST_LATEST_BLOCK: 0, // 请求最新的区块
    RECEIVE_LATEST_BLOCK: 1, // 响应最新的区块（把最新的区块发送给请求方）
    REQUEST_LATEST_BLOCKCHAIN: 2, // 请求整个区块链
    RECEIVE_LATEST_BLOCKCHAIN: 3, // 响应整个区块链（将整个区块链发送给请求方）
    HANDSHAKE: 4, // 握手消息，交换节点的监听端口/角色/高度
    BROADCAST_JIAOYI: 5, // 广播一笔已签名的新交易（进入交易池）
    REQUEST_JIAOYICHI: 6, // 请求对端交易池
    RECEIVE_JIAOYICHI: 7 // 响应交易池
};

module.exports = messageType;
