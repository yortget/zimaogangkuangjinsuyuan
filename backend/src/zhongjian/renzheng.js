/**
 * 认证中间件
 */
const { jiaoyan } = require('../services/lingpai');
const { chaxunYi } = require('../db/shujuku');

function quLingpai(req) {
    const tou = req.headers.authorization || '';
    if (tou.startsWith('Bearer ')) {
        return tou.slice(7);
    }
    return null;
}

/** 必须登录 */
function bixuDenglu(req, res, next) {
    const zaizhong = jiaoyan(quLingpai(req));
    if (!zaizhong) {
        res.status(401).json({ cuowu: '登录已失效，请重新登录' });
        return;
    }
    const yonghu = chaxunYi('SELECT * FROM yonghu WHERE id = ?', [zaizhong.uid]);
    if (!yonghu || yonghu.zhuangtai !== 'zhengchang') {
        res.status(401).json({ cuowu: '账号不存在或已停用' });
        return;
    }
    req.yonghu = {
        id: yonghu.id,
        zhanghao: yonghu.zhanghao,
        xingming: yonghu.xingming,
        juese: yonghu.juese,
        qiyeId: yonghu.qiyeId
    };
    next();
}

/** 可选登录（公开页也能拿到登录态） */
function keXuanDenglu(req, res, next) {
    const zaizhong = jiaoyan(quLingpai(req));
    if (zaizhong) {
        const yonghu = chaxunYi('SELECT * FROM yonghu WHERE id = ?', [zaizhong.uid]);
        if (yonghu) {
            req.yonghu = {
                id: yonghu.id,
                zhanghao: yonghu.zhanghao,
                xingming: yonghu.xingming,
                juese: yonghu.juese,
                qiyeId: yonghu.qiyeId
            };
        }
    }
    next();
}

/** 限定角色 */
function xuyaoJuese(...jueseLiebiao) {
    return (req, res, next) => {
        if (!req.yonghu) {
            res.status(401).json({ cuowu: '请先登录' });
            return;
        }
        if (!jueseLiebiao.includes(req.yonghu.juese)) {
            res.status(403).json({ cuowu: `当前角色（${req.yonghu.juese}）无权执行该操作` });
            return;
        }
        next();
    };
}

module.exports = { bixuDenglu, keXuanDenglu, xuyaoJuese, quLingpai };
