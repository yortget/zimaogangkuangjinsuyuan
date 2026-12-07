/**
 * 本地账本持久化
 * ------------------------------------------------------------------
 * 每个联盟节点把整条链保存为自己的 JSON 账本文件，节点重启后自动加载，
 * 保证“断电不丢链”。写入采用“临时文件 + 原子重命名”，避免进程中途退出
 * 留下半截 JSON 导致账本损坏；同时保留上一版本的 .bak 备份。
 */
const fs = require('fs');
const path = require('path');

/** 确保存储目录存在，不存在时自动递归创建 */
function querenMuluCunzai(muluLujing) {
    if (!fs.existsSync(muluLujing)) {
        fs.mkdirSync(muluLujing, { recursive: true });
    }
}

/**
 * 读取本地账本
 * @param {string} cunchuLujing 账本文件路径
 * @returns {Array|null} 区块数组；文件不存在返回 null
 */
function syDuquQukuailian(cunchuLujing) {
    if (!cunchuLujing || !fs.existsSync(cunchuLujing)) {
        return null;
    }
    try {
        const yuanshi = fs.readFileSync(cunchuLujing, 'utf8').trim();
        if (!yuanshi) {
            return null;
        }
        const jieguo = JSON.parse(yuanshi);
        // 兼容两种历史格式：[区块...] 或 { banben, lian: [区块...] }
        const lian = Array.isArray(jieguo) ? jieguo : jieguo.lian;
        if (!Array.isArray(lian) || lian.length === 0) {
            return null;
        }
        return lian;
    } catch (err) {
        console.log('=-=-=-=-=-=', `账本文件解析失败: ${err.message}`);
        return null;
    }
}

/** 读取账本文件中的元信息（没有则返回默认值） */
function syDuquLianXinxi(cunchuLujing) {
    if (!cunchuLujing || !fs.existsSync(cunchuLujing)) {
        return { banben: 1, gengxinShijian: null };
    }
    try {
        const jieguo = JSON.parse(fs.readFileSync(cunchuLujing, 'utf8'));
        return jieguo.xinxi || { banben: 1, gengxinShijian: null };
    } catch (err) {
        return { banben: 1, gengxinShijian: null };
    }
}

/**
 * 保存本地账本（原子写入）
 * @param {string} cunchuLujing 账本文件路径
 * @param {Array} lian 区块数组
 */
function syBaocunQukuailian(cunchuLujing, lian) {
    if (!cunchuLujing) {
        return;
    }
    const mulu = path.dirname(cunchuLujing);
    querenMuluCunzai(mulu);
    const linshi = `${cunchuLujing}.tmp`;
    const neirong = JSON.stringify(
        {
            xinxi: {
                banben: 1,
                qukuaiShu: lian.length,
                zuixinHash: lian.length ? lian[lian.length - 1].hash : null,
                gengxinShijian: new Date().toISOString()
            },
            lian
        },
        null,
        2
    );
    fs.writeFileSync(linshi, neirong, 'utf8');
    // 先备份上一版本，再做原子替换
    if (fs.existsSync(cunchuLujing)) {
        try {
            fs.copyFileSync(cunchuLujing, `${cunchuLujing}.bak`);
        } catch (err) {
            console.log('=-=-=-=-=-=', `账本备份失败: ${err.message}`);
        }
    }
    fs.renameSync(linshi, cunchuLujing);
}

/** 清空账本文件（仅用于演示重置） */
function syQingkongZhangben(cunchuLujing) {
    if (!cunchuLujing) {
        return;
    }
    for (const lujing of [cunchuLujing, `${cunchuLujing}.bak`]) {
        if (fs.existsSync(lujing)) {
            fs.unlinkSync(lujing);
        }
    }
}

module.exports = {
    querenMuluCunzai,
    syDuquQukuailian,
    syDuquLianXinxi,
    syBaocunQukuailian,
    syQingkongZhangben
};
