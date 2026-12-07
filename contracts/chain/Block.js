/**
 * 区块数据结构
 * ------------------------------------------------------------------
 * 本项目采用“区块头 + 区块体”的经典结构，交易多笔打包（50 笔上限），
 * 区块头只存 Merkle 根，便于轻量验证与区块浏览器展示 Merkle 证明。
 *
 * 区块头：banben / index / previousHash / merkleGen / timestamp
 *          nandu / nonce / chukuaijuese / jiaoyiShu / hash
 * 区块体：jiaoyi[]（每笔交易均带 Ed25519 数字签名）
 */
const crypto = require('crypto');
const { guifanHuaJson } = require('./guifanHua');

const BANBEN = 1;
const CHUANG_SHI_SHIJIAN = 1767225600000; // 2026-01-01T00:00:00Z，固定创世时间保证各节点一致

class Block {
    constructor({
        banben = BANBEN,
        index,
        previousHash,
        merkleGen,
        timestamp,
        nandu,
        nonce,
        chukuaijuese,
        jiaoyiShu,
        jiaoyi = [],
        hash
    }) {
        this.banben = banben;
        this.index = index;
        this.previousHash = previousHash;
        this.merkleGen = merkleGen;
        this.timestamp = timestamp;
        this.nandu = nandu;
        this.nonce = nonce;
        this.chukuaijuese = chukuaijuese;
        this.jiaoyiShu = jiaoyiShu === undefined ? jiaoyi.length : jiaoyiShu;
        this.jiaoyi = jiaoyi;
        this.hash = hash || Block.jisuanHash(this);
    }

    /**
     * 区块头序列化：hash 不参与自身的计算
     * 采用规范化 JSON，保证不同节点、不同进程算出的哈希完全一致
     */
    static xuLieHuaTou(qukuai) {
        return guifanHuaJson({
            banben: qukuai.banben,
            index: qukuai.index,
            previousHash: qukuai.previousHash,
            merkleGen: qukuai.merkleGen,
            timestamp: qukuai.timestamp,
            nandu: qukuai.nandu,
            nonce: qukuai.nonce,
            chukuaijuese: qukuai.chukuaijuese,
            jiaoyiShu: qukuai.jiaoyiShu
        });
    }

    static jisuanHash(qukuai) {
        return crypto.createHash('sha256').update(Block.xuLieHuaTou(qukuai)).digest('hex');
    }

    /** 取出区块头副本（用于 API 展示与轻量校验） */
    quTou() {
        return {
            banben: this.banben,
            index: this.index,
            previousHash: this.previousHash,
            merkleGen: this.merkleGen,
            timestamp: this.timestamp,
            nandu: this.nandu,
            nonce: this.nonce,
            chukuaijuese: this.chukuaijuese,
            jiaoyiShu: this.jiaoyiShu,
            hash: this.hash
        };
    }

    toJSON() {
        return {
            banben: this.banben,
            index: this.index,
            previousHash: this.previousHash,
            merkleGen: this.merkleGen,
            timestamp: this.timestamp,
            nandu: this.nandu,
            nonce: this.nonce,
            chukuaijuese: this.chukuaijuese,
            jiaoyiShu: this.jiaoyiShu,
            jiaoyi: this.jiaoyi,
            hash: this.hash
        };
    }

    /**
     * 创世区块：所有节点硬编码一致，任何修改都会在链校验第一步被发现
     * 为了让创世块也满足难度要求，这里用固定规则寻找 nonce（结果确定）
     */
    static get genesis() {
        const jiChu = {
            banben: BANBEN,
            index: 0,
            previousHash: '0'.repeat(64),
            merkleGen: '0'.repeat(64),
            timestamp: CHUANG_SHI_SHIJIAN,
            nandu: 3,
            chukuaijuese: 'genesis',
            jiaoyiShu: 0,
            jiaoyi: []
        };
        let nonce = 0;
        let hash = Block.jisuanHash({ ...jiChu, nonce });
        while (!hash.startsWith('000')) {
            nonce += 1;
            hash = Block.jisuanHash({ ...jiChu, nonce });
        }
        return new Block({ ...jiChu, nonce, hash });
    }
}

module.exports = Block;
