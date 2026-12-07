/**
 * 规范化 JSON 序列化（RFC 8785 简化版）
 * ------------------------------------------------------------------
 * 数字签名与哈希必须建立在【字节级完全一致】的序列化结果上，
 * 否则同一份数据在不同节点上 JSON.stringify 的键顺序不同，
 * 会导致签名验证随机失败（跨节点验签失败是联盟链最常见的问题）。
 *
 * 因此本项目所有待签名数据、哈希计算统一走 guifanHuaJson()：
 *   1. 对象键按字典序排序；
 *   2. 丢弃 undefined 值；
 *   3. 数组保持原顺序；
 *   4. 不输出多余空格。
 */

function paixuDuixiang(duixiang) {
    if (Array.isArray(duixiang)) {
        return duixiang.map((xiang) => paixuDuixiang(xiang));
    }
    if (duixiang && typeof duixiang === 'object') {
        const jieguo = {};
        Object.keys(duixiang)
            .sort()
            .forEach((jian) => {
                if (duixiang[jian] !== undefined) {
                    jieguo[jian] = paixuDuixiang(duixiang[jian]);
                }
            });
        return jieguo;
    }
    return duixiang;
}

function guifanHuaJson(shuju) {
    return JSON.stringify(paixuDuixiang(shuju));
}

module.exports = {
    paixuDuixiang,
    guifanHuaJson
};
