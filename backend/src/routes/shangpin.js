/**
 * 商品与环节路由（供应商/物流/海关/监管）
 */
const express = require('express');
const { bixuDenglu, xuyaoJuese } = require('../zhongjian/renzheng');
const yewu = require('../services/yewu');
const { chaxun } = require('../db/shujuku');
const qianming = require('../services/qianming');

const router = express.Router();

// 商品列表
router.get('/shangpin', bixuDenglu, (req, res, next) => {
    try {
        const xianzhi = Math.min(Math.max(Number(req.query.xianzhi) || 200, 1), 500);
        const liebiao = yewu.liebiaoShangpin({
            guanjianzi: req.query.guanjianzi || '',
            zhuangtai: req.query.zhuangtai || '',
            juese: req.yonghu.juese,
            qiyeId: req.yonghu.qiyeId,
            xianzhi
        });
        res.json({ liebiao, zongshu: liebiao.length });
    } catch (err) {
        next(err);
    }
});

// 商品详情（含下一环节提示）
router.get('/shangpin/:suyuanMa', bixuDenglu, (req, res, next) => {
    try {
        const shangpin = yewu.quShangpin(req.params.suyuanMa);
        if (!shangpin) {
            res.status(404).json({ cuowu: '商品不存在' });
            return;
        }
        const zhuangtai = yewu.jisuanZhuangtai(Number(shangpin.jindu || 0));
        res.json({ shangpin: { ...shangpin, ...zhuangtai } });
    } catch (err) {
        next(err);
    }
});

// 供应商创建商品并完成海外采购备案上链
router.post('/shangpin', bixuDenglu, xuyaoJuese('gongyingshang'), async (req, res, next) => {
    try {
        const jieguo = await yewu.chuangjianShangpin(req.yonghu, req.body || {});
        res.status(201).json({
            shangpin: jieguo.shangpin,
            kuai: { index: jieguo.kuai.index, hash: jieguo.kuai.hash, jiaoyiShu: jieguo.kuai.jiaoyiShu, shijianchuo: jieguo.kuai.timestamp },
            shijianBianhao: jieguo.shijian.shijianBianhao
        });
    } catch (err) {
        next(err);
    }
});

// 当前角色的最近上链事件
router.get('/shijian', bixuDenglu, (req, res, next) => {
    try {
        const xianzhi = Math.min(Number(req.query.xianzhi) || 50, 200);
        const canshu = [];
        let sql = `SELECT * FROM shijian`;
        if (req.query.juese) {
            sql += ' WHERE caozuoJuese = ?';
            canshu.push(req.query.juese);
        }
        sql += ' ORDER BY kuaiIndex DESC, shijianchuo DESC LIMIT ?';
        canshu.push(xianzhi);
        const liebiao = chaxun(sql, canshu).map((hang) => ({
            ...hang,
            jiaoyi: hang.jiaoyiJson ? JSON.parse(hang.jiaoyiJson) : null,
            jiaoyiJson: undefined
        }));
        res.json({ liebiao, zongshu: liebiao.length });
    } catch (err) {
        next(err);
    }
});

// 提交一个流转环节
router.post('/shijian', bixuDenglu, async (req, res, next) => {
    try {
        const jieguo = await yewu.tijiaoHuanjie(req.yonghu, req.body || {});
        res.status(201).json({
            shangpin: jieguo.shangpin,
            kuai: { index: jieguo.kuai.index, hash: jieguo.kuai.hash, jiaoyiShu: jieguo.kuai.jiaoyiShu, shijianchuo: jieguo.kuai.timestamp },
            shijianBianhao: jieguo.shijian.shijianBianhao,
            xinzhuangtai: jieguo.xinzhuangtai
        });
    } catch (err) {
        next(err);
    }
});

// 环节与权限元数据（前端动态表单）
router.get('/huanjie', bixuDenglu, (req, res) => {
    const chengyuanBiao = qianming.quChengyuanBiao();
    res.json({
        liebiao: qianming.HUANJIE_DINGYI,
        chengyuan: chengyuanBiao,
        woYunxu: (chengyuanBiao[req.yonghu.juese] || {}).yunxuHuanjie || []
    });
});

module.exports = router;
