/**
 * Merkle 树工具
 * ------------------------------------------------------------------
 * 区块头只保存一棵 Merkle 树的根哈希（merkleGen），区块体保存交易列表。
 * 好处：
 *   1. 任何一笔交易被篡改都会导致根哈希变化，区块头即可发现；
 *   2. 轻节点/前端只需拿到 O(log n) 条 Merkle 路径就能验证某笔交易在链上，
 *      不必下载整个区块（区块浏览器中的“存证证明”即基于此）。
 */
const crypto = require('crypto');
const { guifanHuaJson } = require('./guifanHua');

function sha256(neirong) {
    return crypto.createHash('sha256').update(neirong).digest('hex');
}

/** 计算一笔交易的叶子哈希：对规范化 JSON 求 sha256 */
function jisuanYeziHash(jiaoyi) {
    return sha256(guifanHuaJson(jiaoyi));
}

/** 两两拼接求父哈希（带分隔符，避免不同拼接产生相同字符串） */
function jisuanFuhash(you, zuo) {
    return sha256(`${you}|${zuo}`);
}

/**
 * 计算 Merkle 根
 * @param {string[]} yeziHashes 叶子哈希数组
 * @returns {string} 根哈希（空数组返回 64 个 0，代表空区块）
 */
function jisuanMerkleGen(yeziHashes) {
    if (!Array.isArray(yeziHashes) || yeziHashes.length === 0) {
        return '0'.repeat(64);
    }
    let ceng = yeziHashes.slice();
    while (ceng.length > 1) {
        const xiayiceng = [];
        for (let i = 0; i < ceng.length; i += 2) {
            const zuo = ceng[i];
            // 奇数个节点时复制最后一个节点补齐（比特币同样处理）
            const you = i + 1 < ceng.length ? ceng[i + 1] : ceng[i];
            xiayiceng.push(jisuanFuhash(zuo, you));
        }
        ceng = xiayiceng;
    }
    return ceng[0];
}

/**
 * 生成某笔交易的 Merkle 证明路径
 * @param {string[]} yeziHashes 全部叶子哈希
 * @param {number} suoyin 目标交易下标
 * @returns {{weizhi: 'left'|'right', zhi: string}[]}
 */
function shengchengMerkleZhengju(yeziHashes, suoyin) {
    if (!Array.isArray(yeziHashes) || yeziHashes.length === 0) {
        return [];
    }
    if (suoyin < 0 || suoyin >= yeziHashes.length) {
        throw new Error('Merkle 证明下标越界');
    }

    const zhengju = [];
    let ceng = yeziHashes.slice();
    let dangqian = suoyin;

    while (ceng.length > 1) {
        const xiongdi = dangqian % 2 === 0 ? dangqian + 1 : dangqian - 1;
        const cunzai = xiongdi < ceng.length;

        // 兄弟节点不存在时（奇数补齐）记录自身哈希，与根计算逻辑保持一致
        zhengju.push({
            weizhi: dangqian % 2 === 0 ? 'right' : 'left',
            zhi: cunzai ? ceng[xiongdi] : ceng[dangqian]
        });

        const xiayiceng = [];
        for (let i = 0; i < ceng.length; i += 2) {
            const zuo = ceng[i];
            const you = i + 1 < ceng.length ? ceng[i + 1] : ceng[i];
            xiayiceng.push(jisuanFuhash(zuo, you));
        }
        ceng = xiayiceng;
        dangqian = Math.floor(dangqian / 2);
    }

    return zhengju;
}

/**
 * 校验 Merkle 证明：由叶子哈希与路径重算根，与区块头根哈希比对
 */
function jiaoyanMerkleZhengju(yeziHash, zhengju, genHash) {
    if (!Array.isArray(zhengju)) {
        return false;
    }
    let dangqian = yeziHash;
    for (const bu of zhengju) {
        if (!bu || typeof bu.zhi !== 'string') {
            return false;
        }
        dangqian = bu.weizhi === 'left' ? jisuanFuhash(bu.zhi, dangqian) : jisuanFuhash(dangqian, bu.zhi);
    }
    return dangqian === genHash;
}

module.exports = {
    sha256,
    jisuanYeziHash,
    jisuanMerkleGen,
    shengchengMerkleZhengju,
    jiaoyanMerkleZhengju
};
