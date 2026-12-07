/**
 * 业务数据库（Node.js 内置 node:sqlite，无需安装任何数据库）
 * ------------------------------------------------------------------
 * 设计原则：链上数据是唯一可信来源，数据库只保存“业务主数据 + 链上索引”，
 *           服务启动时会扫描链上区块重建索引，即使数据库丢失也能恢复。
 */
let DatabaseSync;
try {
    // Node.js 内置 SQLite（Node 22.13+ / 24.x 原生支持）
    ({ DatabaseSync } = require('node:sqlite'));
} catch (err) {
    console.log('[ERR]', '当前 Node.js 版本不支持内置 node:sqlite');
    console.log('      请使用 Node.js 22.13+ 或 24.x 版本后重试');
    console.log('      当前版本:', process.version);
    process.exit(1);
}
const path = require('path');
const crypto = require('crypto');
const { shujukuLujing } = require('../peizhi');

let db = null;

const JIANKU = `
CREATE TABLE IF NOT EXISTS qiye (
    id TEXT PRIMARY KEY,
    mingcheng TEXT NOT NULL,
    juese TEXT NOT NULL,
    xinyongDaima TEXT,
    lianxiRen TEXT,
    dianhua TEXT,
    dizhi TEXT
);

CREATE TABLE IF NOT EXISTS yonghu (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    zhanghao TEXT NOT NULL UNIQUE,
    mimaZhaiyao TEXT NOT NULL,
    xingming TEXT NOT NULL,
    juese TEXT NOT NULL,
    qiyeId TEXT,
    zhuangtai TEXT DEFAULT 'zhengchang',
    chuangjianShijian TEXT
);

CREATE TABLE IF NOT EXISTS shangpin (
    suyuanMa TEXT PRIMARY KEY,
    shangpinBianma TEXT,
    shangpinMingcheng TEXT NOT NULL,
    guige TEXT,
    pici TEXT,
    yuanchandi TEXT,
    shuliang REAL,
    danwei TEXT,
    gongyingshang TEXT,
    zhuangtai TEXT DEFAULT 'zaitu',
    jindu INTEGER DEFAULT 0,
    dangqianHuanjie TEXT,
    xiayigeHuanjie TEXT,
    chuangjianShijian TEXT,
    gengxinShijian TEXT
);

CREATE TABLE IF NOT EXISTS shijian (
    shijianBianhao TEXT PRIMARY KEY,
    suyuanMa TEXT,
    huanjie TEXT,
    huanjieMingcheng TEXT,
    caozuoJuese TEXT,
    didian TEXT,
    shijianchuo INTEGER,
    kuaiIndex INTEGER,
    kuaiHash TEXT,
    jiaoyiJson TEXT,
    chuangjianShijian TEXT
);

CREATE INDEX IF NOT EXISTS idx_shijian_suyuan ON shijian(suyuanMa);

CREATE TABLE IF NOT EXISTS cunzheng (
    shijianBianhao TEXT PRIMARY KEY,
    danzhengMingcheng TEXT NOT NULL,
    danzhengHash TEXT NOT NULL,
    suyuanMa TEXT,
    caozuoJuese TEXT,
    shijianchuo INTEGER,
    kuaiIndex INTEGER,
    kuaiHash TEXT,
    chuangjianShijian TEXT
);

CREATE INDEX IF NOT EXISTS idx_cunzheng_hash ON cunzheng(danzhengHash);

CREATE TABLE IF NOT EXISTS rizhi (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    shijian TEXT NOT NULL,
    zhanghao TEXT,
    juese TEXT,
    dongzuo TEXT NOT NULL,
    xiangqing TEXT,
    ip TEXT
);
`;

/** 打开数据库并建表 */
function dakai() {
    if (db) {
        return db;
    }
    db = new DatabaseSync(shujukuLujing);
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec(JIANKU);
    return db;
}

function qu() {
    return dakai();
}

/** 查询多行 */
function chaxun(sql, canshu = []) {
    return qu().prepare(sql).all(...canshu);
}

/** 查询单行 */
function chaxunYi(sql, canshu = []) {
    const jieguo = qu().prepare(sql).get(...canshu);
    return jieguo || null;
}

/** 执行写入 */
function zhixing(sql, canshu = []) {
    return qu().prepare(sql).run(...canshu);
}

/** 密码摘要：scrypt(salt) 存储为 salt:hash */
function jiamiMima(mima) {
    const yan = crypto.randomBytes(16).toString('hex');
    const zhaiyao = crypto.scryptSync(String(mima), yan, 32).toString('hex');
    return `${yan}:${zhaiyao}`;
}

function jiaoyanMima(mima, cunchuZhi) {
    if (!cunchuZhi || !cunchuZhi.includes(':')) {
        return false;
    }
    const [yan, zhaiyao] = cunchuZhi.split(':');
    const jisuan = crypto.scryptSync(String(mima), yan, 32).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(jisuan, 'hex'), Buffer.from(zhaiyao, 'hex'));
}

module.exports = {
    dakai,
    qu,
    chaxun,
    chaxunYi,
    zhixing,
    jiamiMima,
    jiaoyanMima,
    shujukuLujing
};
