/**
 * 认证与用户信息路由
 */
const express = require('express');
const { chaxunYi } = require('../db/shujuku');
const { jiaoyanMima } = require('../db/shujuku');
const { qianfa } = require('../services/lingpai');
const { bixuDenglu } = require('../zhongjian/renzheng');
const rizhi = require('../services/rizhi');
const qianming = require('../services/qianming');

const router = express.Router();

// 登录
router.post('/denglu', (req, res, next) => {
    try {
        const { zhanghao, mima } = req.body || {};
        if (!zhanghao || !mima) {
            res.status(400).json({ cuowu: '请输入账号和密码' });
            return;
        }
        const yonghu = chaxunYi('SELECT * FROM yonghu WHERE zhanghao = ?', [String(zhanghao).trim()]);
        if (!yonghu || !jiaoyanMima(mima, yonghu.mimaZhaiyao)) {
            rizhi.jilu({ zhanghao, dongzuo: '登录失败', xiangqing: '账号或密码错误', ip: req.ip });
            res.status(401).json({ cuowu: '账号或密码错误' });
            return;
        }
        if (yonghu.zhuangtai !== 'zhengchang') {
            res.status(403).json({ cuowu: '账号已停用' });
            return;
        }
        const qiye = chaxunYi('SELECT * FROM qiye WHERE id = ?', [yonghu.qiyeId]) || {};
        rizhi.jilu({ zhanghao: yonghu.zhanghao, juese: yonghu.juese, dongzuo: '登录成功', ip: req.ip });

        res.json({
            lingpai: qianfa(yonghu),
            yonghu: {
                id: yonghu.id,
                zhanghao: yonghu.zhanghao,
                xingming: yonghu.xingming,
                juese: yonghu.juese,
                qiyeId: yonghu.qiyeId,
                qiyeMingcheng: qiye.mingcheng || '',
                jueseMingcheng: (qianming.quChengyuanBiao()[yonghu.juese] || {}).mingcheng || yonghu.juese
            }
        });
    } catch (err) {
        next(err);
    }
});

// 当前登录用户与可用环节
router.get('/wo', bixuDenglu, (req, res) => {
    const qiye = chaxunYi('SELECT * FROM qiye WHERE id = ?', [req.yonghu.qiyeId]) || {};
    const chengyuan = qianming.quChengyuanBiao()[req.yonghu.juese] || {};
    res.json({
        yonghu: {
            ...req.yonghu,
            qiyeMingcheng: qiye.mingcheng || chengyuan.qiyeMingcheng || '',
            jueseMingcheng: chengyuan.mingcheng || req.yonghu.juese
        },
        yunxuHuanjie: chengyuan.yunxuHuanjie || [],
        quanbuHuanjie: qianming.HUANJIE_DINGYI
    });
});

module.exports = router;
