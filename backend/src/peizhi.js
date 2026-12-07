/**
 * 业务后端配置
 */
const path = require('path');
const fs = require('fs');

const HOUDUAN_MULU = path.resolve(__dirname, '..');
const XIANGMU_MULU = path.resolve(HOUDUAN_MULU, '..');

const shujuMulu = path.join(HOUDUAN_MULU, 'data');
if (!fs.existsSync(shujuMulu)) {
    fs.mkdirSync(shujuMulu, { recursive: true });
}

module.exports = {
    // 业务后端监听端口
    fuwuDuankou: Number(process.env.PORT || 8080),
    // 前端开发地址（CORS 白名单）
    qianDuanDizhi: 'http://127.0.0.1:5173',
    // SQLite 业务数据库
    shujukuLujing: path.join(shujuMulu, 'yewu.db'),
    // 业务方演示私钥（由 contracts/scripts/shengchengMiYao.js 生成）
    miyaoLujing: path.join(HOUDUAN_MULU, 'config', 'miyao.json'),
    // 联盟公钥白名单（与链端共用同一份文件）
    lianmengLujing: path.join(XIANGMU_MULU, 'contracts', 'keys', 'gongyaoBaimingdan.json'),
    // 链端模块（复用链端的签名/规则实现，保证两端口径完全一致）
    lianMulu: path.join(XIANGMU_MULU, 'contracts', 'chain'),
    // 登录令牌密钥
    lingpaiMiyao: process.env.FTP_TOKEN_SECRET || 'ftp-suyuan-cunzheng-2026-demo-secret',
    // 令牌有效期（小时）
    lingpaiYouxiaoXiaoshi: 12,
    // 环境标识
    huanjing: process.env.NODE_ENV || 'development'
};
