/**
 * 测试辅助：构造并签名一笔真实的联盟链交易
 */
const path = require('path');
const fs = require('fs');
const { qianmingShijian } = require('../chain/qianmingJiaoyan.js');
const guizeHetong = require('../chain/guizeHetong.js');

const MIYAO_LUJING = path.resolve(__dirname, '..', '..', 'backend', 'config', 'miyao.json');
const miyao = JSON.parse(fs.readFileSync(MIYAO_LUJING, 'utf8'));

let liushui = 0;

function suijiBianhao() {
    liushui += 1;
    return `SJ-TEST-${Date.now()}-${String(liushui).padStart(3, '0')}`;
}

/**
 * 构造一笔溯源环节交易并签名
 */
function zaoHuanjieJiaoyi({
    juese = 'gongyingshang',
    suyuanMa = 'FTP-2026-0001',
    huanjie = 'haiwai_caiji',
    shijianchuo = Date.now(),
    fugaicong = {},
    qianming = true
} = {}) {
    const dingyi = guizeHetong.quHuanjie(huanjie);
    const jichu = {
        leixing: 'suyuan_huanjie',
        shijianBianhao: suijiBianhao(),
        suyuanMa,
        shangpinBianma: 'SP-2026-0001',
        shangpinMingcheng: '澳洲进口成人奶粉',
        guige: '900g/罐',
        pici: 'PC-20260101',
        yuanchandi: '澳大利亚·墨尔本',
        shuliang: 1200,
        danwei: '罐',
        huanjie,
        huanjieMingcheng: dingyi ? dingyi.mingcheng : huanjie,
        caozuoJuese: juese,
        gongyao: miyao[juese].gongyao,
        qiyeId: miyao[juese].qiyeId,
        qiyeMingcheng: '测试企业',
        didian: '墨尔本工厂',
        danzhengMingcheng: '出口报关单',
        danzhengHash: 'a'.repeat(64),
        beizhu: '测试数据',
        shuzi: { wendu: 4.5, kuwei: 'A-01', fangxingHao: 'HG-2026-0001', shouhuoren: '海口综保直营店' },
        shijianchuo
    };
    const zhengwen = { ...jichu, ...fugaicong };
    return qianming ? qianmingShijian(zhengwen, miyao[juese].siyao) : zhengwen;
}

/** 构造存证交易 */
function zaoCunzhengJiaoyi() {
    return qianmingShijian(
        {
            leixing: 'wenjian_cunzheng',
            shijianBianhao: suijiBianhao(),
            caozuoJuese: 'jianguan',
            gongyao: miyao.jianguan.gongyao,
            qiyeId: miyao.jianguan.qiyeId,
            danzhengMingcheng: '抽检报告.pdf',
            danzhengHash: 'b'.repeat(64),
            shijianchuo: Date.now(),
            beizhu: '存证测试'
        },
        miyao.jianguan.siyao
    );
}

/** 走完 6 个环节的完整链 */
function zaoWanzhengLiucheng(suyuanMa = 'FTP-2026-0001') {
    const jueseYuHuanjie = [
        ['gongyingshang', 'haiwai_caiji'],
        ['gongyingshang', 'chuchang_beian'],
        ['wuliu', 'guoji_wuliu'],
        ['wuliu', 'baoshui_ruku'],
        ['haiguan', 'haiguan_fangxing'],
        ['wuliu', 'guonei_tihuo']
    ];
    return jueseYuHuanjie.map(([juese, huanjie], suoyin) =>
        zaoHuanjieJiaoyi({
            juese,
            huanjie,
            suyuanMa,
            shijianchuo: Date.now() + suoyin * 1000
        })
    );
}

module.exports = { miyao, zaoHuanjieJiaoyi, zaoCunzhengJiaoyi, zaoWanzhengLiucheng, suijiBianhao };
