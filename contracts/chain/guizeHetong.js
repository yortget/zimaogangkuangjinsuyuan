/**
 * 联盟链业务规则合约（智能合约）
 * ------------------------------------------------------------------
 * 本项目不使用 Solidity，而是把“合约”实现为一段所有节点都会执行的
 * 确定性 JavaScript 规则代码 —— 这与 FISCO BCOS 的预编译合约/系统合约
 * 思路一致：规则写进链端，任何节点都无法绕过。
 *
 * 合约约束（每个节点独立执行，结果必须一致）：
 *   1. 准入控制：只有已备案的联盟成员公钥可以写入；
 *   2. 角色权限：不同环节只允许对应业务方提交；
 *   3. 环节顺序：6 个环节构成状态机，必须逐级推进，不可跳级/回退；
 *   4. 商品一致：同一溯源码的全部环节必须指向同一批商品（防掉包）；
 *   5. 时间单调：环节时间必须晚于上一环节；
 *   6. 单据完整：存证/报关类环节必须携带 sha256 单据哈希。
 */
const crypto = require('crypto');
const { guifanHuaJson } = require('./guifanHua');

/** 交易类型 */
const JIAOYI_LEIXING = {
    SUYUAN_HUANJIE: 'suyuan_huanjie', // 溯源环节流转
    WENJIAN_CUNZHENG: 'wenjian_cunzheng' // 单据哈希存证
};

/**
 * 六大流转环节定义（状态机）
 * xuhao 决定推进顺序；juese 决定谁有权写入；bixuan 为必填字段
 */
const HUANJIE_DINGYI = [
    {
        daiMa: 'haiwai_caiji',
        mingcheng: '海外采购备案',
        xuhao: 1,
        juese: ['gongyingshang'],
        biaoshi: '原产地采购与生产批次登记，生成商品溯源档案',
        bixuan: ['shangpinBianma', 'shangpinMingcheng', 'pici', 'yuanchandi', 'shuliang', 'danwei'],
        quanju: true
    },
    {
        daiMa: 'chuchang_beian',
        mingcheng: '出口报关备案',
        xuhao: 2,
        juese: ['gongyingshang'],
        biaoshi: '出口国报关单号、检验检疫证明哈希上链',
        bixuan: ['danzhengMingcheng', 'danzhengHash']
    },
    {
        daiMa: 'guoji_wuliu',
        mingcheng: '国际干线运输',
        xuhao: 3,
        juese: ['wuliu'],
        biaoshi: '国际海运/空运轨迹与冷链温控数据上链',
        bixuan: ['shuzi.wendu']
    },
    {
        daiMa: 'baoshui_ruku',
        mingcheng: '保税仓入库',
        xuhao: 4,
        juese: ['wuliu'],
        biaoshi: '进入自贸港综合保税区仓库，登记库位与数量',
        bixuan: ['shuzi.kuwei']
    },
    {
        daiMa: 'haiguan_fangxing',
        mingcheng: '海关查验放行',
        xuhao: 5,
        juese: ['haiguan'],
        biaoshi: '海关查验结论、征税与放行编号上链',
        bixuan: ['danzhengMingcheng', 'danzhengHash', 'shuzi.fangxingHao']
    },
    {
        daiMa: 'guonei_tihuo',
        mingcheng: '国内提货交付',
        xuhao: 6,
        juese: ['wuliu'],
        biaoshi: '配送到经销商/消费者，形成溯源闭环',
        bixuan: ['shuzi.shouhuoren']
    }
];

const HUANJIE_DAIMA_BIAO = HUANJIE_DINGYI.reduce((biao, dingyi) => {
    biao[dingyi.daiMa] = dingyi;
    return biao;
}, {});

/** 溯源码规则：FTP-年份-4位流水，例如 FTP-2026-0001 */
const SUYUANMA_ZHENGZE = /^FTP-\d{4}-\d{4}$/;
/** 事件编号规则：SJ-... */
const SHIJIANBIANHAO_ZHENGZE = /^SJ-[0-9A-Za-z-]{8,60}$/;
/** 文件 sha256 十六进制 */
const SHA256_ZHENGZE = /^[a-f0-9]{64}$/;

function quHuanjie(daiMa) {
    return HUANJIE_DAIMA_BIAO[daiMa] || null;
}

/** 规范化商品摘要：用于校验同一溯源码下商品是否被掉包 */
function jisuanShangpinZhaiyao(jiaoyi) {
    return crypto
        .createHash('sha256')
        .update(
            guifanHuaJson({
                shangpinBianma: jiaoyi.shangpinBianma || '',
                shangpinMingcheng: jiaoyi.shangpinMingcheng || '',
                guige: jiaoyi.guige || '',
                pici: jiaoyi.pici || '',
                yuanchandi: jiaoyi.yuanchandi || ''
            })
        )
        .digest('hex');
}

/** 取嵌套字段（支持 'shuzi.wendu' 形式） */
function quZiduan(duixiang, lujing) {
    return lujing.split('.').reduce((dangqian, jian) => {
        if (dangqian == null) {
            return undefined;
        }
        return dangqian[jian];
    }, duixiang);
}

function shifouKongzhi(zhi) {
    if (zhi === undefined || zhi === null) {
        return true;
    }
    if (typeof zhi === 'string') {
        return zhi.trim().length === 0;
    }
    return false;
}

/** 空状态 */
function kongZhuangtai() {
    return { suyuanBiao: new Map(), bianhaJihe: new Set() };
}

/** 深拷贝状态，用于“试算”校验而不污染真实状态 */
function fuzhiZhuangtai(zhuangtai) {
    const fuben = kongZhuangtai();
    for (const bianhao of zhuangtai.bianhaJihe) {
        fuben.bianhaJihe.add(bianhao);
    }
    for (const [suyuanMa, xiangmu] of zhuangtai.suyuanBiao) {
        fuben.suyuanBiao.set(suyuanMa, {
            ...xiangmu,
            wancheng: xiangmu.wancheng.slice(),
            caozuoJuese: xiangmu.caozuoJuese.slice()
        });
    }
    return fuben;
}

/** 把一笔已通过校验的交易应用到状态上（增量推进状态机） */
function yingyongJiaoyi(zhuangtai, jiaoyi) {
    if (!jiaoyi || !jiaoyi.shijianBianhao) {
        return zhuangtai;
    }
    zhuangtai.bianhaJihe.add(jiaoyi.shijianBianhao);

    if (jiaoyi.leixing !== JIAOYI_LEIXING.SUYUAN_HUANJIE) {
        if (jiaoyi.suyuanMa) {
            const xiangmu = zhuangtai.suyuanBiao.get(jiaoyi.suyuanMa);
            if (xiangmu) {
                xiangmu.cunzhengShu += 1;
            }
        }
        return zhuangtai;
    }

    let xiangmu = zhuangtai.suyuanBiao.get(jiaoyi.suyuanMa);
    if (!xiangmu) {
        xiangmu = {
            suyuanMa: jiaoyi.suyuanMa,
            shangpinZhaiyao: null,
            shangpin: null,
            wancheng: [],
            zuixinShijian: null,
            zuixinHuanjie: null,
            cunzhengShu: 0,
            caozuoJuese: []
        };
        zhuangtai.suyuanBiao.set(jiaoyi.suyuanMa, xiangmu);
    }
    xiangmu.shangpin = {
        shangpinBianma: jiaoyi.shangpinBianma,
        shangpinMingcheng: jiaoyi.shangpinMingcheng,
        guige: jiaoyi.guige,
        pici: jiaoyi.pici,
        yuanchandi: jiaoyi.yuanchandi,
        shuliang: jiaoyi.shuliang,
        danwei: jiaoyi.danwei
    };
    xiangmu.shangpinZhaiyao = jisuanShangpinZhaiyao(jiaoyi);
    xiangmu.wancheng.push(jiaoyi.huanjie);
    xiangmu.zuixinShijian = jiaoyi.shijianchuo;
    xiangmu.zuixinHuanjie = jiaoyi.huanjie;
    if (jiaoyi.caozuoJuese) {
        xiangmu.caozuoJuese.push(jiaoyi.caozuoJuese);
    }
    return zhuangtai;
}

/** 从交易列表重建全局状态 */
function goujianZhuangtai(jiaoyiLiebiao) {
    const zhuangtai = kongZhuangtai();
    for (const jiaoyi of jiaoyiLiebiao) {
        yingyongJiaoyi(zhuangtai, jiaoyi);
    }
    return zhuangtai;
}

/** 判断某角色是否有权写入某环节 */
function jueseYouQuanxian(juese, huanjieDaiMa) {
    const huanjie = quHuanjie(huanjieDaiMa);
    return !!(huanjie && huanjie.juese.includes(juese));
}

/** 取某角色可写入的环节列表（前端动态表单用） */
function quJueseHuanjie(juese) {
    return HUANJIE_DINGYI.filter((huanjie) => huanjie.juese.includes(juese));
}

/**
 * 校验单笔交易是否满足合约
 * @param {object} jiaoyi 交易
 * @param {object} huanjing
 *        huanjing.zhuangtai      goujianZhuangtai() 的结果（或其副本）
 *        huanjing.chengyuanBiao  { juese: { gongyao, qiyeId, ... } }
 *        huanjing.xianzai        当前时间戳（毫秒）
 * @returns {{ok: boolean, reason?: string}}
 */
function jiaoyanJiaoyi(jiaoyi, huanjing) {
    const xianzai = huanjing.xianzai || Date.now();
    const chengyuanBiao = huanjing.chengyuanBiao || {};
    const zhuangtai = huanjing.zhuangtai || kongZhuangtai();

    if (!jiaoyi || typeof jiaoyi !== 'object') {
        return { ok: false, reason: '交易内容为空' };
    }
    if (!SHIJIANBIANHAO_ZHENGZE.test(String(jiaoyi.shijianBianhao || ''))) {
        return { ok: false, reason: '事件编号 shijianBianhao 非法（示例 SJ-2026-0001-AB12）' };
    }
    if (zhuangtai.bianhaJihe.has(jiaoyi.shijianBianhao)) {
        return { ok: false, reason: `事件编号 ${jiaoyi.shijianBianhao} 已存在（防重放）` };
    }
    if (!Object.values(JIAOYI_LEIXING).includes(jiaoyi.leixing)) {
        return { ok: false, reason: `未知交易类型: ${jiaoyi.leixing}` };
    }

    // ---- 1. 准入控制：操作主体必须是联盟成员，且公钥/企业编号与备案一致 ----
    const juese = jiaoyi.caozuoJuese;
    if (!juese) {
        return { ok: false, reason: '缺少操作角色 caozuoJuese' };
    }
    const chengyuan = chengyuanBiao[juese];
    if (!chengyuan) {
        return { ok: false, reason: `角色 ${juese} 不是联盟成员` };
    }
    if (jiaoyi.qiyeId && chengyuan.qiyeId && jiaoyi.qiyeId !== chengyuan.qiyeId) {
        return { ok: false, reason: `角色 ${juese} 的企业编号与联盟备案不一致` };
    }
    const shijianchuo = Number(jiaoyi.shijianchuo);
    if (!Number.isFinite(shijianchuo) || shijianchuo <= 0) {
        return { ok: false, reason: '缺少业务发生时间 shijianchuo' };
    }
    if (shijianchuo > xianzai + 10 * 60 * 1000) {
        return { ok: false, reason: '业务发生时间不能晚于当前时间 10 分钟以上' };
    }

    // ---- 2. 文件存证类交易 ----
    if (jiaoyi.leixing === JIAOYI_LEIXING.WENJIAN_CUNZHENG) {
        if (shifouKongzhi(jiaoyi.danzhengMingcheng)) {
            return { ok: false, reason: '存证缺少单据名称 danzhengMingcheng' };
        }
        if (!SHA256_ZHENGZE.test(String(jiaoyi.danzhengHash || '').toLowerCase())) {
            return { ok: false, reason: '存证单据哈希必须为 sha256 十六进制串' };
        }
        if (jiaoyi.suyuanMa && !SUYUANMA_ZHENGZE.test(jiaoyi.suyuanMa)) {
            return { ok: false, reason: '存证关联的溯源码格式非法' };
        }
        return { ok: true };
    }

    // ---- 3. 溯源环节类交易 ----
    if (!SUYUANMA_ZHENGZE.test(String(jiaoyi.suyuanMa || ''))) {
        return { ok: false, reason: '溯源码格式非法（示例 FTP-2026-0001）' };
    }
    const huanjie = quHuanjie(jiaoyi.huanjie);
    if (!huanjie) {
        return { ok: false, reason: `未知环节: ${jiaoyi.huanjie}` };
    }
    if (!huanjie.juese.includes(juese)) {
        return {
            ok: false,
            reason: `角色 ${juese} 无权写入「${huanjie.mingcheng}」，该环节仅允许 ${huanjie.juese.join('/')}`
        };
    }
    if (shifouKongzhi(jiaoyi.didian)) {
        return { ok: false, reason: '缺少操作地点 didian' };
    }
    for (const lujing of huanjie.bixuan) {
        if (shifouKongzhi(quZiduan(jiaoyi, lujing))) {
            return { ok: false, reason: `环节「${huanjie.mingcheng}」缺少必填字段 ${lujing}` };
        }
    }
    if (huanjie.xuhao === 1) {
        const shuliang = Number(jiaoyi.shuliang);
        if (!Number.isFinite(shuliang) || shuliang <= 0) {
            return { ok: false, reason: '商品数量必须为大于 0 的数字' };
        }
    }
    if (jiaoyi.danzhengHash && !SHA256_ZHENGZE.test(String(jiaoyi.danzhengHash).toLowerCase())) {
        return { ok: false, reason: '单据哈希必须为 sha256 十六进制串' };
    }

    // ---- 4. 状态机顺序与商品一致性 ----
    const xiangmu = zhuangtai.suyuanBiao.get(jiaoyi.suyuanMa);
    if (!xiangmu) {
        if (huanjie.xuhao !== 1) {
            return { ok: false, reason: '该溯源码尚未备案，必须从「海外采购备案」开始' };
        }
        return { ok: true };
    }

    const qidaiXuhao = xiangmu.wancheng.length + 1;
    if (huanjie.xuhao !== qidaiXuhao) {
        const qidai = HUANJIE_DINGYI[qidaiXuhao - 1];
        return {
            ok: false,
            reason: `环节顺序错误：该商品下一环节应为「${qidai ? qidai.mingcheng : '已闭环'}」，当前提交的是「${huanjie.mingcheng}」`
        };
    }
    if (jisuanShangpinZhaiyao(jiaoyi) !== xiangmu.shangpinZhaiyao) {
        return { ok: false, reason: '商品关键信息与首次备案不一致（疑似掉包）' };
    }
    if (xiangmu.zuixinShijian && shijianchuo < Number(xiangmu.zuixinShijian)) {
        return { ok: false, reason: '业务发生时间早于上一环节，时间必须单调递增' };
    }
    return { ok: true };
}

module.exports = {
    JIAOYI_LEIXING,
    HUANJIE_DINGYI,
    SUYUANMA_ZHENGZE,
    SHIJIANBIANHAO_ZHENGZE,
    SHA256_ZHENGZE,
    quHuanjie,
    quJueseHuanjie,
    jueseYouQuanxian,
    jisuanShangpinZhaiyao,
    kongZhuangtai,
    fuzhiZhuangtai,
    yingyongJiaoyi,
    goujianZhuangtai,
    jiaoyanJiaoyi
};
