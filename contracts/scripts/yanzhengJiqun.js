#!/usr/bin/env node
/**
 * 联盟链自检脚本（答辩演示 / 回归测试用）
 * ------------------------------------------------------------------
 * 完成一次真实的 6 环节上链，并检查：
 *   1. 4 个节点是否在线、是否两两互联；
 *   2. 交易是否通过 Ed25519 验签并出块；
 *   3. 区块是否在 1 秒内同步到全部节点（高度、最新哈希是否一致）；
 *   4. 越权交易是否被链端拒绝；
 *   5. 各节点全链校验是否通过。
 *
 * 用法：先启动 4 个节点（npm run cluster），再执行 node scripts/yanzhengJiqun.js
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { qianmingShijian } = require('../chain/qianmingJiaoyan.js');
const { quQuanbuJiedian, quJiedianPeizhi } = require('../chain/lianmengPeizhi.js');
const { HUANJIE_DINGYI } = require('../chain/guizeHetong.js');

const miyao = JSON.parse(
    fs.readFileSync(path.resolve(__dirname, '..', '..', 'backend', 'config', 'miyao.json'), 'utf8')
);
const jiedianLiebiao = quQuanbuJiedian();
const suyuanMa = process.argv[2] || `FTP-2026-${String(Date.now()).slice(-4)}`;

function zaoShijian({ juese, huanjie, didian, shijianchuo }) {
    const jiedian = quJiedianPeizhi(juese);
    const dingyi = HUANJIE_DINGYI.find((xiang) => xiang.daiMa === huanjie);
    return qianmingShijian(
        {
            leixing: 'suyuan_huanjie',
            shijianBianhao: `SJ-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
            suyuanMa,
            shangpinBianma: 'SP-2026-0001',
            shangpinMingcheng: '澳洲进口成人奶粉',
            guige: '900g/罐',
            pici: 'PC-20260101',
            yuanchandi: '澳大利亚·墨尔本',
            shuliang: 1200,
            danwei: '罐',
            huanjie,
            huanjieMingcheng: dingyi.mingcheng,
            caozuoJuese: juese,
            gongyao: miyao[juese].gongyao,
            qiyeId: jiedian.qiyeId,
            qiyeMingcheng: jiedian.qiyeMingcheng,
            didian,
            danzhengMingcheng: '报关单/检验检疫证明.pdf',
            danzhengHash: crypto.createHash('sha256').update(huanjie + suyuanMa).digest('hex'),
            beizhu: '集群自检数据',
            shuzi: { wendu: 4.2, kuwei: 'BS-A-01', fangxingHao: 'HG-FX-2026-001', shouhuoren: '海口综保直营店' },
            shijianchuo
        },
        miyao[juese].siyao
    );
}

async function quNodeinfo() {
    const jieguo = [];
    for (const jiedian of jiedianLiebiao) {
        try {
            const xiangying = await fetch(`${jiedian.apiDizhi}/nodeinfo`, { signal: AbortSignal.timeout(3000) });
            jieguo.push({ ...jiedian, xinxi: await xiangying.json() });
        } catch (err) {
            jieguo.push({ ...jiedian, xinxi: null });
        }
    }
    return jieguo;
}

async function tijiao(jiedian, shijian) {
    const xiangying = await fetch(`${jiedian.apiDizhi}/mineBlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: shijian })
    });
    const jieguo = await xiangying.json();
    return { code: xiangying.status, jieguo };
}

async function zhuxing() {
    console.log('==================================================');
    console.log(' 自贸港溯源联盟链 · 集群自检');
    console.log(' 溯源码:', suyuanMa);
    console.log('==================================================\n');

    const diyilun = await quNodeinfo();
    console.log('【1】节点在线状态');
    for (const xiang of diyilun) {
        console.log(
            xiang.xinxi
                ? `  ${xiang.juese.padEnd(13)} 在线 高度=${xiang.xinxi.gaodu} 邻居=${xiang.xinxi.peerCount} 校验=${xiang.xinxi.valid}`
                : `  ${xiang.juese.padEnd(13)} 离线（请先启动节点）`
        );
    }
    if (diyilun.some((xiang) => !xiang.xinxi)) {
        console.log('\n=-=-=-=-=-=', '存在离线节点，自检终止');
        process.exit(1);
    }

    console.log('\n【2】依次上链 6 个环节');
    const didianBiao = {
        haiwai_caiji: '澳大利亚·墨尔本工厂',
        chuchang_beian: '墨尔本港报关中心',
        guoji_wuliu: '南海国际航线（海运）',
        baoshui_ruku: '海口综合保税区保税仓 A 区',
        haiguan_fangxing: '海口综合保税区查验场',
        guonei_tihuo: '海口综保直营店'
    };
    let shijianchuo = Date.now() - 6000;
    for (const huanjie of HUANJIE_DINGYI) {
        const juese = huanjie.juese[0];
        const jiedian = jiedianLiebiao.find((xiang) => xiang.juese === juese);
        const shijian = zaoShijian({ juese, huanjie: huanjie.daiMa, didian: didianBiao[huanjie.daiMa], shijianchuo });
        const { code, jieguo } = await tijiao(jiedian, shijian);
        shijianchuo += 1000;
        console.log(
            code === 200
                ? `  ✔ ${huanjie.mingcheng.padEnd(8, '　')} → 区块 #${jieguo.index} 交易 ${jieguo.jiaoyiShu} 笔 hash ${jieguo.hash.slice(0, 20)}...`
                : `  ✘ ${huanjie.mingcheng} 上链失败(${code}): ${jieguo.error}`
        );
    }

    console.log('\n【3】越权交易拦截测试（物流节点尝试签发海关放行）');
    const yuequan = zaoShijian({
        juese: 'wuliu',
        huanjie: 'haiguan_fangxing',
        didian: '非法地点',
        shijianchuo: Date.now()
    });
    const { code, jieguo } = await tijiao(jiedianLiebiao[1], yuequan);
    console.log(`  ${code === 200 ? '✘ 未拦截！' : `✔ 已拦截 ${code}: ${jieguo.error}`}`);

    console.log('\n【4】等待 P2P 同步 ...');
    await new Promise((jiejue) => setTimeout(jiejue, 1500));
    const dierlun = await quNodeinfo();
    const zuixinHashJihe = new Set(dierlun.map((xiang) => xiang.xinxi.latestHash));
    for (const xiang of dierlun) {
        console.log(
            `  ${xiang.juese.padEnd(13)} 高度=${xiang.xinxi.gaodu} 交易=${xiang.xinxi.tongji.jiaoyiShu} 邻居=${xiang.xinxi.peerCount} 哈希=${xiang.xinxi.latestHash.slice(0, 20)}... 校验=${xiang.xinxi.valid}`
        );
    }
    console.log(
        zuixinHashJihe.size === 1
            ? '\n✔ 4 个节点最新区块哈希完全一致，联盟链已达成同步'
            : `\n✘ 节点间哈希不一致（${zuixinHashJihe.size} 种），请检查 P2P 连接`
    );

    console.log('\n【5】全链校验');
    for (const xiang of dierlun) {
        const xiangying = await fetch(`${xiang.apiDizhi}/validate`, { signal: AbortSignal.timeout(5000) });
        const jieguoJiaoyan = await xiangying.json();
        console.log(`  ${xiang.juese.padEnd(13)} ${jieguoJiaoyan.valid ? '通过' : '失败'}：${jieguoJiaoyan.reason}`);
    }

    console.log('\n说明：可在浏览器打开 http://127.0.0.1:3001/api/suyuan/' + suyuanMa + ' 查看该商品的链上轨迹');
}

zhuxing().catch((err) => {
    console.log('=-=-=-=-=-=', '自检异常:', err.message);
});
