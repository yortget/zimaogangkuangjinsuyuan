// 引入 Block 类，用于创建区块对象
const Block = require('./Block.js');
// 引入 Node.js 的 crypto 模块
const crypto = require('crypto');
// 引入本地账本持久化工具
const { syDuquQukuailian, syBaocunQukuailian, syQingkongZhangben } = require('./bendiCunchu.js');
// 引入链端 Ed25519 数字签名校验工具
const { syJiaoyanShijianQianming } = require('./qianmingJiaoyan.js');
// 引入规范化序列化（哈希与签名统一口径）
const { guifanHuaJson } = require('./guifanHua.js');
// 引入 Merkle 树工具
const { jisuanMerkleGen, jisuanYeziHash, shengchengMerkleZhengju, jiaoyanMerkleZhengju } = require('./merkle.js');
// 引入业务规则合约（状态机 + 准入 + 权限）
const guizeHetong = require('./guizeHetong.js');
const { quChengyuanBiao } = require('./lianmengPeizhi.js');

/**
 * 区块链核心类 —— 联盟链账本、交易池、共识与校验引擎
 * ------------------------------------------------------------------
 * 核心设计：
 *   1. 多笔交易打包出块（区块体 jiaoyi[]），区块头保存 Merkle 根；
 *   2. 交易池（mempool）+ P2P 交易扩散，入池即校验签名与白名单；
 *   3. 出块前逐笔执行确定性业务规则合约，非法交易在链端直接拦截；
 *   4. 全链校验同步重放状态机，确保链上结构与业务语义双重合法；
 *   5. 分叉切换或篡改修复时，自动回收未入主链的合法交易至交易池。
 */
class Blockchain {
    /**
     * @param {string|null} cunchuLujing 本地账本文件路径
     * @param {object} xuanxiang { nandu, zuidaJiaoyiShu, jiedianJuese, chengyuanBiao }
     */
    constructor(cunchuLujing = null, xuanxiang = {}) {
        this.cunchuLujing = cunchuLujing;
        this.nandu = xuanxiang.nandu || 3; // 难度值，控制哈希的生成难度
        this.zuidaJiaoyiShu = xuanxiang.zuidaJiaoyiShu || 50; // 单块最大交易数
        this.jiedianJuese = xuanxiang.jiedianJuese || 'weizhi';
        this.chengyuanBiao = xuanxiang.chengyuanBiao || quChengyuanBiao();
        this.blockchain = [Block.genesis]; // 初始化区块链中的第一个区块
        this.jiaoyiChi = []; // 交易池
        this._zhuangtaiHuancun = null;

        if (this.cunchuLujing) {
            this.jiazaiBendiQukuailian();
        }
    }

    // ---------------- 账本加载与落盘 ----------------

    // 启动时加载本地持久化账本
    jiazaiBendiQukuailian() {
        const bendiLian = syDuquQukuailian(this.cunchuLujing);
        if (!bendiLian) {
            syBaocunQukuailian(this.cunchuLujing, this.blockchain);
            console.log('[CHAIN]', '首次初始化本地账本:', this.cunchuLujing);
            return;
        }

        // 先加载进内存，即使被篡改也不清空，便于后续校验报警与 P2P 同步恢复
        this.blockchain = bendiLian;
        this._zhuangtaiHuancun = null;
        const jiaoyanJieguo = this.jiaoyanQukuailianXiangqing(this.blockchain);
        if (jiaoyanJieguo.valid) {
            console.log('[CHAIN]', `本地账本加载成功：${this.blockchain.length} 个区块，${this.quQuanbuJiaoyi().length} 笔交易`);
        } else {
            console.log('[WARN]', '加载的本地账本校验异常 ->', jiaoyanJieguo.reason);
        }
    }

    // 将当前区块链落盘保存到本地 JSON 文件
    baocunBendiQukuailian() {
        if (this.cunchuLujing) {
            syBaocunQukuailian(this.cunchuLujing, this.blockchain);
        }
    }

    // 清空本地账本（仅演示重置用）
    qingkongBendiQukuailian() {
        if (this.cunchuLujing) {
            syQingkongZhangben(this.cunchuLujing);
        }
    }

    // ---------------- 基础访问 ----------------

    // 获取区块链中的所有区块数组
    get() {
        return this.blockchain;
    }

    // 获取区块链中最新的区块（整条链的最末端）
    get latestBlock() {
        return this.blockchain[this.blockchain.length - 1];
    }

    // 当前区块高度
    get gaoDu() {
        return this.blockchain.length - 1;
    }

    // ---------------- 哈希与工作量证明 ----------------

    // 验证哈希值是否满足难度要求
    isValidHashDifficulty(hash) {
        let i = 0;
        for (; i < hash.length; i++) {
            if (hash[i] !== '0') {
                break;
            }
        }
        return i >= this.nandu;
    }

    // 为一个区块对象计算哈希值
    calculateHashForBlock(block) {
        return Block.jisuanHash(block);
    }

    // 计算区块头哈希
    calculateHash(block) {
        return Block.jisuanHash(block);
    }

    // ---------------- 交易与交易池 ----------------

    // 取全部交易（附带区块定位信息），用于溯源查询与全链重放
    quQuanbuJiaoyi() {
        const liebiao = [];
        for (const qukuai of this.blockchain) {
            if (!Array.isArray(qukuai.jiaoyi)) {
                continue;
            }
            qukuai.jiaoyi.forEach((jiaoyi, suoyin) => {
                liebiao.push({
                    ...jiaoyi,
                    kuaimaIndex: qukuai.index,
                    kuaimaHash: qukuai.hash,
                    kuaimaShijian: qukuai.timestamp,
                    jiaoyiSuoyin: suoyin
                });
            });
        }
        return liebiao;
    }

    // 当前链上状态（缓存，链变化时失效）
    quZhuangtai() {
        if (!this._zhuangtaiHuancun) {
            this._zhuangtaiHuancun = guizeHetong.goujianZhuangtai(this.quQuanbuJiaoyi());
        }
        return this._zhuangtaiHuancun;
    }

    // 校验一笔待入池交易（签名 + 白名单 + 业务规则 + 交易池状态）
    jiaoyanDaiRuChiJiaoyi(jiaoyi) {
        if (!jiaoyi || typeof jiaoyi !== 'object') {
            return { ok: false, reason: '交易内容为空' };
        }
        const qianmingCuowu = syJiaoyanShijianQianming(jiaoyi, true);
        if (qianmingCuowu) {
            return { ok: false, reason: qianmingCuowu };
        }
        const zhuangtai = guizeHetong.fuzhiZhuangtai(this.quZhuangtai());
        for (const chiZhongJiaoyi of this.jiaoyiChi) {
            guizeHetong.yingyongJiaoyi(zhuangtai, chiZhongJiaoyi);
        }
        return guizeHetong.jiaoyanJiaoyi(jiaoyi, {
            zhuangtai,
            chengyuanBiao: this.chengyuanBiao,
            xianzai: Date.now()
        });
    }

    /**
     * 把一笔已签名交易放入交易池
     * @returns {{ok: boolean, reason?: string}}
     */
    jiaoyiRuChi(jiaoyi) {
        if (this.jiaoyiChi.length >= this.zuidaJiaoyiShu * 4) {
            return { ok: false, reason: '交易池已满，请稍后重试' };
        }
        if (this.jiaoyiChi.some((xiang) => xiang.shijianBianhao === jiaoyi.shijianBianhao)) {
            return { ok: false, reason: `交易 ${jiaoyi.shijianBianhao} 已在交易池中` };
        }
        const jiaoyan = this.jiaoyanDaiRuChiJiaoyi(jiaoyi);
        if (!jiaoyan.ok) {
            return jiaoyan;
        }
        this.jiaoyiChi.push(jiaoyi);
        return { ok: true };
    }

    // 从交易池中移除已上链交易
    qingliJiaoyiChi(yiShangLianJiaoyi) {
        const bianhaoJihe = new Set(yiShangLianJiaoyi.map((xiang) => xiang.shijianBianhao));
        this.jiaoyiChi = this.jiaoyiChi.filter((xiang) => !bianhaoJihe.has(xiang.shijianBianhao));
    }

    // 交易池快照
    quJiaoyiChi() {
        return this.jiaoyiChi.slice();
    }

    // ---------------- 出块 ----------------

    /**
     * 从交易池打包出块并上链
     * @param {string} chukuaijuese 出块节点角色
     * @returns {Block|null} 新区块；交易池为空返回 null
     */
    chuku(chukuaijuese = this.jiedianJuese) {
        if (this.jiaoyiChi.length === 0) {
            return null;
        }

        // 出块前用链上状态再筛一遍，避免已被其它节点打包的交易重复上链
        const zhuangtai = guizeHetong.fuzhiZhuangtai(this.quZhuangtai());
        const kexuanJiaoyi = [];
        for (const jiaoyi of this.jiaoyiChi) {
            if (kexuanJiaoyi.length >= this.zuidaJiaoyiShu) {
                break;
            }
            const cuowu = syJiaoyanShijianQianming(jiaoyi, true);
            if (cuowu) {
                continue;
            }
            const jiaoyan = guizeHetong.jiaoyanJiaoyi(jiaoyi, {
                zhuangtai,
                chengyuanBiao: this.chengyuanBiao,
                xianzai: Date.now()
            });
            if (!jiaoyan.ok) {
                continue;
            }
            guizeHetong.yingyongJiaoyi(zhuangtai, jiaoyi);
            kexuanJiaoyi.push(jiaoyi);
        }

        this.jiaoyiChi = this.jiaoyiChi.filter((xiang) => !kexuanJiaoyi.includes(xiang));
        if (kexuanJiaoyi.length === 0) {
            return null;
        }

        const xinQukuai = this.generateNextBlock(kexuanJiaoyi, chukuaijuese);
        this.addBlock(xinQukuai);
        return xinQukuai;
    }

    // 生成下一个区块（执行工作量证明）
    generateNextBlock(jiaoyiLiebiao, chukuaijuese = this.jiedianJuese) {
        const nextIndex = this.latestBlock.index + 1;
        const previousHash = this.latestBlock.hash;
        const timestamp = Date.now();
        const merkleGen = jisuanMerkleGen(jiaoyiLiebiao.map((xiang) => jisuanYeziHash(xiang)));
        let nonce = 0;
        let nextHash = Block.jisuanHash({
            banben: 1,
            index: nextIndex,
            previousHash,
            merkleGen,
            timestamp,
            nandu: this.nandu,
            nonce,
            chukuaijuese,
            jiaoyiShu: jiaoyiLiebiao.length
        });

        while (!this.isValidHashDifficulty(nextHash)) {
            nonce += 1;
            nextHash = Block.jisuanHash({
                banben: 1,
                index: nextIndex,
                previousHash,
                merkleGen,
                timestamp,
                nandu: this.nandu,
                nonce,
                chukuaijuese,
                jiaoyiShu: jiaoyiLiebiao.length
            });
        }

        return new Block({
            banben: 1,
            index: nextIndex,
            previousHash,
            merkleGen,
            timestamp,
            nandu: this.nandu,
            nonce,
            chukuaijuese,
            jiaoyiShu: jiaoyiLiebiao.length,
            jiaoyi: jiaoyiLiebiao,
            hash: nextHash
        });
    }

    // 将单笔交易或交易数组入池并触发出块
    mine(shuju) {
        const liebiao = Array.isArray(shuju) ? shuju : [shuju];
        for (const jiaoyi of liebiao) {
            const jieguo = this.jiaoyiRuChi(jiaoyi);
            if (!jieguo.ok) {
                throw new Error(jieguo.reason);
            }
        }
        return this.chuku();
    }

    // 添加区块到区块链并落盘
    addBlock(newBlock) {
        const cuowu = this.jianchaHoujiQukuai(newBlock, this.latestBlock);
        if (cuowu) {
            throw new Error(`Error: Invalid Block -> ${cuowu}`);
        }
        this.blockchain.push(newBlock);
        this._zhuangtaiHuancun = null;
        if (Array.isArray(newBlock.jiaoyi)) {
            this.qingliJiaoyiChi(newBlock.jiaoyi);
        }
        this.baocunBendiQukuailian();
        console.log('[BLOCK]', `新区块 #${newBlock.index} 已上链，交易 ${newBlock.jiaoyiShu} 笔，hash: ${newBlock.hash}`);
    }

    // ---------------- 校验 ----------------

    /**
     * 校验单个后继区块，合法返回 null，否则返回中文原因
     * @param {object} nextBlock 待校验区块
     * @param {object} previousBlock 前一区块
     * @param {object} [zhuangtai] 前一区块对应的链上状态（全链校验时传入以复用）
     */
    jianchaHoujiQukuai(nextBlock, previousBlock, zhuangtai = null) {
        if (!nextBlock || !previousBlock) {
            return '区块对象为空';
        }
        for (const ziduan of ['index', 'previousHash', 'hash', 'merkleGen', 'timestamp', 'nonce', 'jiaoyiShu']) {
            if (nextBlock[ziduan] === undefined || nextBlock[ziduan] === null) {
                return `区块缺少字段 ${ziduan}`;
            }
        }
        if (!Array.isArray(nextBlock.jiaoyi)) {
            return `区块 #${nextBlock.index} 缺少交易数组`;
        }
        if (nextBlock.jiaoyiShu !== nextBlock.jiaoyi.length || nextBlock.jiaoyi.length === 0) {
            return `区块 #${nextBlock.index} 交易数量与区块头不一致或为空`;
        }
        if (previousBlock.index + 1 !== nextBlock.index) {
            return `区块 #${nextBlock.index} 的索引不连续`;
        }
        if (previousBlock.hash !== nextBlock.previousHash) {
            return `区块 #${nextBlock.index} 的 previousHash 与上一区块不匹配`;
        }

        const zhongSuanHash = Block.jisuanHash(nextBlock);
        if (zhongSuanHash !== nextBlock.hash) {
            return `区块 #${nextBlock.index} 的哈希与内容不匹配（数据可能被篡改）`;
        }
        if (!this.isValidHashDifficulty(nextBlock.hash)) {
            return `区块 #${nextBlock.index} 不满足工作量证明难度要求`;
        }

        const zhongSuanMerkle = jisuanMerkleGen(nextBlock.jiaoyi.map((xiang) => jisuanYeziHash(xiang)));
        if (zhongSuanMerkle !== nextBlock.merkleGen) {
            return `区块 #${nextBlock.index} 的 Merkle 根与交易列表不匹配`;
        }

        const gongzuoZhuangtai = zhuangtai || guizeHetong.fuzhiZhuangtai(this.quZhuangtai());
        for (let i = 0; i < nextBlock.jiaoyi.length; i++) {
            const jiaoyi = nextBlock.jiaoyi[i];
            const qianmingCuowu = syJiaoyanShijianQianming(jiaoyi, true);
            if (qianmingCuowu) {
                return `区块 #${nextBlock.index} 第 ${i + 1} 笔交易签名校验失败: ${qianmingCuowu}`;
            }
            const jiaoyan = guizeHetong.jiaoyanJiaoyi(jiaoyi, {
                zhuangtai: gongzuoZhuangtai,
                chengyuanBiao: this.chengyuanBiao,
                xianzai: Math.max(Date.now(), Number(nextBlock.timestamp) || 0)
            });
            if (!jiaoyan.ok) {
                return `区块 #${nextBlock.index} 第 ${i + 1} 笔交易违反业务合约: ${jiaoyan.reason}`;
            }
            guizeHetong.yingyongJiaoyi(gongzuoZhuangtai, jiaoyi);
        }
        return null;
    }

    // 验证新区块是否是前一个区块的有效后继
    isValidNextBlock(nextBlock, previousBlock) {
        return this.jianchaHoujiQukuai(nextBlock, previousBlock) === null;
    }

    // 详细校验整条区块链，返回出错区块索引与原因（含业务状态机重放）
    jiaoyanQukuailianXiangqing(chain = this.blockchain) {
        if (!Array.isArray(chain) || chain.length === 0) {
            return { valid: false, invalidIndex: 0, reason: '区块链为空' };
        }
        if (guifanHuaJson(chain[0]) !== guifanHuaJson(Block.genesis)) {
            return { valid: false, invalidIndex: 0, reason: '创世区块被修改或不一致' };
        }

        const zhuangtai = guizeHetong.kongZhuangtai();
        let jiaoyiShu = 0;
        for (let i = 1; i < chain.length; i++) {
            const cuowuYuanyin = this.jianchaHoujiQukuai(chain[i], chain[i - 1], zhuangtai);
            if (cuowuYuanyin) {
                return {
                    valid: false,
                    invalidIndex: chain[i] && chain[i].index !== undefined ? chain[i].index : i,
                    reason: cuowuYuanyin
                };
            }
            jiaoyiShu += chain[i].jiaoyi.length;
        }

        return {
            valid: true,
            invalidIndex: -1,
            reason: `区块链校验通过：${chain.length - 1} 个业务区块、${jiaoyiShu} 笔交易全部完整未被篡改`,
            jiaoyiShu,
            gaoDu: chain.length - 1
        };
    }

    // 验证整条区块链是否合法且有效
    isValidChain(chain = this.blockchain) {
        return this.jiaoyanQukuailianXiangqing(chain).valid;
    }

    // 检查新链是否比当前链更长
    isChainLonger(chain) {
        return chain.length > this.blockchain.length;
    }

    // ---------------- 分叉与同步恢复 ----------------

    /**
     * 替换区块链（处理分叉与本地账本被篡改后的同步恢复）
     * @param {Array} newChain 对端整条链
     * @param {boolean} baoliuChiZhongJiaoyi 是否把被替换掉的交易放回交易池
     */
    replaceChain(newChain, baoliuChiZhongJiaoyi = true) {
        if (!this.isValidChain(newChain)) {
            throw new Error('Error: Invalid Chain');
        }

        const bendiYouxiao = this.isValidChain(this.blockchain);
        const xinLianGengChang = this.isChainLonger(newChain);
        // 等高不同链的确定性收敛规则：比较链尾哈希，取字典序更小的一条
        // （否则两个节点同时出块后会永久停在分叉状态，彼此反复请求整链）
        const dengGaoGengXiao =
            newChain.length === this.blockchain.length &&
            String(newChain[newChain.length - 1].hash) < String(this.blockchain[this.blockchain.length - 1].hash);
        const kenengTihuan = xinLianGengChang || dengGaoGengXiao || (!bendiYouxiao && newChain.length >= this.blockchain.length);

        if (!kenengTihuan) {
            return false;
        }

        const jiuJiaoyi = this.quQuanbuJiaoyi();
        const xinBianhao = new Set();
        for (const qukuai of newChain) {
            for (const jiaoyi of qukuai.jiaoyi || []) {
                xinBianhao.add(jiaoyi.shijianBianhao);
            }
        }

        this.blockchain = JSON.parse(JSON.stringify(newChain));
        this._zhuangtaiHuancun = null;
        this.baocunBendiQukuailian();

        // 分叉切换时，旧链上没进入新链的交易重新回到交易池，避免交易丢失
        if (baoliuChiZhongJiaoyi) {
            for (const jiaoyi of jiuJiaoyi) {
                if (!xinBianhao.has(jiaoyi.shijianBianhao)) {
                    const fuben = { ...jiaoyi };
                    delete fuben.kuaimaIndex;
                    delete fuben.kuaimaHash;
                    delete fuben.kuaimaShijian;
                    delete fuben.jiaoyiSuoyin;
                    const jieguo = this.jiaoyiRuChi(fuben);
                    if (!jieguo.ok && !/已在交易池|已存在/.test(jieguo.reason || '')) {
                        console.log('[WARN]', `回池失败 ${fuben.shijianBianhao}: ${jieguo.reason}`);
                    }
                }
            }
        }

        console.log('[SYNC]', '本地区块链已同步替换，最新高度:', this.blockchain.length - 1);
        return true;
    }

    // ---------------- 节点防篡改自检 ----------------

    /**
     * 对本节点最新业务区块注入可控字段扰动，用于校验 Merkle/签名防篡改检测与 P2P 同步恢复
     */
    moniCuangaiZuixinKuai() {
        let mubiaoKuai = null;
        for (let i = this.blockchain.length - 1; i >= 1; i--) {
            if (Array.isArray(this.blockchain[i].jiaoyi) && this.blockchain[i].jiaoyi.length > 0) {
                mubiaoKuai = this.blockchain[i];
                break;
            }
        }
        if (!mubiaoKuai) {
            return { ok: false, reason: '当前链上尚无业务区块，无法执行账本完整性扰动测试' };
        }
        const jiaoyi = mubiaoKuai.jiaoyi[0];
        const ziduan = jiaoyi.shangpinMingcheng ? 'shangpinMingcheng' : jiaoyi.danzhengMingcheng ? 'danzhengMingcheng' : 'beizhu';
        const yuanZhi = String(jiaoyi[ziduan] || '');
        const biaoji = ' [篡改测试]';
        const xinZhi = yuanZhi.includes(biaoji) ? yuanZhi + '*' : yuanZhi + biaoji;
        jiaoyi[ziduan] = xinZhi;
        this._zhuangtaiHuancun = null;
        this.baocunBendiQukuailian();
        const jiaoyan = this.jiaoyanQukuailianXiangqing(this.blockchain);
        console.log('[AUDIT]', `[${this.jiedianJuese}] 区块 #${mubiaoKuai.index} 字段 ${ziduan} 已注入扰动，校验结果: ${jiaoyan.valid ? '通过' : jiaoyan.reason}`);
        return {
            ok: true,
            juese: this.jiedianJuese,
            blockIndex: mubiaoKuai.index,
            eventId: jiaoyi.shijianBianhao,
            field: ziduan,
            before: yuanZhi,
            after: xinZhi,
            validation: jiaoyan
        };
    }

    // ---------------- 轻量证明 ----------------

    // 取某笔交易的 Merkle 证明（区块浏览器“上链证明”使用）
    quMerkleZhengju(qukuaiIndex, jiaoyiSuoyin) {
        const qukuai = this.blockchain.find((xiang) => xiang.index === Number(qukuaiIndex));
        if (!qukuai) {
            return null;
        }
        const yeziHashes = qukuai.jiaoyi.map((xiang) => jisuanYeziHash(xiang));
        if (jiaoyiSuoyin < 0 || jiaoyiSuoyin >= yeziHashes.length) {
            return null;
        }
        const zhengju = shengchengMerkleZhengju(yeziHashes, jiaoyiSuoyin);
        return {
            yeziHash: yeziHashes[jiaoyiSuoyin],
            merkleGen: qukuai.merkleGen,
            zhengju,
            keyaozheng: jiaoyanMerkleZhengju(yeziHashes[jiaoyiSuoyin], zhengju, qukuai.merkleGen)
        };
    }

    // 按事件编号查交易
    chaZhaoJiaoyi(bianhao) {
        return this.quQuanbuJiaoyi().find((xiang) => xiang.shijianBianhao === bianhao) || null;
    }

    // 按溯源码查全部交易（按链上顺序）
    chaZhaoSuyuan(suyuanMa) {
        return this.quQuanbuJiaoyi().filter((xiang) => xiang.suyuanMa === suyuanMa);
    }

    // 链上统计
    quTongji() {
        const jiaoyi = this.quQuanbuJiaoyi();
        const suyuanJihe = new Set(jiaoyi.filter((xiang) => xiang.suyuanMa).map((xiang) => xiang.suyuanMa));
        return {
            gaoDu: this.gaoDu,
            qukuaiShu: this.blockchain.length,
            jiaoyiShu: jiaoyi.length,
            suyuanShu: suyuanJihe.size,
            cunzhengShu: jiaoyi.filter((xiang) => xiang.leixing === guizeHetong.JIAOYI_LEIXING.WENJIAN_CUNZHENG).length,
            zuixinHash: this.latestBlock.hash
        };
    }
}

// 导出 Blockchain 类，让其他文件可以使用
module.exports = Blockchain;
module.exports.crypto = crypto;
