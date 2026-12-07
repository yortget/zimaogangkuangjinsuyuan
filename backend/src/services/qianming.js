/**
 * 业务方签名服务
 * ------------------------------------------------------------------
 * 直接复用链端 contracts/chain/qianmingJiaoyan.js 的规范化拼接与签名实现，
 * 保证“后端签名 / 链端验签”使用同一份代码、同一套字段顺序，杜绝口径不一致。
 *
 * 演示环境私钥保存在 backend/config/miyao.json；生产环境应使用 HSM/KMS。
 */
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { lianMulu, miyaoLujing } = require('../peizhi');

const qianming = require(path.join(lianMulu, 'qianmingJiaoyan.js'));
const guizeHetong = require(path.join(lianMulu, 'guizeHetong.js'));
const lianmeng = require(path.join(lianMulu, 'lianmengPeizhi.js'));

let miyaoBiao = null;

function duquMiyao() {
    if (miyaoBiao) {
        return miyaoBiao;
    }
    if (!fs.existsSync(miyaoLujing)) {
        throw new Error('未找到业务方私钥，请先执行 node contracts/scripts/shengchengMiYao.js');
    }
    miyaoBiao = JSON.parse(fs.readFileSync(miyaoLujing, 'utf8'));
    return miyaoBiao;
}

/** 生成事件编号：SJ-年月日时分秒-4位随机 */
function shengchengShijianBianhao(qianzhui = 'SJ') {
    const shijian = new Date();
    const bu = [
        shijian.getFullYear(),
        String(shijian.getMonth() + 1).padStart(2, '0'),
        String(shijian.getDate()).padStart(2, '0')
    ].join('');
    const shi = [
        String(shijian.getHours()).padStart(2, '0'),
        String(shijian.getMinutes()).padStart(2, '0'),
        String(shijian.getSeconds()).padStart(2, '0')
    ].join('');
    return `${qianzhui}-${bu}${shi}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

/** 生成商品溯源码：FTP-年份-4位流水 */
function shengchengSuyuanMa(liushui) {
    return `FTP-${new Date().getFullYear()}-${String(liushui).padStart(4, '0')}`;
}

/** sha256 十六进制 */
function sha256(wenben) {
    return crypto.createHash('sha256').update(wenben).digest('hex');
}

/**
 * 构造并签名一笔交易
 * @param {string} juese 业务方角色
 * @param {object} ziduan 业务字段（不含 caozuoJuese/gongyao/qianming）
 */
function qianmingJiaoyi(juese, ziduan) {
    const miyao = duquMiyao()[juese];
    if (!miyao) {
        throw new Error(`角色 ${juese} 没有可用的签名私钥`);
    }
    const jiedian = lianmeng.quJiedianPeizhi(juese);
    const zhengwen = {
        shijianBianhao: ziduan.shijianBianhao || shengchengShijianBianhao(),
        suyuanMa: ziduan.suyuanMa || '',
        shangpinBianma: ziduan.shangpinBianma || '',
        shangpinMingcheng: ziduan.shangpinMingcheng || '',
        guige: ziduan.guige || '',
        pici: ziduan.pici || '',
        yuanchandi: ziduan.yuanchandi || '',
        shuliang: Number(ziduan.shuliang || 0),
        danwei: ziduan.danwei || '',
        huanjie: ziduan.huanjie || '',
        huanjieMingcheng: ziduan.huanjieMingcheng || '',
        caozuoJuese: juese,
        gongyao: miyao.gongyao,
        qiyeId: jiedian.qiyeId,
        qiyeMingcheng: jiedian.qiyeMingcheng,
        didian: ziduan.didian || '',
        danzhengMingcheng: ziduan.danzhengMingcheng || '',
        danzhengHash: ziduan.danzhengHash || '',
        beizhu: ziduan.beizhu || '',
        shuzi: ziduan.shuzi || {},
        shijianchuo: Number(ziduan.shijianchuo || Date.now()),
        leixing: ziduan.leixing || guizeHetong.JIAOYI_LEIXING.SUYUAN_HUANJIE
    };
    return qianming.qianmingShijian(zhengwen, miyao.siyao);
}

/** 本地校验一笔链上交易的签名（用于溯源页“验真”） */
function jiaoyanJiaoyiQianming(jiaoyi) {
    return qianming.syJiaoyanShijianQianming(jiaoyi, true);
}

module.exports = {
    duquMiyao,
    shengchengShijianBianhao,
    shengchengSuyuanMa,
    sha256,
    qianmingJiaoyi,
    qianmingShijian: qianming.qianmingShijian,
    jiaoyanJiaoyiQianming,
    jisuanShijianZhaiyao: qianming.jisuanShijianZhaiyao,
    quHuanjie: guizeHetong.quHuanjie,
    HUANJIE_DINGYI: guizeHetong.HUANJIE_DINGYI,
    JIAOYI_LEIXING: guizeHetong.JIAOYI_LEIXING,
    quChengyuanBiao: lianmeng.quChengyuanBiao,
    quXieyiCanshu: lianmeng.quXieyiCanshu
};
