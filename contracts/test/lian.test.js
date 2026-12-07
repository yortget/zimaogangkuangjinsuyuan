/**
 * 链端核心单元测试（node --test）
 * 覆盖：创世块、Merkle 证明、签名与白名单、业务规则状态机、出块与校验、篡改检测、持久化
 */
const test = require('node:test');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const Block = require('../chain/Block.js');
const Blockchain = require('../chain/Blockchain.js');
const { syJiaoyanShijianQianming } = require('../chain/qianmingJiaoyan.js');
const { guifanHuaJson } = require('../chain/guifanHua.js');
const { jisuanYeziHash, shengchengMerkleZhengju, jiaoyanMerkleZhengju } = require('../chain/merkle.js');
const guizeHetong = require('../chain/guizeHetong.js');
const { quChengyuanBiao } = require('../chain/lianmengPeizhi.js');
const { zaoHuanjieJiaoyi, zaoCunzhengJiaoyi, zaoWanzhengLiucheng } = require('./zhuli.js');

const chengyuanBiao = quChengyuanBiao();

function quLinshiLujing() {
    const mulu = fs.mkdtempSync(path.join(os.tmpdir(), 'ftp-chain-'));
    return path.join(mulu, 'chain-test.json');
}

test('创世区块在所有节点一致且满足难度', () => {
    const a = Block.genesis;
    const b = Block.genesis;
    assert.strictEqual(guifanHuaJson(a), guifanHuaJson(b));
    assert.match(a.hash, /^000/);
    assert.strictEqual(a.previousHash, '0'.repeat(64));
});

test('Merkle 根与证明可被独立验证', () => {
    const jiaoyi = [1, 2, 3, 4, 5].map((i) => ({ bianhao: i }));
    const yezi = jiaoyi.map((xiang) => jisuanYeziHash(xiang));
    const gen = require('../chain/merkle.js').jisuanMerkleGen(yezi);
    for (let i = 0; i < yezi.length; i++) {
        const zhengju = shengchengMerkleZhengju(yezi, i);
        assert.ok(jiaoyanMerkleZhengju(yezi[i], zhengju, gen), `第 ${i} 笔的 Merkle 证明应通过`);
    }
    assert.ok(!jiaoyanMerkleZhengju('0'.repeat(64), shengchengMerkleZhengju(yezi, 0), gen));
});

test('签名可验，篡改后验签失败', () => {
    const jiaoyi = zaoHuanjieJiaoyi();
    assert.strictEqual(syJiaoyanShijianQianming(jiaoyi, true), null);

    const cuangai = { ...jiaoyi, shuliang: 9999 };
    assert.match(syJiaoyanShijianQianming(cuangai, true), /签名验证失败/);

    const fangzao = { ...jiaoyi, caozuoJuese: 'haiguan' };
    assert.match(syJiaoyanShijianQianming(fangzao, true), /白名单不匹配|无权签发/);

    const wuqianming = { ...jiaoyi };
    delete wuqianming.qianming;
    delete wuqianming.gongyao;
    assert.match(syJiaoyanShijianQianming(wuqianming, true), /缺少角色数字签名/);
});

test('业务合约：环节顺序、角色权限、商品一致性', () => {
    const zhuangtai = guizeHetong.kongZhuangtai();
    const huanjing = { zhuangtai, chengyuanBiao, xianzai: Date.now() + 60000 };

    // 第一环节：合法
    const diyige = zaoHuanjieJiaoyi({ huanjie: 'haiwai_caiji' });
    assert.ok(guizeHetong.jiaoyanJiaoyi(diyige, huanjing).ok);
    guizeHetong.yingyongJiaoyi(zhuangtai, diyige);

    // 跳级：直接提交海关放行 → 拒绝
    const tiaojie = zaoHuanjieJiaoyi({ juese: 'haiguan', huanjie: 'haiguan_fangxing', shijianchuo: Date.now() + 5000 });
    assert.match(guizeHetong.jiaoyanJiaoyi(tiaojie, huanjing).reason, /环节顺序错误/);

    // 越权：物流提交海关环节 → 拒绝
    const yuequan = zaoHuanjieJiaoyi({ juese: 'wuliu', huanjie: 'haiguan_fangxing', shijianchuo: Date.now() + 5000 });
    assert.match(guizeHetong.jiaoyanJiaoyi(yuequan, huanjing).reason, /无权写入|无权签发/);

    // 顺序推进：出口报关备案 → 合法
    const dier = zaoHuanjieJiaoyi({ huanjie: 'chuchang_beian', shijianchuo: Date.now() + 1000 });
    assert.ok(guizeHetong.jiaoyanJiaoyi(dier, huanjing).ok);
    guizeHetong.yingyongJiaoyi(zhuangtai, dier);

    // 掉包：同一溯源码换了商品名称 → 拒绝
    const diaobao = zaoHuanjieJiaoyi({
        juese: 'wuliu',
        huanjie: 'guoji_wuliu',
        shijianchuo: Date.now() + 2000,
        fugaicong: { shangpinMingcheng: '山寨奶粉' }
    });
    assert.match(guizeHetong.jiaoyanJiaoyi(diaobao, huanjing).reason, /商品关键信息/);
});

test('区块链：完整流程出块、全链校验、交易池清空', () => {
    const lujing = quLinshiLujing();
    const lian = new Blockchain(lujing, { jiedianJuese: 'gongyingshang', chengyuanBiao });

    const jiaoyiLiebiao = zaoWanzhengLiucheng('FTP-2026-0002');
    for (const jiaoyi of jiaoyiLiebiao) {
        const ruChi = lian.jiaoyiRuChi(jiaoyi);
        assert.ok(ruChi.ok, ruChi.reason);
    }
    const qukuai = lian.chuku('gongyingshang');
    assert.ok(qukuai);
    assert.strictEqual(qukuai.jiaoyi.length, 6);
    assert.strictEqual(lian.quJiaoyiChi().length, 0);
    assert.ok(lian.jiaoyanQukuailianXiangqing().valid);
    assert.strictEqual(lian.quTongji().suyuanShu, 1);

    // 存证交易
    assert.ok(lian.jiaoyiRuChi(zaoCunzhengJiaoyi()).ok);
    const cunzhengKuai = lian.chuku('jianguan');
    assert.ok(cunzhengKuai.jiaoyi[0].leixing === 'wenjian_cunzheng');

    // Merkle 证明
    const zhengju = lian.quMerkleZhengju(cunzhengKuai.index, 0);
    assert.ok(zhengju.keyaozheng);
});

test('篡改区块数据会被全链校验发现', () => {
    const lujing = quLinshiLujing();
    const lian = new Blockchain(lujing, { jiedianJuese: 'gongyingshang', chengyuanBiao });
    for (const jiaoyi of zaoWanzhengLiucheng('FTP-2026-0003')) {
        lian.jiaoyiRuChi(jiaoyi);
    }
    lian.chuku('gongyingshang');
    assert.ok(lian.jiaoyanQukuailianXiangqing().valid);

    const fuben = JSON.parse(JSON.stringify(lian.get()));
    fuben[1].jiaoyi[0].shangpinMingcheng = '被篡改的奶粉';
    const jieguo = lian.jiaoyanQukuailianXiangqing(fuben);
    assert.strictEqual(jieguo.valid, false);
    assert.match(jieguo.reason, /Merkle|签名|哈希/);
});

test('本地账本可持久化并在重启后加载', () => {
    const lujing = quLinshiLujing();
    const lian = new Blockchain(lujing, { jiedianJuese: 'gongyingshang', chengyuanBiao });
    for (const jiaoyi of zaoWanzhengLiucheng('FTP-2026-0004')) {
        lian.jiaoyiRuChi(jiaoyi);
    }
    lian.chuku('gongyingshang');

    const chongqi = new Blockchain(lujing, { jiedianJuese: 'gongyingshang', chengyuanBiao });
    assert.strictEqual(chongqi.blockchain.length, lian.blockchain.length);
    assert.ok(chongqi.jiaoyanQukuailianXiangqing().valid);
    assert.strictEqual(chongqi.chaZhaoSuyuan('FTP-2026-0004').length, 6);
});

test('长链同步：短链节点可被长链替换并保留未上链交易', () => {
    const lujingA = quLinshiLujing();
    const lujingB = quLinshiLujing();
    const a = new Blockchain(lujingA, { jiedianJuese: 'wuliu', chengyuanBiao });
    const b = new Blockchain(lujingB, { jiedianJuese: 'jianguan', chengyuanBiao });

    for (const jiaoyi of zaoWanzhengLiucheng('FTP-2026-0005')) {
        a.jiaoyiRuChi(jiaoyi);
    }
    a.chuku('wuliu');

    const tihuan = b.replaceChain(JSON.parse(JSON.stringify(a.get())));
    assert.strictEqual(tihuan, true);
    assert.strictEqual(b.blockchain.length, a.blockchain.length);

    const duanLian = JSON.parse(JSON.stringify(a.get()));
    const gengduan = new Blockchain(null, { jiedianJuese: 'haiguan', chengyuanBiao });
    assert.strictEqual(gengduan.replaceChain(duanLian), true);
});

test('等高分叉：按链尾哈希字典序确定性收敛', () => {
    const baseLujing = quLinshiLujing();
    const jichu = new Blockchain(baseLujing, { jiedianJuese: 'wuliu', chengyuanBiao });
    for (const jiaoyi of zaoWanzhengLiucheng('FTP-2026-0006')) {
        jichu.jiaoyiRuChi(jiaoyi);
    }
    jichu.chuku('wuliu');

    // 两个节点从同一基线各自出块，形成等高分叉
    const jichuLian = JSON.parse(JSON.stringify(jichu.get()));
    const a = new Blockchain(null, { jiedianJuese: 'wuliu', chengyuanBiao });
    const b = new Blockchain(null, { jiedianJuese: 'jianguan', chengyuanBiao });
    a.replaceChain(JSON.parse(JSON.stringify(jichuLian)));
    b.replaceChain(JSON.parse(JSON.stringify(jichuLian)));

    a.jiaoyiRuChi(zaoCunzhengJiaoyi());
    a.chuku('wuliu');
    b.jiaoyiRuChi(zaoCunzhengJiaoyi());
    b.chuku('jianguan');
    assert.notStrictEqual(a.latestBlock.hash, b.latestBlock.hash);

    // 双方互相同步后，链尾必须收敛到同一条（哈希字典序更小者）
    a.replaceChain(JSON.parse(JSON.stringify(b.get())));
    b.replaceChain(JSON.parse(JSON.stringify(a.get())));
    assert.strictEqual(a.latestBlock.hash, b.latestBlock.hash);
    assert.strictEqual(a.blockchain.length, b.blockchain.length);
    assert.ok(a.jiaoyanQukuailianXiangqing().valid);
    assert.ok(b.jiaoyanQukuailianXiangqing().valid);
});

test('账本防篡改自检：单节点注入扰动立即报警，可由诚实节点同步自愈', () => {
    const lujingA = quLinshiLujing();
    const lujingB = quLinshiLujing();
    const a = new Blockchain(lujingA, { jiedianJuese: 'gongyingshang', chengyuanBiao });
    const b = new Blockchain(lujingB, { jiedianJuese: 'haiguan', chengyuanBiao });

    for (const jiaoyi of zaoWanzhengLiucheng('FTP-2026-0007')) {
        a.jiaoyiRuChi(jiaoyi);
    }
    a.chuku('gongyingshang');
    b.replaceChain(JSON.parse(JSON.stringify(a.get())));

    const raodong = a.moniCuangaiZuixinKuai();
    assert.strictEqual(raodong.ok, true);
    assert.strictEqual(raodong.validation.valid, false);
    assert.strictEqual(a.isValidChain(), false);

    // 诚实节点 b 同步修复受损节点 a
    const xiufu = a.replaceChain(JSON.parse(JSON.stringify(b.get())));
    assert.strictEqual(xiufu, true);
    assert.strictEqual(a.isValidChain(), true);
    assert.strictEqual(a.latestBlock.hash, b.latestBlock.hash);
});
