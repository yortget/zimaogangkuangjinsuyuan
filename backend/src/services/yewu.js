/**
 * 业务服务：商品备案、环节流转、溯源查询、单据存证、索引重建
 * ------------------------------------------------------------------
 * 关键设计：
 *   1. 先上链、后落库：只有链端确认出块，才写业务库并返回成功；
 *   2. 商品主数据一旦备案不可修改（修改会被链端“商品一致性”规则拒绝）；
 *   3. 数据库只是索引，服务启动时可用链上数据重建；
 *   4. 溯源查询以链上交易为准，逐笔复验 Ed25519 签名。
 */
const crypto = require('crypto');
const { chaxun, chaxunYi, zhixing } = require('../db/shujuku');
const qianming = require('./qianming');
const lian = require('./lianClient');
const rizhi = require('./rizhi');

/** 环节序号 -> 商品状态文案 */
const ZHUANGTAI_BIAO = {
    1: { zhi: 'zaitu', wenben: '在途·已备案' },
    2: { zhi: 'yibaoguan', wenben: '已报关' },
    3: { zhi: 'yunshu', wenben: '国际运输中' },
    4: { zhi: 'baoshui', wenben: '保税仓储' },
    5: { zhi: 'yifangxing', wenben: '已放行' },
    6: { zhi: 'yijiaofu', wenben: '已交付' }
};

/** 生成下一个溯源码流水号 */
function xiaYiGeLiushui(year = new Date().getFullYear()) {
    const qianzhui = `FTP-${year}-`;
    const hang = chaxunYi(
        `SELECT suyuanMa FROM shangpin WHERE suyuanMa LIKE ? ORDER BY suyuanMa DESC LIMIT 1`,
        [`${qianzhui}%`]
    );
    if (!hang) {
        return 1;
    }
    return Number(String(hang.suyuanMa).slice(-4)) + 1;
}

/** 由已完成环节数推导商品状态与下一环节 */
function jisuanZhuangtai(wanchengShu) {
    const zhuangtai = ZHUANGTAI_BIAO[wanchengShu] || { zhi: 'zaitu', wenben: '在途' };
    const xiayige = qianming.HUANJIE_DINGYI[wanchengShu] || null;
    return {
        zhuangtai: zhuangtai.zhi,
        zhuangtaiWenben: zhuangtai.wenben,
        jindu: wanchengShu,
        xiayigeHuanjie: xiayige ? xiayige.daiMa : null,
        xiayigeHuanjieMingcheng: xiayige ? xiayige.mingcheng : null,
        yibihe: !xiayige
    };
}

/** 商品列表 */
function liebiaoShangpin({ guanjianzi = '', zhuangtai = '', juese = '', qiyeId = '', xianzhi = 200 } = {}) {
    const tiaojian = [];
    const canshu = [];
    if (guanjianzi) {
        tiaojian.push('(suyuanMa LIKE ? OR shangpinMingcheng LIKE ? OR pici LIKE ?)');
        canshu.push(`%${guanjianzi}%`, `%${guanjianzi}%`, `%${guanjianzi}%`);
    }
    if (zhuangtai) {
        tiaojian.push('zhuangtai = ?');
        canshu.push(zhuangtai);
    }
    // 供应商只能看自己的商品，其它角色看全部（海关/监管需要全量监管视角）
    if (juese === 'gongyingshang' && qiyeId) {
        tiaojian.push('gongyingshang = ?');
        canshu.push(qiyeId);
    }
    const sql = `SELECT * FROM shangpin ${tiaojian.length ? 'WHERE ' + tiaojian.join(' AND ') : ''} ORDER BY chuangjianShijian DESC LIMIT ?`;
    canshu.push(Number(xianzhi) || 200);
    const liebiao = chaxun(sql, canshu);
    return liebiao.map((hang) => ({
        ...hang,
        ...jisuanZhuangtai(Number(hang.jindu || 0)),
        shuliang: Number(hang.shuliang || 0)
    }));
}

function quShangpin(suyuanMa) {
    return chaxunYi('SELECT * FROM shangpin WHERE suyuanMa = ?', [suyuanMa]);
}

/**
 * 供应商创建商品并完成“海外采购备案”上链
 */
async function chuangjianShangpin(yonghu, shuru) {
    const bixu = ['shangpinMingcheng', 'guige', 'pici', 'yuanchandi', 'shuliang', 'danwei', 'didian'];
    for (const ziduan of bixu) {
        if (shuru[ziduan] === undefined || shuru[ziduan] === null || String(shuru[ziduan]).trim() === '') {
            throw Object.assign(new Error(`缺少必填字段：${ziduan}`), { zhuangtai: 400 });
        }
    }
    if (!(Number(shuru.shuliang) > 0)) {
        throw Object.assign(new Error('商品数量必须大于 0'), { zhuangtai: 400 });
    }

    const suyuanMa = shuru.suyuanMa || qianming.shengchengSuyuanMa(xiaYiGeLiushui());
    if (quShangpin(suyuanMa)) {
        throw Object.assign(new Error(`溯源码 ${suyuanMa} 已存在`), { zhuangtai: 409 });
    }

    const shangpinBianma = shuru.shangpinBianma || `SP-${new Date().getFullYear()}-${qianming.sha256(suyuanMa).slice(0, 8).toUpperCase()}`;
    const shijian = qianming.qianmingJiaoyi('gongyingshang', {
        suyuanMa,
        shangpinBianma,
        shangpinMingcheng: String(shuru.shangpinMingcheng).trim(),
        guige: String(shuru.guige).trim(),
        pici: String(shuru.pici).trim(),
        yuanchandi: String(shuru.yuanchandi).trim(),
        shuliang: Number(shuru.shuliang),
        danwei: String(shuru.danwei).trim(),
        huanjie: 'haiwai_caiji',
        huanjieMingcheng: '海外采购备案',
        didian: String(shuru.didian).trim(),
        danzhengMingcheng: shuru.danzhengMingcheng || '原产地证明.pdf',
        danzhengHash: shuru.danzhengHash || qianming.sha256(`${suyuanMa}|${shuru.pici}`),
        beizhu: shuru.beizhu || '供应商创建商品并完成原产地备案',
        shuzi: shuru.shuzi || {},
        shijianchuo: shuru.shijianchuo || Date.now()
    });

    const jieguo = await lian.tijiaoJiaoyi('gongyingshang', shijian);
    const kuai = jieguo.qukuai;

    const xianzai = new Date().toISOString();
    const zhuangtai = jisuanZhuangtai(1);
    zhixing(
        `INSERT INTO shangpin (suyuanMa, shangpinBianma, shangpinMingcheng, guige, pici, yuanchandi, shuliang, danwei,
            gongyingshang, zhuangtai, jindu, dangqianHuanjie, xiayigeHuanjie, chuangjianShijian, gengxinShijian)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            suyuanMa,
            shangpinBianma,
            shijian.shangpinMingcheng,
            shijian.guige,
            shijian.pici,
            shijian.yuanchandi,
            shijian.shuliang,
            shijian.danwei,
            shijian.qiyeId,
            zhuangtai.zhuangtai,
            1,
            'haiwai_caiji',
            zhuangtai.xiayigeHuanjie,
            xianzai,
            xianzai
        ]
    );
    jiluShijianSuoyin(shijian, kuai);

    rizhi.jilu({
        zhanghao: yonghu.zhanghao,
        juese: yonghu.juese,
        dongzuo: '商品备案',
        xiangqing: { suyuanMa, kuai: kuai.index, shijianBianhao: shijian.shijianBianhao }
    });

    return { shangpin: quShangpin(suyuanMa), shijian, kuai };
}

/** 写链上事件索引 */
function jiluShijianSuoyin(shijian, kuai) {
    zhixing(
        `INSERT OR REPLACE INTO shijian (shijianBianhao, suyuanMa, huanjie, huanjieMingcheng, caozuoJuese, didian,
            shijianchuo, kuaiIndex, kuaiHash, jiaoyiJson, chuangjianShijian)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            shijian.shijianBianhao,
            shijian.suyuanMa || '',
            shijian.huanjie || '',
            shijian.huanjieMingcheng || '',
            shijian.caozuoJuese || '',
            shijian.didian || '',
            Number(shijian.shijianchuo) || Date.now(),
            kuai && kuai.index !== undefined ? kuai.index : null,
            kuai && kuai.hash ? kuai.hash : null,
            JSON.stringify(shijian),
            new Date().toISOString()
        ]
    );
}

/**
 * 提交一个流转环节
 */
async function tijiaoHuanjie(yonghu, shuru) {
    const { suyuanMa, huanjie } = shuru;
    if (!suyuanMa || !huanjie) {
        throw Object.assign(new Error('缺少溯源码或环节'), { zhuangtai: 400 });
    }
    const shangpin = quShangpin(suyuanMa);
    if (!shangpin) {
        throw Object.assign(new Error(`商品 ${suyuanMa} 不存在，请先由供应商备案`), { zhuangtai: 404 });
    }
    const huanjieDingyi = qianming.quHuanjie(huanjie);
    if (!huanjieDingyi) {
        throw Object.assign(new Error(`未知环节 ${huanjie}`), { zhuangtai: 400 });
    }
    if (!huanjieDingyi.juese.includes(yonghu.juese)) {
        throw Object.assign(
            new Error(`「${huanjieDingyi.mingcheng}」只能由 ${huanjieDingyi.juese.join('/')} 提交`),
            { zhuangtai: 403 }
        );
    }
    const yiwancheng = Number(shangpin.jindu || 0);
    if (huanjieDingyi.xuhao !== yiwancheng + 1) {
        const qidai = qianming.HUANJIE_DINGYI[yiwancheng];
        throw Object.assign(
            new Error(`环节顺序不符：${suyuanMa} 下一环节应为「${qidai ? qidai.mingcheng : '已闭环'}」`),
            { zhuangtai: 409 }
        );
    }

    const shijian = qianming.qianmingJiaoyi(yonghu.juese, {
        suyuanMa,
        shangpinBianma: shangpin.shangpinBianma,
        shangpinMingcheng: shangpin.shangpinMingcheng,
        guige: shangpin.guige,
        pici: shangpin.pici,
        yuanchandi: shangpin.yuanchandi,
        shuliang: Number(shangpin.shuliang),
        danwei: shangpin.danwei,
        huanjie,
        huanjieMingcheng: huanjieDingyi.mingcheng,
        didian: shuru.didian || huanjieDingyi.morenDidian || '未填写地点',
        danzhengMingcheng: shuru.danzhengMingcheng || '',
        danzhengHash: shuru.danzhengHash || '',
        beizhu: shuru.beizhu || '',
        shuzi: shuru.shuzi || {},
        shijianchuo: shuru.shijianchuo || Date.now()
    });

    const jieguo = await lian.tijiaoJiaoyi(yonghu.juese, shijian);
    const kuai = jieguo.qukuai;

    const xinzhuangtai = jisuanZhuangtai(huanjieDingyi.xuhao);
    zhixing(
        `UPDATE shangpin SET zhuangtai = ?, jindu = ?, dangqianHuanjie = ?, xiayigeHuanjie = ?, gengxinShijian = ? WHERE suyuanMa = ?`,
        [
            xinzhuangtai.zhuangtai,
            huanjieDingyi.xuhao,
            huanjie,
            xinzhuangtai.xiayigeHuanjie,
            new Date().toISOString(),
            suyuanMa
        ]
    );
    jiluShijianSuoyin(shijian, kuai);

    rizhi.jilu({
        zhanghao: yonghu.zhanghao,
        juese: yonghu.juese,
        dongzuo: '环节上链',
        xiangqing: { suyuanMa, huanjie, kuai: kuai.index, shijianBianhao: shijian.shijianBianhao }
    });

    return { shangpin: quShangpin(suyuanMa), shijian, kuai, xinzhuangtai };
}

/**
 * 溯源查询：以链上交易为准，逐笔复验签名
 */
async function chaxunSuyuan(suyuanMa, { yanzheng = true } = {}) {
    const lianShangJiaoyi = (await lian.quLianShangSuyuan(suyuanMa)) || [];
    const suyuanJiaoyi = lianShangJiaoyi
        .filter((xiang) => xiang.leixing === 'suyuan_huanjie')
        .sort((a, b) => Number(a.shijianchuo) - Number(b.shijianchuo));

    const cunzhengJiaoyi = lianShangJiaoyi.filter((xiang) => xiang.leixing === 'wenjian_cunzheng');

    const huanjieLiebiao = suyuanJiaoyi.map((jiaoyi) => {
        const dingyi = qianming.quHuanjie(jiaoyi.huanjie);
        return {
            ...jiaoyi,
            huanjieXuhao: dingyi ? dingyi.xuhao : 0,
            qianmingYouxiao: yanzheng ? qianming.jiaoyanJiaoyiQianming(jiaoyi) === null : null
        };
    });

    // 商品信息优先取业务库，缺失时从链上首笔备案交易还原（保证“链上为准”）
    const shangpinHang = quShangpin(suyuanMa);
    const shouBi = huanjieLiebiao[0];
    const shangpin = shangpinHang
        ? {
              ...shangpinHang,
              shuliang: Number(shangpinHang.shuliang || 0),
              ...jisuanZhuangtai(Number(shangpinHang.jindu || huanjieLiebiao.length))
          }
        : shouBi
        ? {
              suyuanMa,
              shangpinBianma: shouBi.shangpinBianma,
              shangpinMingcheng: shouBi.shangpinMingcheng,
              guige: shouBi.guige,
              pici: shouBi.pici,
              yuanchandi: shouBi.yuanchandi,
              shuliang: Number(shouBi.shuliang || 0),
              danwei: shouBi.danwei,
              gongyingshang: shouBi.qiyeId,
              laiyuan: 'lian',
              ...jisuanZhuangtai(huanjieLiebiao.length)
          }
        : null;

    const zuixinKuai = huanjieLiebiao.length
        ? Math.max(...huanjieLiebiao.map((xiang) => Number(xiang.kuaimaIndex)))
        : null;

    // 提炼冷链温控记录与通关时效摘要
    const wenkongJilu = huanjieLiebiao
        .filter((xiang) => xiang.shuzi && xiang.shuzi.wendu !== undefined && xiang.shuzi.wendu !== '')
        .map((xiang) => ({
            huanjie: xiang.huanjie,
            huanjieMingcheng: xiang.huanjieMingcheng,
            wendu: Number(xiang.shuzi.wendu),
            didian: xiang.didian,
            shijianchuo: xiang.shijianchuo,
            hegui: Number(xiang.shuzi.wendu) >= -20 && Number(xiang.shuzi.wendu) <= 8
        }));
    const zongHaishiMs =
        huanjieLiebiao.length >= 2
            ? Math.max(0, Number(huanjieLiebiao[huanjieLiebiao.length - 1].shijianchuo) - Number(huanjieLiebiao[0].shijianchuo))
            : 0;

    return {
        suyuanMa,
        shangpin,
        huanjie: huanjieLiebiao,
        cunzheng: cunzhengJiaoyi,
        zongshu: huanjieLiebiao.length,
        jindu: huanjieLiebiao.length,
        jinduZongshu: qianming.HUANJIE_DINGYI.length,
        xiayigeHuanjie: qianming.HUANJIE_DINGYI[huanjieLiebiao.length] || null,
        wenkong: {
            jilu: wenkongJilu,
            hegui: wenkongJilu.length === 0 ? true : wenkongJilu.every((x) => x.hegui),
            zuigao: wenkongJilu.length ? Math.max(...wenkongJilu.map((x) => x.wendu)) : null,
            zuidi: wenkongJilu.length ? Math.min(...wenkongJilu.map((x) => x.wendu)) : null
        },
        shixiao: {
            zongHaishiMs,
            shouHuanjieShijian: huanjieLiebiao[0] ? huanjieLiebiao[0].shijianchuo : null,
            moHuanjieShijian: huanjieLiebiao.length ? huanjieLiebiao[huanjieLiebiao.length - 1].shijianchuo : null
        },
        yanzheng: {
            lianShangCunzai: huanjieLiebiao.length > 0,
            yibihe: huanjieLiebiao.length === qianming.HUANJIE_DINGYI.length,
            quanbuQianmingYouxiao: huanjieLiebiao.every((xiang) => xiang.qianmingYouxiao !== false),
            wanzhengLianlu: huanjieLiebiao.every(
                (xiang, suoyin) => Number(xiang.huanjieXuhao) === suoyin + 1
            ),
            zuixinQuKuai: zuixinKuai,
            jianchaShijian: new Date().toISOString()
        }
    };
}

/** 从链上重建事件索引与商品表（服务启动时调用） */
async function zhongjianSuoyin() {
    const qukuaiLiebiao = await lian.quQuanbuKuai();
    let shijianShu = 0;
    let cunzhengShu = 0;
    const suyuanBiao = new Map(); // suyuanMa -> { shouBi, jindu }

    // 第一遍：重建事件索引 + 单据存证索引，并统计每个溯源码的完成环节数
    for (const kuai of qukuaiLiebiao) {
        for (const jiaoyi of kuai.jiaoyi || []) {
            if (jiaoyi.leixing === 'suyuan_huanjie') {
                jiluShijianSuoyin(jiaoyi, kuai);
                shijianShu += 1;
                const jilu = suyuanBiao.get(jiaoyi.suyuanMa) || { shouBi: null, jindu: 0, zuixinHuanjie: null };
                if (jiaoyi.huanjie === 'haiwai_caiji' && !jilu.shouBi) {
                    jilu.shouBi = jiaoyi;
                }
                jilu.jindu += 1;
                jilu.zuixinHuanjie = jiaoyi.huanjie;
                suyuanBiao.set(jiaoyi.suyuanMa, jilu);
            } else if (jiaoyi.leixing === 'wenjian_cunzheng') {
                zhixing(
                    `INSERT OR REPLACE INTO cunzheng (shijianBianhao, danzhengMingcheng, danzhengHash, suyuanMa, caozuoJuese,
                        shijianchuo, kuaiIndex, kuaiHash, chuangjianShijian)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        jiaoyi.shijianBianhao,
                        jiaoyi.danzhengMingcheng || '未命名单据',
                        jiaoyi.danzhengHash || '',
                        jiaoyi.suyuanMa || '',
                        jiaoyi.caozuoJuese || '',
                        Number(jiaoyi.shijianchuo) || Date.now(),
                        kuai.index,
                        kuai.hash,
                        new Date().toISOString()
                    ]
                );
                cunzhengShu += 1;
            }
        }
    }

    // 第二遍：按链上进度校准/补全商品表（数据库丢失也能恢复）
    let buchong = 0;
    for (const [suyuanMa, jilu] of suyuanBiao) {
        const zhuangtai = jisuanZhuangtai(jilu.jindu);
        const yicunzai = quShangpin(suyuanMa);
        if (yicunzai) {
            zhixing(
                `UPDATE shangpin SET jindu = ?, zhuangtai = ?, dangqianHuanjie = ?, xiayigeHuanjie = ?, gengxinShijian = ?
                 WHERE suyuanMa = ?`,
                [jilu.jindu, zhuangtai.zhuangtai, jilu.zuixinHuanjie, zhuangtai.xiayigeHuanjie, new Date().toISOString(), suyuanMa]
            );
            continue;
        }
        const shouBi = jilu.shouBi;
        if (!shouBi) {
            continue;
        }
        zhixing(
            `INSERT OR IGNORE INTO shangpin (suyuanMa, shangpinBianma, shangpinMingcheng, guige, pici, yuanchandi, shuliang, danwei,
                gongyingshang, zhuangtai, jindu, dangqianHuanjie, xiayigeHuanjie, chuangjianShijian, gengxinShijian)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                suyuanMa,
                shouBi.shangpinBianma,
                shouBi.shangpinMingcheng,
                shouBi.guige,
                shouBi.pici,
                shouBi.yuanchandi,
                Number(shouBi.shuliang || 0),
                shouBi.danwei,
                shouBi.qiyeId,
                zhuangtai.zhuangtai,
                jilu.jindu,
                jilu.zuixinHuanjie,
                zhuangtai.xiayigeHuanjie,
                new Date(Number(shouBi.shijianchuo)).toISOString(),
                new Date().toISOString()
            ]
        );
        buchong += 1;
    }

    return { qukuaiShu: qukuaiLiebiao.length, shijianShu, cunzhengShu, buchongShangpin: buchong };
}
/** 单据存证 */
async function tijiaoCunzheng(yonghu, shuru) {
    const { danzhengMingcheng, danzhengHash } = shuru;
    if (!danzhengMingcheng || !danzhengHash) {
        throw Object.assign(new Error('缺少单据名称或文件哈希'), { zhuangtai: 400 });
    }
    if (!/^[a-f0-9]{64}$/i.test(danzhengHash)) {
        throw Object.assign(new Error('文件哈希必须是 sha256 十六进制字符串'), { zhuangtai: 400 });
    }
    const shijian = qianming.qianmingJiaoyi(yonghu.juese, {
        leixing: qianming.JIAOYI_LEIXING.WENJIAN_CUNZHENG,
        suyuanMa: shuru.suyuanMa || '',
        danzhengMingcheng,
        danzhengHash: danzhengHash.toLowerCase(),
        beizhu: shuru.beizhu || '业务方提交单据存证',
        shijianchuo: shuru.shijianchuo || Date.now()
    });

    const jieguo = await lian.tijiaoJiaoyi(yonghu.juese, shijian);
    const kuai = jieguo.qukuai;
    zhixing(
        `INSERT OR REPLACE INTO cunzheng (shijianBianhao, danzhengMingcheng, danzhengHash, suyuanMa, caozuoJuese,
            shijianchuo, kuaiIndex, kuaiHash, chuangjianShijian)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            shijian.shijianBianhao,
            danzhengMingcheng,
            danzhengHash.toLowerCase(),
            shuru.suyuanMa || '',
            yonghu.juese,
            Number(shijian.shijianchuo),
            kuai.index,
            kuai.hash,
            new Date().toISOString()
        ]
    );

    rizhi.jilu({
        zhanghao: yonghu.zhanghao,
        juese: yonghu.juese,
        dongzuo: '单据存证',
        xiangqing: { danzhengMingcheng, danzhengHash, kuai: kuai.index }
    });

    return { cunzheng: chaxunYi('SELECT * FROM cunzheng WHERE shijianBianhao = ?', [shijian.shijianBianhao]), shijian, kuai };
}

/** 存证验真：同时检索独立单据存证与流转环节随附单据哈希 */
async function yanzhengCunzheng(wenjianHash) {
    const hash = String(wenjianHash || '').toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(hash)) {
        throw Object.assign(new Error('文件哈希格式不正确'), { zhuangtai: 400 });
    }
    const benDi = chaxun('SELECT * FROM cunzheng WHERE danzhengHash = ?', [hash]);
    const lianShang = (await lian.quQuanbuKuai()).flatMap((kuai) =>
        (kuai.jiaoyi || [])
            .filter(
                (jiaoyi) =>
                    (jiaoyi.leixing === 'wenjian_cunzheng' || jiaoyi.leixing === 'suyuan_huanjie') &&
                    String(jiaoyi.danzhengHash || '').toLowerCase() === hash
            )
            .map((jiaoyi) => ({
                shijianBianhao: jiaoyi.shijianBianhao,
                danzhengMingcheng: jiaoyi.danzhengMingcheng || (jiaoyi.huanjieMingcheng ? `${jiaoyi.huanjieMingcheng}随附单据` : '未命名单据'),
                danzhengHash: String(jiaoyi.danzhengHash || '').toLowerCase(),
                suyuanMa: jiaoyi.suyuanMa || '',
                huanjie: jiaoyi.huanjie || '',
                huanjieMingcheng: jiaoyi.huanjieMingcheng || '',
                laiyuan: jiaoyi.leixing === 'wenjian_cunzheng' ? 'cunzheng' : 'huanjie',
                caozuoJuese: jiaoyi.caozuoJuese,
                qiyeMingcheng: jiaoyi.qiyeMingcheng || '',
                shijianchuo: jiaoyi.shijianchuo,
                kuaiIndex: kuai.index,
                kuaiHash: kuai.hash,
                qianmingYouxiao: qianming.jiaoyanJiaoyiQianming(jiaoyi) === null
            }))
    );
    return {
        wenjianHash: hash,
        cunzai: lianShang.length > 0,
        lianShang,
        suoyinJilu: benDi,
        jielun: lianShang.length > 0 ? '文件哈希已上链存证，内容完整未被篡改' : '未在链上找到该文件哈希，存证不存在或文件已被修改'
    };
}

/** 存证列表 */
function liebiaoCunzheng({ guanjianzi = '', xianzhi = 100 } = {}) {
    const canshu = [];
    let sql = 'SELECT * FROM cunzheng';
    if (guanjianzi) {
        sql += ' WHERE danzhengMingcheng LIKE ? OR danzhengHash LIKE ? OR suyuanMa LIKE ?';
        canshu.push(`%${guanjianzi}%`, `%${guanjianzi}%`, `%${guanjianzi}%`);
    }
    sql += ' ORDER BY shijianchuo DESC LIMIT ?';
    canshu.push(Number(xianzhi) || 100);
    return chaxun(sql, canshu);
}

module.exports = {
    ZHUANGTAI_BIAO,
    liebiaoShangpin,
    quShangpin,
    chuangjianShangpin,
    tijiaoHuanjie,
    chaxunSuyuan,
    zhongjianSuoyin,
    tijiaoCunzheng,
    yanzhengCunzheng,
    liebiaoCunzheng,
    jisuanZhuangtai
};
