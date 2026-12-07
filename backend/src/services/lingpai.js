/**
 * 登录令牌（HMAC-SHA256 签名的轻量 JWT，避免引入额外依赖）
 */
const crypto = require('crypto');
const { lingpaiMiyao, lingpaiYouxiaoXiaoshi } = require('../peizhi');

function base64url(wenben) {
    return Buffer.from(wenben).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function jieBase64url(wenben) {
    const buchong = wenben.replace(/-/g, '+').replace(/_/g, '/');
    return Buffer.from(buchong, 'base64').toString('utf8');
}

function qianfa(yonghu) {
    const zaizhong = {
        uid: yonghu.id,
        zhanghao: yonghu.zhanghao,
        xingming: yonghu.xingming,
        juese: yonghu.juese,
        qiyeId: yonghu.qiyeId,
        daoqi: Date.now() + lingpaiYouxiaoXiaoshi * 3600 * 1000
    };
    const neirong = base64url(JSON.stringify(zaizhong));
    const qianming = base64url(crypto.createHmac('sha256', lingpaiMiyao).update(neirong).digest());
    return `${neirong}.${qianming}`;
}

function jiaoyan(lingpai) {
    if (!lingpai || !lingpai.includes('.')) {
        return null;
    }
    const [neirong, qianming] = lingpai.split('.');
    const zhongSuan = base64url(crypto.createHmac('sha256', lingpaiMiyao).update(neirong).digest());
    if (zhongSuan !== qianming) {
        return null;
    }
    try {
        const zaizhong = JSON.parse(jieBase64url(neirong));
        if (!zaizhong.daoqi || zaizhong.daoqi < Date.now()) {
            return null;
        }
        return zaizhong;
    } catch (err) {
        return null;
    }
}

module.exports = { qianfa, jiaoyan };
