#!/usr/bin/env node
/**
 * 演示数据初始化脚本
 * ------------------------------------------------------------------
 * 前置条件：4 个联盟节点已启动（npm run cluster）、业务后端已启动（npm start）。
 * 本脚本直接调用业务服务层，因此同样会真实签名、上链、写业务库。
 *
 * 用法：npm run seed
 */
const { dakai } = require('../src/db/shujuku');
const { chushiHua } = require('../src/db/chushihua');
const yewu = require('../src/services/yewu');
const qianming = require('../src/services/qianming');

const YONGHU = {
    gongyingshang: { id: 1, zhanghao: 'gys001', xingming: '王采购', juese: 'gongyingshang', qiyeId: 'QY-GYS-001' },
    wuliu: { id: 2, zhanghao: 'wl001', xingming: '李仓管', juese: 'wuliu', qiyeId: 'QY-WL-002' },
    haiguan: { id: 3, zhanghao: 'hg001', xingming: '张关员', juese: 'haiguan', qiyeId: 'QY-HG-003' },
    jianguan: { id: 4, zhanghao: 'jg001', xingming: '赵审计', juese: 'jianguan', qiyeId: 'QY-JG-004' }
};

const DAY = 24 * 3600 * 1000;
const HOUR = 3600 * 1000;

const SUYUAN_LIEBIAO = [
    {
        suyuanMa: 'FTP-2026-0001',
        shangpinMingcheng: '澳洲进口成人奶粉',
        guige: '900g/罐',
        pici: 'PC-20260101',
        yuanchandi: '澳大利亚·墨尔本',
        shuliang: 1200,
        danwei: '罐',
        didian: '澳大利亚·墨尔本工厂',
        jieduan: 6,
        daysAgoStart: 5,
        stepHours: 20,
        wendu: 4.2,
        kuwei: 'A-01-03',
        fangxingHao: 'HG-FX-2026-0001',
        shouhuoren: '海口综保直营店',
        didianBiao: {
            chuchang_beian: '墨尔本港报关中心',
            guoji_wuliu: '南海国际航线（海运冷藏柜）',
            baoshui_ruku: '海口综合保税区 保税仓 A 区',
            haiguan_fangxing: '海口综合保税区 查验场 2 号',
            guonei_tihuo: '海口综保直营店'
        }
    },
    {
        suyuanMa: 'FTP-2026-0002',
        shangpinMingcheng: '新西兰麦卢卡蜂蜜 UMF10+',
        guige: '500g/瓶',
        pici: 'PC-20260115',
        yuanchandi: '新西兰·北岛',
        shuliang: 600,
        danwei: '瓶',
        didian: '新西兰·奥克兰工厂',
        jieduan: 4,
        daysAgoStart: 4,
        stepHours: 22,
        wendu: 6.4,
        kuwei: 'B-02-08',
        didianBiao: {
            chuchang_beian: '奥克兰港报关中心',
            guoji_wuliu: '南太平洋航线（恒温海运）',
            baoshui_ruku: '海口综合保税区 保税仓 B 区'
        }
    },
    {
        suyuanMa: 'FTP-2026-0003',
        shangpinMingcheng: '日本进口婴幼儿米粉',
        guige: '200g/盒',
        pici: 'PC-20260203',
        yuanchandi: '日本·大阪',
        shuliang: 2400,
        danwei: '盒',
        didian: '日本·大阪工厂',
        jieduan: 2,
        daysAgoStart: 2,
        stepHours: 14,
        didianBiao: {
            chuchang_beian: '大阪港报关中心'
        }
    },
    {
        suyuanMa: 'FTP-2026-0004',
        shangpinMingcheng: '法国波尔多列级庄干红葡萄酒',
        guige: '750ml/瓶',
        pici: 'PC-20260218',
        yuanchandi: '法国·波尔多',
        shuliang: 480,
        danwei: '瓶',
        didian: '法国·梅多克酒庄',
        jieduan: 5,
        daysAgoStart: 4,
        stepHours: 19,
        wendu: 12.0,
        kuwei: 'W-03-12',
        fangxingHao: 'HG-FX-2026-0004',
        didianBiao: {
            chuchang_beian: '勒阿弗尔港出口报关中心',
            guoji_wuliu: '欧亚恒温集装箱干线',
            baoshui_ruku: '洋浦保税港区 恒温酒窖 W 区',
            haiguan_fangxing: '洋浦港海关查验中心'
        }
    },
    {
        suyuanMa: 'FTP-2026-0005',
        shangpinMingcheng: '挪威深海高纯度鱼油软胶囊',
        guige: '120粒/瓶',
        pici: 'PC-20260302',
        yuanchandi: '挪威·卑尔根',
        shuliang: 1800,
        danwei: '瓶',
        didian: '挪威·卑尔根生物制药园',
        jieduan: 3,
        daysAgoStart: 2,
        stepHours: 16,
        wendu: 3.1,
        didianBiao: {
            chuchang_beian: '奥斯陆港报关大厅',
            guoji_wuliu: '北欧-海口全货机冷链专线'
        }
    },
    {
        suyuanMa: 'FTP-2026-0006',
        shangpinMingcheng: '瑞士精密自动机械腕表礼盒',
        guige: '40mm/盒',
        pici: 'PC-20260310',
        yuanchandi: '瑞士·日内瓦',
        shuliang: 90,
        danwei: '盒',
        didian: '瑞士·日内瓦钟表工坊',
        jieduan: 1,
        daysAgoStart: 0,
        stepHours: 4,
        didianBiao: {}
    }
];

const DENGJI_CHANGJING = {
    chuchang_beian: {
        danzhengMingcheng: '出口报关单.pdf',
        danzhengHash: 'a1'
    },
    guoji_wuliu: {
        shuzi: { wendu: 4.2, shidu: 55, yunshuFangshi: '海运冷藏柜' },
        danzhengMingcheng: '海运提单.pdf',
        danzhengHash: 'b2'
    },
    baoshui_ruku: {
        shuzi: { kuwei: 'A-01-03', wendu: 4.0 },
        danzhengMingcheng: '保税仓入库单.pdf',
        danzhengHash: 'c3'
    },
    haiguan_fangxing: {
        shuzi: { fangxingHao: 'HG-FX-2026-0001', guanshui: 28450.0 },
        danzhengMingcheng: '海关放行通知单.pdf',
        danzhengHash: 'd4'
    },
    guonei_tihuo: {
        shuzi: { shouhuoren: '海口综保直营店', lianxiDianhua: '0898-6688 2001' },
        danzhengMingcheng: '提货签收单.pdf',
        danzhengHash: 'e5'
    }
};

function zaoZhengjuHash(qianzhui, suyuanMa, huanjie) {
    const duan = qianming.sha256(`${suyuanMa}|${huanjie}|${Date.now()}`);
    return duan;
}

async function chushihuaShangpin(demo) {
    const yonghu = YONGHU.gongyingshang;
    const yicunzai = yewu.quShangpin(demo.suyuanMa);
    if (yicunzai) {
        console.log(`  - ${demo.suyuanMa} 已存在，跳过`);
        return;
    }

    console.log(`  + 备案 ${demo.suyuanMa} ${demo.shangpinMingcheng} ...`);
    const now = Date.now();
    const startBase = now - (demo.daysAgoStart || 1) * DAY - 2 * HOUR;
    const stepMs = (demo.stepHours || 4) * HOUR;
    const clampedTime = (idx) => Math.min(now - (demo.jieduan - idx) * 60 * 1000, startBase + (idx - 1) * stepMs);

    await yewu.chuangjianShangpin(yonghu, {
        suyuanMa: demo.suyuanMa,
        shangpinMingcheng: demo.shangpinMingcheng,
        guige: demo.guige,
        pici: demo.pici,
        yuanchandi: demo.yuanchandi,
        shuliang: demo.shuliang,
        danwei: demo.danwei,
        didian: demo.didian,
        danzhengMingcheng: '原产地证明.pdf',
        danzhengHash: zaoZhengjuHash('', demo.suyuanMa, 'haiwai_caiji'),
        shijianchuo: clampedTime(1),
        beizhu: '完成海外采购与原产地批次备案'
    });

    for (let xuhao = 2; xuhao <= demo.jieduan; xuhao++) {
        const huanjie = qianming.HUANJIE_DINGYI[xuhao - 1];
        const juese = huanjie.juese[0];
        const changjing = DENGJI_CHANGJING[huanjie.daiMa] || {};
        const shuzi = { ...(changjing.shuzi || {}) };
        if (demo.wendu !== undefined && (huanjie.daiMa === 'guoji_wuliu' || huanjie.daiMa === 'baoshui_ruku')) {
            shuzi.wendu = huanjie.daiMa === 'baoshui_ruku' ? Number((demo.wendu - 0.2).toFixed(1)) : demo.wendu;
        }
        if (demo.kuwei && huanjie.daiMa === 'baoshui_ruku') shuzi.kuwei = demo.kuwei;
        if (demo.fangxingHao && huanjie.daiMa === 'haiguan_fangxing') shuzi.fangxingHao = demo.fangxingHao;
        if (demo.shouhuoren && huanjie.daiMa === 'guonei_tihuo') shuzi.shouhuoren = demo.shouhuoren;

        console.log(`    → ${huanjie.mingcheng}（${juese}）`);
        await yewu.tijiaoHuanjie(YONGHU[juese], {
            suyuanMa: demo.suyuanMa,
            huanjie: huanjie.daiMa,
            didian: demo.didianBiao[huanjie.daiMa] || '海南自贸港',
            danzhengMingcheng: changjing.danzhengMingcheng || '',
            danzhengHash: changjing.danzhengHash ? zaoZhengjuHash('', demo.suyuanMa, huanjie.daiMa) : '',
            beizhu: `${huanjie.mingcheng}已核验上链`,
            shuzi,
            shijianchuo: clampedTime(xuhao)
        });
        await new Promise((jiejue) => setTimeout(jiejue, 180));
    }
}

async function chushihuaCunzheng() {
    const existing = new Set((yewu.liebiaoCunzheng({ xianzhi: 200 }) || []).map((x) => x.danzhengMingcheng));
    const changjing = [
        {
            yonghu: YONGHU.haiguan,
            danzhengMingcheng: '海关抽检报告-HG2026-0001.pdf',
            suyuanMa: 'FTP-2026-0001',
            beizhu: '海口海关放行批次质量安全抽检报告',
            shijianchuo: Date.now() - 2 * DAY
        },
        {
            yonghu: YONGHU.wuliu,
            danzhengMingcheng: '冷链集装箱全程温湿度记录-WL2026-04.csv',
            suyuanMa: 'FTP-2026-0004',
            beizhu: '欧亚恒温航段温控传感日志归档',
            shijianchuo: Date.now() - 1 * DAY
        },
        {
            yonghu: YONGHU.jianguan,
            danzhengMingcheng: '口岸年度合规审计报告.pdf',
            suyuanMa: '',
            beizhu: '自贸港口岸跨部门合规审计报告存证',
            shijianchuo: Date.now() - 6 * HOUR
        }
    ];
    for (const xiang of changjing) {
        if (existing.has(xiang.danzhengMingcheng)) {
            console.log(`  - 存证 ${xiang.danzhengMingcheng} 已存在，跳过`);
            continue;
        }
        const hash = qianming.sha256(`${xiang.danzhengMingcheng}|${xiang.suyuanMa}`);
        console.log(`  + 存证 ${xiang.danzhengMingcheng}`);
        await yewu.tijiaoCunzheng(xiang.yonghu, {
            danzhengMingcheng: xiang.danzhengMingcheng,
            danzhengHash: hash,
            suyuanMa: xiang.suyuanMa,
            beizhu: xiang.beizhu,
            shijianchuo: xiang.shijianchuo
        });
        await new Promise((jiejue) => setTimeout(jiejue, 180));
    }
}

async function zhuxing() {
    dakai();
    chushiHua();

    console.log('\n========== 开始写入演示数据 ==========');
    for (const demo of SUYUAN_LIEBIAO) {
        try {
            await chushihuaShangpin(demo);
        } catch (err) {
            console.log(`  ✘ ${demo.suyuanMa} 失败: ${err.message}`);
        }
    }

    try {
        await chushihuaCunzheng();
    } catch (err) {
        console.log('  ✘ 存证数据失败:', err.message);
    }

    const suoyin = await yewu.zhongjianSuoyin();
    console.log('\n========== 演示数据写入完成 ==========');
    console.log(`链上区块 ${suoyin.qukuaiShu} 个，环节交易 ${suoyin.shijianShu} 笔，存证 ${suoyin.cunzhengShu} 笔`);
    const shangpin = yewu.liebiaoShangpin({});
    for (const xiang of shangpin) {
        console.log(`  ${xiang.suyuanMa}  ${xiang.shangpinMingcheng}  进度 ${xiang.jindu}/6  ${xiang.zhuangtaiWenben}`);
    }
}

zhuxing().catch((err) => {
    console.log('=-=-=-=-=-=', '演示数据初始化失败:', err.message);
    process.exit(1);
});
