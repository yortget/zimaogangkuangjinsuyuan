#!/usr/bin/env node
/**
 * 自贸港溯源链命令行录入工具（链端直连测试工具）
 * ------------------------------------------------------------------
 * 支持 4 个联盟节点的 Ed25519 本地签名上链、全链路 6 环节一键录入、
 * 节点巡检、手动触发同步与单据哈希存证。
 *
 * 用法：npm run shuru
 */
const readline = require('readline/promises');
const { stdin: input, stdout: output } = require('process');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { qianmingShijian, jisuanShijianZhaiyao } = require('../chain/qianmingJiaoyan.js');
const { quQuanbuJiedian, quJiedianPeizhi } = require('../chain/lianmengPeizhi.js');
const { HUANJIE_DINGYI } = require('../chain/guizeHetong.js');

const MIYAO_LUJING = path.resolve(__dirname, '..', '..', 'backend', 'config', 'miyao.json');

/** 读取本地演示私钥（生产环境应由业务方用硬件钱包/HSM 签名） */
function duquMiyao() {
    if (!fs.existsSync(MIYAO_LUJING)) {
        console.log('=-=-=-=-=-=', '未找到演示私钥，请先执行：node contracts/scripts/shengchengMiYao.js --force');
        process.exit(1);
    }
    return JSON.parse(fs.readFileSync(MIYAO_LUJING, 'utf8'));
}

const miyao = duquMiyao();

/** 4 个联盟节点 */
const JIEDIAN_LIEBIAO = quQuanbuJiedian().map((jiedian) => ({
    juese: jiedian.juese,
    mingcheng: jiedian.mingcheng,
    apiDizhi: jiedian.apiDizhi,
    morenHuanjie: (HUANJIE_DINGYI.find((huanjie) => huanjie.juese.includes(jiedian.juese)) || {}).daiMa || ''
}));

async function xunwenZiduan(duihua, tishiWenben, morenZhi) {
    const shuruNeirong = await duihua.question(`${tishiWenben} (默认 ${morenZhi}): `);
    return shuruNeirong.trim() || morenZhi;
}

async function xuanzeJiedian(duihua) {
    console.log('\n---------- 请选择目标节点 ----------');
    JIEDIAN_LIEBIAO.forEach((jiedian, suoyin) => {
        console.log(`[${suoyin + 1}] ${jiedian.juese}（${jiedian.mingcheng} - ${jiedian.apiDizhi}）`);
    });
    const bianhao = (await duihua.question('请输入节点编号 (默认 1): ')).trim() || '1';
    const xuanzhong = JIEDIAN_LIEBIAO[Number(bianhao) - 1];
    if (!xuanzhong) {
        console.log('=-=-=-=-=-=', '无效的节点编号');
        return null;
    }
    return xuanzhong;
}

/** 构造并签名一条溯源事件 */
function zaoSuyuanShijian({ juese, suyuanMa, shangpinMingcheng, huanjie, didian, beizhu = '命令行动态录入' }) {
    const jiedian = quJiedianPeizhi(juese);
    const huanjieDingyi = HUANJIE_DINGYI.find((xiang) => xiang.daiMa === huanjie);
    const shijian = {
        leixing: 'suyuan_huanjie',
        shijianBianhao: `SJ-CLI-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        suyuanMa,
        shangpinBianma: 'SP-' + suyuanMa.slice(-8),
        shangpinMingcheng,
        guige: '900g/罐',
        pici: 'PC-' + suyuanMa.slice(-4),
        yuanchandi: '澳大利亚·墨尔本',
        shuliang: 1200,
        danwei: '罐',
        huanjie,
        huanjieMingcheng: huanjieDingyi ? huanjieDingyi.mingcheng : huanjie,
        caozuoJuese: juese,
        gongyao: miyao[juese].gongyao,
        qiyeId: jiedian.qiyeId,
        qiyeMingcheng: jiedian.qiyeMingcheng,
        didian,
        danzhengMingcheng: '报关单/单据扫描件.pdf',
        danzhengHash: jisuanShijianZhaiyao({ suyuanMa, huanjie, shijianchuo: Date.now() }),
        beizhu,
        shuzi: { wendu: 4.2, kuwei: 'BS-A-01', fangxingHao: 'HG-FX-2026-001', shouhuoren: '海口综保直营店' },
        shijianchuo: Date.now()
    };
    return qianmingShijian(shijian, miyao[juese].siyao);
}

/** 提交到指定节点并挖矿上链 */
async function tijiaoShangLian(jiedian, shijian, duihua = null) {
    console.log('\n+-+-+-+-+-+', `即将发送到 ${jiedian.apiDizhi}/mineBlock：`);
    console.log(JSON.stringify({ data: shijian }, null, 2));
    if (duihua) {
        const queren = (await duihua.question('\n确认提交上链吗？(Y/n，默认 Y): ')).trim().toLowerCase();
        if (queren === 'n' || queren === 'no') {
            console.log('----------', '已取消本次提交');
            return null;
        }
    }
    try {
        const xiangying = await fetch(`${jiedian.apiDizhi}/mineBlock`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ data: shijian })
        });
        const jieguo = await xiangying.json();
        if (!xiangying.ok) {
            console.log('=-=-=-=-=-=', '上链失败:', jieguo.error || xiangying.status);
            return null;
        }
        console.log('+++++++++++', `上链成功！区块 #${jieguo.index}，hash: ${jieguo.hash}，交易数 ${jieguo.jiaoyiShu}`);
        return jieguo;
    } catch (err) {
        console.log('=-=-=-=-=-=', `请求 ${jiedian.apiDizhi} 失败，请先确认对应节点终端已启动:`, err.message);
        return null;
    }
}

async function luruSuyuanShanglian(duihua) {
    const mubiaoJiedian = await xuanzeJiedian(duihua);
    if (!mubiaoJiedian) {
        return;
    }
    const suyuanMa = await xunwenZiduan(duihua, '请输入溯源码 suyuanMa', 'FTP-2026-0001');
    const shangpinMingcheng = await xunwenZiduan(duihua, '请输入商品名称 shangpinMingcheng', '澳洲进口成人奶粉');
    const huanjie = await xunwenZiduan(duihua, '请输入流转环节 huanjie', mubiaoJiedian.morenHuanjie);
    const didian = await xunwenZiduan(duihua, '请输入操作地点 didian', '墨尔本工厂');

    const shijian = zaoSuyuanShijian({
        juese: mubiaoJiedian.juese,
        suyuanMa,
        shangpinMingcheng,
        huanjie,
        didian
    });
    await tijiaoShangLian(mubiaoJiedian, shijian, duihua);
}

/** 一键演示：为指定溯源码依次走完 6 个环节 */
async function yijianYanshi(duihua) {
    const suyuanMa = await xunwenZiduan(duihua, '请输入要演示的溯源码 suyuanMa', 'FTP-2026-0001');
    const shangpinMingcheng = await xunwenZiduan(duihua, '请输入商品名称 shangpinMingcheng', '澳洲进口成人奶粉');
    const didianBiao = {
        haiwai_caiji: '澳大利亚·墨尔本工厂',
        chuchang_beian: '墨尔本港报关中心',
        guoji_wuliu: '南海国际航线（海运）',
        baoshui_ruku: '海口综合保税区保税仓 A 区',
        haiguan_fangxing: '海口综合保税区查验场',
        guonei_tihuo: '海口综保直营店'
    };

    console.log('\n*-*-*-*------****----- 开始一键演示上链 -----');
    for (const huanjie of HUANJIE_DINGYI) {
        const juese = huanjie.juese[0];
        const jiedian = JIEDIAN_LIEBIAO.find((xiang) => xiang.juese === juese);
        const shijian = zaoSuyuanShijian({
            juese,
            suyuanMa,
            shangpinMingcheng,
            huanjie: huanjie.daiMa,
            didian: didianBiao[huanjie.daiMa],
            beizhu: `一键演示 · ${huanjie.mingcheng}`
        });
        const jieguo = await tijiaoShangLian(jiedian, shijian);
        if (!jieguo) {
            console.log('=-=-=-=-=-=', `环节「${huanjie.mingcheng}」上链失败，演示中止`);
            return;
        }
        await new Promise((jiejue) => setTimeout(jiejue, 300));
    }
    console.log('\n+++++++++++', `溯源码 ${suyuanMa} 的 6 个环节已全部上链，请在溯源查询页验证`);
}

/** 文件哈希存证 */
async function wenjianCunzheng(duihua) {
    const jiedian = await xuanzeJiedian(duihua);
    if (!jiedian) {
        return;
    }
    const wenjianMing = await xunwenZiduan(duihua, '请输入单据名称', '海关抽检报告.pdf');
    const suyuanMa = await xunwenZiduan(duihua, '关联溯源码（可留空）', '');
    let hash = '';
    const lujing = await xunwenZiduan(duihua, '本地文件路径（留空则随机生成哈希）', '');
    if (lujing && fs.existsSync(lujing)) {
        hash = crypto.createHash('sha256').update(fs.readFileSync(lujing)).digest('hex');
    } else {
        hash = crypto.createHash('sha256').update(`${wenjianMing}${Date.now()}`).digest('hex');
    }
    const shijian = qianmingShijian(
        {
            leixing: 'wenjian_cunzheng',
            shijianBianhao: `SJ-CZ-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
            suyuanMa: suyuanMa || '',
            caozuoJuese: jiedian.juese,
            gongyao: miyao[jiedian.juese].gongyao,
            qiyeId: quJiedianPeizhi(jiedian.juese).qiyeId,
            qiyeMingcheng: quJiedianPeizhi(jiedian.juese).qiyeMingcheng,
            danzhengMingcheng: wenjianMing,
            danzhengHash: hash,
            beizhu: '命令行存证',
            shijianchuo: Date.now()
        },
        miyao[jiedian.juese].siyao
    );
    await tijiaoShangLian(jiedian, shijian, duihua);
}

async function chakanQuanwangZhuangtai() {
    console.log('\n*-*-*-*------****----- 4 个联盟节点状态巡检 -----');
    for (const jiedian of JIEDIAN_LIEBIAO) {
        try {
            const xiangying = await fetch(`${jiedian.apiDizhi}/nodeinfo`, { signal: AbortSignal.timeout(3000) });
            const xinxi = await xiangying.json();
            const zhuangtaiWenben = xinxi.valid ? '正常' : `校验异常(${xinxi.validReason})`;
            console.log(
                `[${jiedian.juese.padEnd(13)}] 在线 | 高度 ${xinxi.gaodu} | 交易 ${xinxi.tongji.jiaoyiShu} | 邻居 ${xinxi.peerCount} | ${zhuangtaiWenben} | ${xinxi.latestHash}`
            );
        } catch (err) {
            console.log(`[${jiedian.juese.padEnd(13)}] 离线（${jiedian.apiDizhi} 无法连接）`);
        }
    }
}

async function chufaJiedianTongbu(duihua) {
    const mubiaoJiedian = await xuanzeJiedian(duihua);
    if (!mubiaoJiedian) {
        return;
    }
    try {
        const xiangying = await fetch(`${mubiaoJiedian.apiDizhi}/sync`, { method: 'POST' });
        const jieguo = await xiangying.json();
        if (!xiangying.ok) {
            console.log('=-=-=-=-=-=', '触发同步失败:', jieguo.error || xiangying.status);
            return;
        }
        console.log('+++++++++++', `${mubiaoJiedian.juese}: ${jieguo.message}`);
    } catch (err) {
        console.log('=-=-=-=-=-=', `请求 ${mubiaoJiedian.apiDizhi} 失败:`, err.message);
    }
}

async function zhuxunhuan() {
    const duihua = readline.createInterface({ input, output });
    console.log('+-+-+-+-+-+-+-+-+', '自贸港溯源链交互录入工具已启动');
    console.log('（本工具直接使用演示私钥签名后提交到节点，链端会独立验签与执行规则合约）');

    try {
        while (true) {
            console.log('\n==============================');
            console.log('[1] 手工录入一条溯源事件并上链');
            console.log('[2] 一键演示：某溯源码完整走完 6 个环节');
            console.log('[3] 查看 4 个节点状态与校验结果');
            console.log('[4] 触发指定节点同步恢复 (/sync)');
            console.log('[5] 单据文件哈希存证');
            console.log('[0] 退出');
            const xuanxiang = (await duihua.question('请选择操作 (默认 1): ')).trim() || '1';

            if (xuanxiang === '1') {
                await luruSuyuanShanglian(duihua);
            } else if (xuanxiang === '2') {
                await yijianYanshi(duihua);
            } else if (xuanxiang === '3') {
                await chakanQuanwangZhuangtai();
            } else if (xuanxiang === '4') {
                await chufaJiedianTongbu(duihua);
            } else if (xuanxiang === '5') {
                await wenjianCunzheng(duihua);
            } else if (xuanxiang === '0') {
                console.log('----------', '已退出交互录入工具');
                break;
            } else {
                console.log('=-=-=-=-=-=', '无效菜单编号，请重新选择');
            }
        }
    } finally {
        duihua.close();
    }
}

zhuxunhuan().catch((err) => {
    console.log('=-=-=-=-=-=', '交互工具运行异常:', err.message);
});
