#!/usr/bin/env node
/**
 * 联盟成员密钥与公钥白名单生成脚本
 * ------------------------------------------------------------------
 * 为自贸港溯源联盟链的 4 个成员生成 Ed25519 密钥对，并写出两份配置：
 *   1. contracts/keys/gongyaoBaimingdan.json —— 链端公钥白名单（公开）
 *   2. backend/config/miyao.json             —— 业务方私钥（演示用，仅后端持有）
 *
 * 安全说明：生产环境私钥必须托管在 HSM / KMS / 硬件钱包中；
 *           本项目为本地教学演示，才把演示私钥落到本地配置文件。
 *
 * 用法：node contracts/scripts/shengchengMiYao.js [--force]
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const genMulu = path.resolve(__dirname, '..');
const xiangmuMulu = path.resolve(genMulu, '..');
const baimingdanLujing = path.join(genMulu, 'keys', 'gongyaoBaimingdan.json');
const miyaoLujing = path.join(xiangmuMulu, 'backend', 'config', 'miyao.json');

const CHENGYUAN_DINGYI = [
    {
        juese: 'gongyingshang',
        mingcheng: '海外供应商',
        qiyeId: 'QY-GYS-001',
        qiyeMingcheng: '澳洲南岭乳业（墨尔本）有限公司',
        apiDizhi: 'http://127.0.0.1:3001',
        p2pDuankou: 2727,
        yunxuHuanjie: ['haiwai_caiji', 'chuchang_beian'],
        zhize: '负责海外采购/生产备案与出口报关备案'
    },
    {
        juese: 'wuliu',
        mingcheng: '保税物流',
        qiyeId: 'QY-WL-002',
        qiyeMingcheng: '海口综保跨境物流有限公司',
        apiDizhi: 'http://127.0.0.1:3002',
        p2pDuankou: 2728,
        yunxuHuanjie: ['guoji_wuliu', 'baoshui_ruku', 'guonei_tihuo'],
        zhize: '负责国际干线运输、保税仓入库与国内配送提货'
    },
    {
        juese: 'haiguan',
        mingcheng: '自贸港海关',
        qiyeId: 'QY-HG-003',
        qiyeMingcheng: '海口海关驻综合保税区办事处',
        apiDizhi: 'http://127.0.0.1:3003',
        p2pDuankou: 2729,
        yunxuHuanjie: ['haiguan_fangxing'],
        zhize: '负责查验、征税与放行'
    },
    {
        juese: 'jianguan',
        mingcheng: '口岸监管平台',
        qiyeId: 'QY-JG-004',
        qiyeMingcheng: '海南自贸港口岸数字化监管中心',
        apiDizhi: 'http://127.0.0.1:3004',
        p2pDuankou: 2730,
        yunxuHuanjie: [],
        zhize: '联盟观察/审计节点，负责全链校验、同步兜底与抽检存证'
    }
];

function shengchengMiyaoDui() {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
    return {
        gongyao: publicKey.export({ format: 'der', type: 'spki' }).toString('base64'),
        siyao: privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64')
    };
}

/** 公钥指纹：对公钥字节求 sha256 后取前 16 位，便于人工核对 */
function gongyaoZhiwen(gongyao) {
    return crypto.createHash('sha256').update(Buffer.from(gongyao, 'base64')).digest('hex').slice(0, 16);
}

function zhixing() {
    const qiangzhi = process.argv.includes('--force');
    if (fs.existsSync(baimingdanLujing) && !qiangzhi) {
        console.log('检测到 contracts/keys/gongyaoBaimingdan.json 已存在，如需重新生成请加 --force');
        console.log('注意：重新生成后旧私钥立即失效，历史区块签名将无法通过校验。');
        return;
    }

    const baimingdan = {};
    const miyaoBiao = {};

    for (const dingyi of CHENGYUAN_DINGYI) {
        const { gongyao, siyao } = shengchengMiyaoDui();
        baimingdan[dingyi.juese] = {
            juese: dingyi.juese,
            mingcheng: dingyi.mingcheng,
            qiyeId: dingyi.qiyeId,
            qiyeMingcheng: dingyi.qiyeMingcheng,
            apiDizhi: dingyi.apiDizhi,
            p2pDuankou: dingyi.p2pDuankou,
            yunxuHuanjie: dingyi.yunxuHuanjie,
            zhize: dingyi.zhize,
            gongyao,
            gongyaoZhiwen: gongyaoZhiwen(gongyao)
        };
        miyaoBiao[dingyi.juese] = { qiyeId: dingyi.qiyeId, gongyao, siyao };
        console.log(`[ok] ${dingyi.mingcheng}  公钥指纹 ${gongyaoZhiwen(gongyao)}`);
    }

    fs.mkdirSync(path.dirname(baimingdanLujing), { recursive: true });
    fs.mkdirSync(path.dirname(miyaoLujing), { recursive: true });
    fs.writeFileSync(baimingdanLujing, JSON.stringify(baimingdan, null, 2), 'utf8');
    fs.writeFileSync(miyaoLujing, JSON.stringify(miyaoBiao, null, 2), 'utf8');

    console.log('');
    console.log('已生成：');
    console.log('  链端公钥白名单 -> ' + baimingdanLujing);
    console.log('  演示私钥       -> ' + miyaoLujing);
}

zhixing();
