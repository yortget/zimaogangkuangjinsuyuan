/**
 * 联盟成员配置读取（节点启动用）
 * ------------------------------------------------------------------
 * 数据来源：contracts/keys/gongyaoBaimingdan.json（与链端验签共用同一份白名单）
 *   - 公钥用于校验交易签名与准入；
 *   - apiDizhi / p2pDuankou 用于节点监听与邻居发现。
 */
const { duquGongyaoBaimingdan } = require('./qianmingJiaoyan');

/** 成员公钥白名单（角色 -> 成员信息） */
function quChengyuanBiao() {
    const baimingdan = duquGongyaoBaimingdan() || {};
    const biao = {};
    for (const [juese, jilu] of Object.entries(baimingdan)) {
        biao[juese] = {
            gongyao: jilu.gongyao,
            qiyeId: jilu.qiyeId,
            qiyeMingcheng: jilu.qiyeMingcheng,
            mingcheng: jilu.mingcheng,
            yunxuHuanjie: jilu.yunxuHuanjie || []
        };
    }
    return biao;
}

/** 按角色取节点配置（api 端口 / p2p 端口） */
function quJiedianPeizhi(juese) {
    const baimingdan = duquGongyaoBaimingdan();
    if (!baimingdan || !baimingdan[juese]) {
        return null;
    }
    const jilu = baimingdan[juese];
    const apiDuankou = Number(new URL(jilu.apiDizhi).port);
    return {
        juese,
        mingcheng: jilu.mingcheng,
        qiyeId: jilu.qiyeId,
        qiyeMingcheng: jilu.qiyeMingcheng,
        apiDizhi: jilu.apiDizhi,
        p2pDuankou: jilu.p2pDuankou,
        apiDuankou,
        yunxuHuanjie: jilu.yunxuHuanjie || []
    };
}

/** 全部成员节点列表 */
function quQuanbuJiedian() {
    const baimingdan = duquGongyaoBaimingdan();
    if (!baimingdan) {
        return [];
    }
    return Object.keys(baimingdan)
        .map((juese) => quJiedianPeizhi(juese))
        .filter(Boolean);
}

/** 链协议参数（难度、出块间隔、单块最大交易数） */
function quXieyiCanshu() {
    return {
        gongzuoliangNandu: 3,
        zuidaJiaoyiShu: 50,
        chukuaijianGeMiao: 1
    };
}

module.exports = {
    quChengyuanBiao,
    quJiedianPeizhi,
    quQuanbuJiedian,
    quXieyiCanshu
};
