/**
 * 溯源查询与单据存证路由（含公开查询，无需登录）
 */
const express = require('express');
const { bixuDenglu, keXuanDenglu, xuyaoJuese } = require('../zhongjian/renzheng');
const yewu = require('../services/yewu');
const lian = require('../services/lianClient');

const router = express.Router();

// 溯源查询（公开：扫码即可验证）
router.get('/suyuan/:suyuanMa', keXuanDenglu, async (req, res, next) => {
    try {
        const jieguo = await yewu.chaxunSuyuan(req.params.suyuanMa, { yanzheng: true });
        if (!jieguo || !jieguo.shangpin) {
            res.status(404).json({ cuowu: `未找到溯源码 ${req.params.suyuanMa} 的链上记录` });
            return;
        }
        res.json(jieguo);
    } catch (err) {
        next(err);
    }
});

// 单笔交易 + Merkle 证明（上链凭证）
router.get('/suyuan/:suyuanMa/zhengju/:bianhao', keXuanDenglu, async (req, res, next) => {
    try {
        const jieguo = await lian.quJiaoyiZhengju(req.params.bianhao);
        if (!jieguo) {
            res.status(404).json({ cuowu: '交易不存在' });
            return;
        }
        res.json(jieguo);
    } catch (err) {
        next(err);
    }
});

// 存证列表
router.get('/cunzheng', bixuDenglu, (req, res, next) => {
    try {
        const liebiao = yewu.liebiaoCunzheng({ guanjianzi: req.query.guanjianzi || '' });
        res.json({ liebiao, zongshu: liebiao.length });
    } catch (err) {
        next(err);
    }
});

// 提交单据哈希存证
router.post('/cunzheng', bixuDenglu, async (req, res, next) => {
    try {
        const jieguo = await yewu.tijiaoCunzheng(req.yonghu, req.body || {});
        res.status(201).json({
            cunzheng: jieguo.cunzheng,
            kuai: { index: jieguo.kuai.index, hash: jieguo.kuai.hash, jiaoyiShu: jieguo.kuai.jiaoyiShu },
            shijianBianhao: jieguo.shijian.shijianBianhao
        });
    } catch (err) {
        next(err);
    }
});

// 存证验真（公开：比对文件哈希）
router.post('/cunzheng/yanzheng', async (req, res, next) => {
    try {
        const jieguo = await yewu.yanzhengCunzheng((req.body || {}).wenjianHash);
        res.json(jieguo);
    } catch (err) {
        next(err);
    }
});

module.exports = router;
