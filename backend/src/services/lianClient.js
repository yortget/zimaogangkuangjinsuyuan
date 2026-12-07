/**
 * 链端客户端
 * ------------------------------------------------------------------
 * 业务后端不直接操作链上文件，而是通过 4 个联盟节点的 HTTP API 提交交易、
 * 查询区块与状态。所有写请求都会经过链端二次验签与规则校验。
 *
 * 为保证“同一业务方的交易只由一个节点受理并出块”，提交请求按角色路由到
 * 对应节点；若该节点离线则自动降级到其它节点。所有提交串行化，避免并发分叉。
 */
const path = require('path');
const { lianMulu } = require('../peizhi');

const { quQuanbuJiedian, quJiedianPeizhi } = require(path.join(lianMulu, 'lianmengPeizhi.js'));

const JIEDIAN_LIEBIAO = quQuanbuJiedian();
let tijiaoLian = Promise.resolve();

/** 简单的 fetch 封装（带超时与友好错误） */
async function qingqiu(dizhi, luxian, xuanxiang = {}) {
    const chaoshi = xuanxiang.chaoshi || 8000;
    const canshu = {
        method: xuanxiang.method || 'GET',
        headers: { 'Content-Type': 'application/json', ...(xuanxiang.headers || {}) },
        signal: AbortSignal.timeout(chaoshi)
    };
    if (xuanxiang.body !== undefined) {
        canshu.body = JSON.stringify(xuanxiang.body);
    }
    const xiangying = await fetch(`${dizhi}${luxian}`, canshu);
    const wenben = await xiangying.text();
    let jieguo = null;
    try {
        jieguo = wenben ? JSON.parse(wenben) : null;
    } catch (err) {
        jieguo = { error: wenben };
    }
    if (!xiangying.ok) {
        const cuowu = new Error((jieguo && (jieguo.error || jieguo.message)) || `链端返回 ${xiangying.status}`);
        cuowu.zhuangtai = xiangying.status;
        throw cuowu;
    }
    return jieguo;
}

/** 全部联盟节点配置 */
function quJiedianLiebiao() {
    return JIEDIAN_LIEBIAO;
}

/** 按角色取节点配置 */
function quJiedian(juese) {
    return quJiedianPeizhi(juese) || JIEDIAN_LIEBIAO[0];
}

/**
 * 提交一笔已签名交易并等待出块
 * @param {string} juese 业务方角色（决定首选节点）
 * @param {object} jiaoyi 已签名交易
 */
function tijiaoJiaoyi(juese, jiaoyi) {
    const zhixing = async () => {
        const shouXuan = quJiedian(juese);
        const beixuan = [shouXuan, ...JIEDIAN_LIEBIAO.filter((xiang) => xiang.juese !== shouXuan.juese)];
        const cuowuLiebiao = [];
        for (const jiedian of beixuan) {
            try {
                const qukuai = await qingqiu(jiedian.apiDizhi, '/mineBlock', {
                    method: 'POST',
                    body: { data: jiaoyi },
                    chaoshi: 15000
                });
                return { qukuai, jiedian: jiedian.juese };
            } catch (err) {
                cuowuLiebiao.push(`${jiedian.juese}: ${err.message}`);
                // 链端明确拒绝（业务规则/签名问题）时不再重试其它节点
                if (err.zhuangtai === 400 || err.zhuangtai === 403) {
                    throw err;
                }
            }
        }
        throw new Error(`全部联盟节点不可用（${cuowuLiebiao.join('；')}）`);
    };

    // 串行提交，避免多个节点同时出块产生分叉
    const jieguo = tijiaoLian.then(zhixing, zhixing);
    tijiaoLian = jieguo.catch(() => {});
    return jieguo;
}

/** 从任一可用节点读取整条链 */
async function quQuanbuKuai() {
    const cuowuLiebiao = [];
    for (const jiedian of JIEDIAN_LIEBIAO) {
        try {
            return await qingqiu(jiedian.apiDizhi, '/blocks', { chaoshi: 10000 });
        } catch (err) {
            cuowuLiebiao.push(`${jiedian.juese}: ${err.message}`);
        }
    }
    throw new Error(`无法读取链上数据（${cuowuLiebiao.join('；')}）`);
}

/** 读取区块头列表 */
async function quKuaiTou() {
    for (const jiedian of JIEDIAN_LIEBIAO) {
        try {
            return await qingqiu(jiedian.apiDizhi, '/blocks/tous', { chaoshi: 8000 });
        } catch (err) {
            /* 尝试下一个节点 */
        }
    }
    return [];
}

/** 读取单个区块 */
async function quKuai(index) {
    for (const jiedian of JIEDIAN_LIEBIAO) {
        try {
            return await qingqiu(jiedian.apiDizhi, `/blocks/${index}`, { chaoshi: 8000 });
        } catch (err) {
            /* 尝试下一个节点 */
        }
    }
    return null;
}

/** 查询某溯源码在链上的全部交易 */
async function quLianShangSuyuan(suyuanMa) {
    for (const jiedian of JIEDIAN_LIEBIAO) {
        try {
            return await qingqiu(jiedian.apiDizhi, `/api/suyuan/${encodeURIComponent(suyuanMa)}`, {
                chaoshi: 8000
            });
        } catch (err) {
            /* 尝试下一个节点 */
        }
    }
    return null;
}

/** 查询某笔交易的 Merkle 证明 */
async function quJiaoyiZhengju(bianhao) {
    for (const jiedian of JIEDIAN_LIEBIAO) {
        try {
            return await qingqiu(jiedian.apiDizhi, `/api/jiaoyi/${encodeURIComponent(bianhao)}`, {
                chaoshi: 8000
            });
        } catch (err) {
            /* 尝试下一个节点 */
        }
    }
    return null;
}

/** 4 个节点的实时状态 */
async function quJiedianZhuangtai() {
    const renwu = JIEDIAN_LIEBIAO.map(async (jiedian) => {
        const kaishi = Date.now();
        try {
            const xinxi = await qingqiu(jiedian.apiDizhi, '/nodeinfo', { chaoshi: 3000 });
            return {
                juese: jiedian.juese,
                mingcheng: jiedian.mingcheng,
                qiyeId: jiedian.qiyeId,
                qiyeMingcheng: jiedian.qiyeMingcheng,
                yunxuHuanjie: jiedian.yunxuHuanjie || [],
                apiDizhi: jiedian.apiDizhi,
                p2pDuankou: jiedian.p2pDuankou,
                zaixian: true,
                yanchi: Date.now() - kaishi,
                ...xinxi
            };
        } catch (err) {
            return {
                juese: jiedian.juese,
                mingcheng: jiedian.mingcheng,
                qiyeId: jiedian.qiyeId,
                qiyeMingcheng: jiedian.qiyeMingcheng,
                yunxuHuanjie: jiedian.yunxuHuanjie || [],
                apiDizhi: jiedian.apiDizhi,
                p2pDuankou: jiedian.p2pDuankou,
                zaixian: false,
                cuowu: err.message
            };
        }
    });
    return Promise.all(renwu);
}

/** 触发所有节点向邻居同步 */
async function chufaTongbu() {
    const jieguo = [];
    for (const jiedian of JIEDIAN_LIEBIAO) {
        try {
            const fanhui = await qingqiu(jiedian.apiDizhi, '/sync', { method: 'POST', chaoshi: 5000 });
            jieguo.push({ juese: jiedian.juese, chenggong: true, xiaoxi: fanhui.message });
        } catch (err) {
            jieguo.push({ juese: jiedian.juese, chenggong: false, xiaoxi: err.message });
        }
    }
    // 稍等片刻让 TCP P2P 整链同步落地，前端刷新即可见自愈结果
    await new Promise((r) => setTimeout(r, 400));
    return jieguo;
}

/** 向指定节点发起防篡改自检扰动 */
async function cuangaiJiedian(juese) {
    const jiedian = quJiedian(juese);
    if (!jiedian) {
        throw Object.assign(new Error(`未找到角色节点：${juese}`), { zhuangtai: 404 });
    }
    return qingqiu(jiedian.apiDizhi, '/audit/tamper', { method: 'POST', chaoshi: 8000 });
}

/** 读取链上统计（优先取任一在线节点） */
async function quLianTongji() {
    for (const jiedian of JIEDIAN_LIEBIAO) {
        try {
            return await qingqiu(jiedian.apiDizhi, '/nodeinfo', { chaoshi: 3000 });
        } catch (err) {
            /* 尝试下一个 */
        }
    }
    return null;
}

module.exports = {
    qingqiu,
    quJiedianLiebiao,
    quJiedian,
    tijiaoJiaoyi,
    quQuanbuKuai,
    quKuaiTou,
    quKuai,
    quLianShangSuyuan,
    quJiaoyiZhengju,
    quJiedianZhuangtai,
    chufaTongbu,
    cuangaiJiedian,
    quLianTongji
};
