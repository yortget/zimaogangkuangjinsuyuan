/**
 * 解析节点启动参数
 * ------------------------------------------------------------------
 * 用法：node ./index.js --juese gongyingshang --p2p 2727 --api 3001 [--peers 127.0.0.1:2727,...]
 */
function jiexiQidongCanshu(canShuLiebiao = []) {
    const jieguo = {
        juese: null,
        p2pDuankou: null,
        apiDuankou: null,
        linjuLieBiao: [],
        bangzhu: false
    };

    for (let i = 0; i < canShuLiebiao.length; i++) {
        const dangqian = canShuLiebiao[i];
        const xiayige = canShuLiebiao[i + 1];

        if (dangqian === '--juese' && xiayige) {
            jieguo.juese = xiayige;
            i++;
        } else if (dangqian === '--p2p' && xiayige) {
            jieguo.p2pDuankou = Number(xiayige);
            i++;
        } else if (dangqian === '--api' && xiayige) {
            jieguo.apiDuankou = Number(xiayige);
            i++;
        } else if (dangqian === '--peers' && xiayige) {
            jieguo.linjuLieBiao = xiayige
                .split(',')
                .map((xiang) => xiang.trim())
                .filter(Boolean);
            i++;
        } else if (dangqian === '--help' || dangqian === '-h') {
            jieguo.bangzhu = true;
        }
    }

    return jieguo;
}

module.exports = { jiexiQidongCanshu };
