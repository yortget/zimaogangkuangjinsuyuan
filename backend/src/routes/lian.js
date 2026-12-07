/**
 * 链上数据路由：联盟节点状态、区块浏览、统计看板、审计日志
 */
const express = require('express');
const { bixuDenglu, xuyaoJuese, keXuanDenglu } = require('../zhongjian/renzheng');
const lian = require('../services/lianClient');
const qianming = require('../services/qianming');
const rizhi = require('../services/rizhi');
const { chaxun } = require('../db/shujuku');

const router = express.Router();

// 联盟节点状态
router.get('/lian/jiedian', async (req, res, next) => {
    try {
        const jiedian = await lian.quJiedianZhuangtai();
        const gaodus = jiedian.filter((xiang) => xiang.zaixian).map((xiang) => Number(xiang.gaodu || 0));
        const hashes = jiedian.filter((xiang) => xiang.zaixian).map((xiang) => xiang.latestHash);
        res.json({
            lianmingcheng: '海南自贸港跨境商品溯源存证联盟链',
            jiedian,
            zaixianShu: jiedian.filter((xiang) => xiang.zaixian).length,
            zongshu: jiedian.length,
            gongshiGaodu: gaodus.length ? Math.max(...gaodus) : 0,
            qukuaiYizhi: new Set(hashes).size <= 1,
            xieyi: qianming.quXieyiCanshu(),
            jianchaShijian: new Date().toISOString()
        });
    } catch (err) {
        next(err);
    }
});

// 手动触发全网同步
router.post('/lian/tongbu', bixuDenglu, xuyaoJuese('jianguan', 'haiguan'), async (req, res, next) => {
    try {
        const jieguo = await lian.chufaTongbu();
        rizhi.jilu({
            zhanghao: req.yonghu.zhanghao,
            juese: req.yonghu.juese,
            dongzuo: '触发同步',
            xiangqing: jieguo,
            ip: req.ip
        });
        res.json({ jieguo });
    } catch (err) {
        next(err);
    }
});

// 安全检测：伪造身份直连链节点拦截验证（监管 / 海关）
router.post('/lian/yanlian/weizao', bixuDenglu, xuyaoJuese('jianguan', 'haiguan'), async (req, res, next) => {
    try {
        const miyao = qianming.duquMiyao();
        const chengyuan = qianming.quChengyuanBiao();
        const shijianBianhao = `SJ-AUDIT-FORGERY-${Date.now()}`;
        const fangzaoJiaoyi = qianming.qianmingShijian(
            {
                leixing: 'suyuan_huanjie',
                shijianBianhao,
                suyuanMa: 'FTP-2026-0001',
                shangpinBianma: 'SP-AUDIT-001',
                shangpinMingcheng: '越权冒充测试批次',
                guige: '900g/罐',
                pici: 'PC-AUDIT',
                yuanchandi: '未知',
                shuliang: 1,
                danwei: '罐',
                huanjie: 'haiguan_fangxing',
                huanjieMingcheng: '海关查验放行',
                caozuoJuese: 'haiguan',
                gongyao: miyao.wuliu.gongyao,
                qiyeId: miyao.wuliu.qiyeId,
                qiyeMingcheng: (chengyuan.wuliu || {}).qiyeMingcheng || '',
                didian: '海口综合保税区查验场',
                danzhengMingcheng: '',
                danzhengHash: '',
                beizhu: '身份白名单防伪造安全验证',
                shuzi: { fangxingHao: 'HG-FAKE-000' },
                shijianchuo: Date.now()
            },
            miyao.wuliu.siyao
        );

        const mubiao = lian.quJiedian('haiguan') || lian.quJiedianLiebiao()[0];
        const xiangying = await fetch(`${mubiao.apiDizhi}/mineBlock`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ data: fangzaoJiaoyi }),
            signal: AbortSignal.timeout(8000)
        });
        const neirong = await xiangying.json().catch(() => ({}));
        const jieguo = {
            blocked: xiangying.status === 403 || xiangying.status === 400,
            httpStatus: xiangying.status,
            nodeRole: mubiao.juese,
            nodeApi: mubiao.apiDizhi,
            eventId: shijianBianhao,
            claimedRole: 'haiguan',
            actualSignerRole: 'wuliu',
            submittedPubKey: miyao.wuliu.gongyao,
            whitelistPubKey: (chengyuan.haiguan || {}).gongyao || '',
            reason: neirong.error || '节点已拦截',
            checkedAt: new Date().toISOString()
        };

        rizhi.jilu({
            zhanghao: req.yonghu.zhanghao,
            juese: req.yonghu.juese,
            dongzuo: '伪造拦截检测',
            xiangqing: { node: mubiao.juese, status: jieguo.httpStatus, blocked: jieguo.blocked },
            ip: req.ip
        });
        res.json(jieguo);
    } catch (err) {
        next(err);
    }
});

// 安全检测：单节点账本防篡改扰动测试（监管 / 海关，可通过全网同步立即自愈）
router.post('/lian/yanlian/cuangai', bixuDenglu, xuyaoJuese('jianguan', 'haiguan'), async (req, res, next) => {
    try {
        const juese = (req.body && req.body.juese) || 'gongyingshang';
        const jieguo = await lian.cuangaiJiedian(juese);
        rizhi.jilu({
            zhanghao: req.yonghu.zhanghao,
            juese: req.yonghu.juese,
            dongzuo: '防篡改自检',
            xiangqing: { juese, blockIndex: jieguo.blockIndex, valid: jieguo.validation && jieguo.validation.valid },
            ip: req.ip
        });
        res.json(jieguo);
    } catch (err) {
        next(err);
    }
});

// 区块列表（区块头 + 分页）
router.get('/lian/qukuai', async (req, res, next) => {
    try {
        const tous = await lian.quKuaiTou();
        const ye = Math.max(Number(req.query.ye) || 1, 1);
        const meiye = Math.min(Math.max(Number(req.query.meiye) || 10, 1), 50);
        const daoxu = tous.slice().sort((a, b) => b.index - a.index);
        const qishi = (ye - 1) * meiye;
        res.json({
            liebiao: daoxu.slice(qishi, qishi + meiye),
            zongshu: tous.length,
            ye,
            meiye,
            zongye: Math.max(Math.ceil(tous.length / meiye), 1)
        });
    } catch (err) {
        next(err);
    }
});

// 区块详情（含每笔交易的 Merkle 证明）
router.get('/lian/qukuai/:index', async (req, res, next) => {
    try {
        const qukuai = await lian.quKuai(req.params.index);
        if (!qukuai) {
            res.status(404).json({ cuowu: '区块不存在' });
            return;
        }
        const jiaoyi = [];
        for (let i = 0; i < (qukuai.jiaoyi || []).length; i++) {
            const xiang = qukuai.jiaoyi[i];
            const zhengjuJieguo = await lian.quJiaoyiZhengju(xiang.shijianBianhao);
            // /api/jiaoyi/:bianhao 返回 { jiaoyi, zhengju: { yeziHash, merkleGen, zhengju: [...], keyaozheng } }
            const zhengju = zhengjuJieguo && zhengjuJieguo.zhengju ? zhengjuJieguo.zhengju : null;
            jiaoyi.push({
                ...xiang,
                qianmingYouxiao: qianming.jiaoyanJiaoyiQianming(xiang) === null,
                merkleZhengju: zhengju ? zhengju.zhengju || [] : [],
                merkleGen: zhengju ? zhengju.merkleGen : qukuai.merkleGen,
                merkleKeyaozheng: zhengju ? Boolean(zhengju.keyaozheng) : false
            });
        }
        res.json({ qukuai: { ...qukuai, jiaoyi }, jiaoyi });
    } catch (err) {
        next(err);
    }
});

// 数据看板统计
router.get('/lian/tongji', async (req, res, next) => {
    try {
        const jiedian = await lian.quJiedianZhuangtai();
        let qukuai = [];
        let lianCuowu = null;
        try {
            qukuai = await lian.quQuanbuKuai();
        } catch (err) {
            // 链节点全部离线时仍然返回节点状态，前端可以提示“链端不可用”而不是整页报错
            lianCuowu = err.message;
        }
        const jiaoyiLiebiao = [];
        for (const kuai of qukuai) {
            for (const jiaoyi of kuai.jiaoyi || []) {
                jiaoyiLiebiao.push({ ...jiaoyi, kuaimaIndex: kuai.index, kuaimaHash: kuai.hash, kuaimaShijian: kuai.timestamp });
            }
        }
        const suyuanJiaoyi = jiaoyiLiebiao.filter((xiang) => xiang.leixing === 'suyuan_huanjie');
        const cunzhengJiaoyi = jiaoyiLiebiao.filter((xiang) => xiang.leixing === 'wenjian_cunzheng');

        const huanjieFenbu = qianming.HUANJIE_DINGYI.map((huanjie) => ({
            daiMa: huanjie.daiMa,
            mingcheng: huanjie.mingcheng,
            shu: suyuanJiaoyi.filter((xiang) => xiang.huanjie === huanjie.daiMa).length
        }));

        const jueseBiao = {};
        for (const jiaoyi of jiaoyiLiebiao) {
            jueseBiao[jiaoyi.caozuoJuese] = (jueseBiao[jiaoyi.caozuoJuese] || 0) + 1;
        }
        const chengyuanBiao = qianming.quChengyuanBiao();
        const jueseFenbu = Object.keys(jueseBiao).map((juese) => ({
            juese,
            mingcheng: (chengyuanBiao[juese] || {}).mingcheng || juese,
            shu: jueseBiao[juese]
        }));

        // 最近 7 天每天的上链交易数
        const meiri = [];
        for (let tian = 6; tian >= 0; tian--) {
            const kaishi = new Date();
            kaishi.setHours(0, 0, 0, 0);
            kaishi.setDate(kaishi.getDate() - tian);
            const jieshu = new Date(kaishi);
            jieshu.setDate(jieshu.getDate() + 1);
            meiri.push({
                riqi: `${kaishi.getMonth() + 1}/${kaishi.getDate()}`,
                shu: jiaoyiLiebiao.filter(
                    (xiang) => Number(xiang.shijianchuo) >= kaishi.getTime() && Number(xiang.shijianchuo) < jieshu.getTime()
                ).length
            });
        }

        const suyuanJihe = new Set(suyuanJiaoyi.map((xiang) => xiang.suyuanMa));
        res.json({
            lianKeYong: !lianCuowu,
            lianCuowu,
            gaodu: Math.max(qukuai.length - 1, 0),
            qukuaiShu: qukuai.length,
            jiaoyiShu: jiaoyiLiebiao.length,
            suyuanShu: suyuanJihe.size,
            cunzhengShu: cunzhengJiaoyi.length,
            huanjieFenbu,
            jueseFenbu,
            meiri,
            zuijinKuai: qukuai
                .slice(-6)
                .reverse()
                .map((xiang) => ({
                    index: xiang.index,
                    hash: xiang.hash,
                    timestamp: xiang.timestamp,
                    jiaoyiShu: xiang.jiaoyiShu,
                    chukuaijuese: xiang.chukuaijuese,
                    merkleGen: xiang.merkleGen
                })),
            jiedian: jiedian.map((xiang) => ({
                juese: xiang.juese,
                mingcheng: xiang.mingcheng,
                zaixian: xiang.zaixian,
                gaodu: xiang.gaodu,
                peerCount: xiang.peerCount,
                valid: xiang.valid,
                latestHash: xiang.latestHash
            })),
            qukuaiYizhi: new Set(jiedian.filter((xiang) => xiang.zaixian).map((xiang) => xiang.latestHash)).size <= 1,
            gongshiGaodu: Math.max(...jiedian.filter((xiang) => xiang.zaixian).map((xiang) => Number(xiang.gaodu || 0)), 0)
        });
    } catch (err) {
        next(err);
    }
});

// 审计日志（仅监管/海关）
router.get('/lian/rizhi', bixuDenglu, xuyaoJuese('jianguan', 'haiguan'), (req, res, next) => {
    try {
        const liebiao = rizhi.chaxunRizhi({ xianzhi: Math.min(Number(req.query.xianzhi) || 100, 300) });
        res.json({ liebiao, zongshu: liebiao.length });
    } catch (err) {
        next(err);
    }
});

// 商品环节时间轴（公开，供溯源页使用）
router.get('/lian/huanjie', (req, res) => {
    res.json({ liebiao: qianming.HUANJIE_DINGYI });
});

module.exports = router;
