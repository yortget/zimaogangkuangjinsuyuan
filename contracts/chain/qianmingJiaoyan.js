/**
 * 链端 Ed25519 数字签名与公钥白名单校验
 * ------------------------------------------------------------------
 * 联盟链要求“谁写入、谁签名、谁负责”：
 *   业务方在提交溯源事件前，用自己的私钥对事件内容签名；
 *   任一节点收到交易/区块后，都用事件中携带的公钥复验签名，
 *   并校验该公钥是否属于链端白名单里已备案的联盟成员（准入控制）。
 *
 * 签名对象：与后端完全一致的规范待签名原文（固定字段顺序，排除 gongyao 与 qianming），
 * 固定字段顺序可避免不同进程 JSON 键序不同导致的签名随机失败。
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { guifanHuaJson } = require('./guifanHua');

// 由业务后端同步过来的纯公钥名单（不含私钥），支持先后启动、动态读取
const baimingdanWenjian = path.join(__dirname, '..', 'keys', 'gongyaoBaimingdan.json');

let baimingdanHuancun = null;
let baimingdanXiugaiShijian = 0;

/**
 * 动态读取角色公钥名单（支持后端先/后启动，无需重启链节点）
 * @returns {object|null} 角色 -> { gongyao, qiyeId, yunxuHuanjie, ... }
 */
function duquGongyaoBaimingdan() {
    if (!fs.existsSync(baimingdanWenjian)) {
        return null;
    }
    try {
        const xiugaiShijian = fs.statSync(baimingdanWenjian).mtimeMs;
        if (baimingdanHuancun && xiugaiShijian === baimingdanXiugaiShijian) {
            return baimingdanHuancun;
        }
        const wenben = fs.readFileSync(baimingdanWenjian, 'utf8');
        if (!wenben.trim()) {
            return null;
        }
        baimingdanHuancun = JSON.parse(wenben);
        baimingdanXiugaiShijian = xiugaiShijian;
        return baimingdanHuancun;
    } catch (err) {
        console.log('=-=-=-=-=-=-=', '读取公钥名单失败:', err.message);
        return null;
    }
}

/**
 * 与后端完全一致的规范待签名原文拼接（固定字段顺序，排除 gongyao 与 qianming）
 * 注意：新增业务字段时必须同步修改 backend/src/services/qianming.js 中的同名字段表
 */
const QIANMING_ZIDUAN = [
    'shijianBianhao',
    'suyuanMa',
    'shangpinBianma',
    'shangpinMingcheng',
    'guige',
    'pici',
    'yuanchandi',
    'shuliang',
    'danwei',
    'huanjie',
    'huanjieMingcheng',
    'caozuoJuese',
    'qiyeId',
    'qiyeMingcheng',
    'didian',
    'danzhengMingcheng',
    'danzhengHash',
    'beizhu',
    'shuzi',
    'shijianchuo',
    'leixing'
];

function pinjieDaiQianmingWenben(shijian) {
    const guifanDuixiang = {};
    for (const ziduan of QIANMING_ZIDUAN) {
        const zhi = shijian[ziduan];
        if (ziduan === 'shijianchuo' || ziduan === 'shuliang') {
            guifanDuixiang[ziduan] = zhi === undefined || zhi === null ? 0 : Number(zhi);
        } else if (ziduan === 'shuzi') {
            guifanDuixiang[ziduan] = zhi && typeof zhi === 'object' ? zhi : {};
        } else {
            guifanDuixiang[ziduan] = zhi === undefined || zhi === null ? '' : String(zhi);
        }
    }
    return guifanHuaJson(guifanDuixiang);
}

/** 判断区块载荷是否属于自贸港业务溯源/存证事件 */
function shifouYewuShijian(data) {
    return Boolean(
        data &&
            typeof data === 'object' &&
            !Array.isArray(data) &&
            data.caozuoJuese &&
            (data.huanjie || data.leixing === 'wenjian_cunzheng')
    );
}

/** 事件摘要（sha256），用于索引、日志与区块浏览器展示 */
function jisuanShijianZhaiyao(shijian) {
    return crypto.createHash('sha256').update(pinjieDaiQianmingWenben(shijian)).digest('hex');
}

/** 生成 Ed25519 密钥对，统一用 DER(base64) 表示，方便存 JSON / 走网络 */
function shengchengMiyaoDui() {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
    return {
        gongyao: publicKey.export({ format: 'der', type: 'spki' }).toString('base64'),
        siyao: privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64')
    };
}

/** DER(base64) 公钥 -> KeyObject */
function jiexiGongyao(gongyao) {
    return crypto.createPublicKey({ key: Buffer.from(gongyao, 'base64'), format: 'der', type: 'spki' });
}

/** DER(base64) 私钥 -> KeyObject */
function jiexiSiyao(siyao) {
    return crypto.createPrivateKey({ key: Buffer.from(siyao, 'base64'), format: 'der', type: 'pkcs8' });
}

/** 对事件签名，返回带 qianming 字段的新对象 */
function qianmingShijian(shijian, siyao) {
    const daiQianming = pinjieDaiQianmingWenben(shijian);
    const qianming = crypto.sign(null, Buffer.from(daiQianming, 'utf8'), jiexiSiyao(siyao));
    return { ...shijian, qianming: qianming.toString('base64') };
}

/**
 * 公共能力：校验单条溯源事件的 Ed25519 数字签名与角色权限
 * @param {object|Array} shijian 区块 data 载荷 / 单笔交易 / 交易数组
 * @param {boolean} qiangzhiQianming true 表示业务事件必须携带签名（新块入口）
 * @returns {string|null} 合法返回 null，不合法返回中文错误原因
 */
function syJiaoyanShijianQianming(shijian, qiangzhiQianming = false) {
    // 兼容区块体为数组（多笔交易打包）的情况
    if (Array.isArray(shijian)) {
        for (let i = 0; i < shijian.length; i++) {
            const cuowu = syJiaoyanShijianQianming(shijian[i], qiangzhiQianming);
            if (cuowu) {
                return `第 ${i + 1} 笔交易: ${cuowu}`;
            }
        }
        return null;
    }
    if (shijian && Array.isArray(shijian.jiaoyi)) {
        return syJiaoyanShijianQianming(shijian.jiaoyi, qiangzhiQianming);
    }

    if (!shifouYewuShijian(shijian)) {
        return null;
    }

    const baimingdan = duquGongyaoBaimingdan();
    if (!baimingdan) {
        // 尚未初始化白名单时不阻断单机测试
        return null;
    }

    const youQianming = Boolean(shijian.qianming || shijian.gongyao);
    if (!youQianming) {
        if (qiangzhiQianming) {
            return '业务溯源事件缺少角色数字签名（gongyao / qianming），链端拒绝直接上链';
        }
        // 兼容早期已落盘的历史无签名区块
        return null;
    }

    if (!shijian.gongyao || !shijian.qianming) {
        return '数字签名信息不完整（缺少 gongyao 或 qianming）';
    }

    const jueseJilu = baimingdan[shijian.caozuoJuese];
    if (!jueseJilu) {
        return `未知或未授权的角色身份：${shijian.caozuoJuese}`;
    }

    if (shijian.gongyao !== jueseJilu.gongyao) {
        return `角色 ${shijian.caozuoJuese} 的公钥与链端白名单不匹配（疑似伪造身份）`;
    }

    if (shijian.huanjie && Array.isArray(jueseJilu.yunxuHuanjie) && jueseJilu.yunxuHuanjie.length > 0) {
        if (!jueseJilu.yunxuHuanjie.includes(shijian.huanjie)) {
            return `链端权限拦截：角色 ${shijian.caozuoJuese} 无权签发环节 ${shijian.huanjie}`;
        }
    }

    try {
        const daiQianmingWenben = pinjieDaiQianmingWenben(shijian);
        const yanzhengTongguo = crypto.verify(
            null,
            Buffer.from(daiQianmingWenben, 'utf8'),
            jiexiGongyao(jueseJilu.gongyao),
            Buffer.from(shijian.qianming, 'base64')
        );
        if (!yanzhengTongguo) {
            return 'Ed25519 数字签名验证失败（事件内容被篡改或非本人私钥签发）';
        }
    } catch (err) {
        return `数字签名格式非法：${err.message}`;
    }

    return null;
}

module.exports = {
    baimingdanWenjian,
    QIANMING_ZIDUAN,
    duquGongyaoBaimingdan,
    shifouYewuShijian,
    pinjieDaiQianmingWenben,
    jisuanShijianZhaiyao,
    shengchengMiyaoDui,
    jiexiGongyao,
    jiexiSiyao,
    qianmingShijian,
    syJiaoyanShijianQianming
};
