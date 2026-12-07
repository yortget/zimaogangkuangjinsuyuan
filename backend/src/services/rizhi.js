/**
 * 审计日志
 */
const { zhixing, chaxun } = require('../db/shujuku');

function jilu({ zhanghao = null, juese = null, dongzuo, xiangqing = '', ip = '' }) {
    try {
        zhixing('INSERT INTO rizhi (shijian, zhanghao, juese, dongzuo, xiangqing, ip) VALUES (?, ?, ?, ?, ?, ?)', [
            new Date().toISOString(),
            zhanghao,
            juese,
            dongzuo,
            typeof xiangqing === 'string' ? xiangqing : JSON.stringify(xiangqing),
            ip
        ]);
    } catch (err) {
        console.log('=-=-=-=-=-=', '写审计日志失败:', err.message);
    }
}

function chaxunRizhi({ zhanghao = null, dongzuo = null, xianzhi = 100 } = {}) {
    const tiaojian = [];
    const canshu = [];
    if (zhanghao) {
        tiaojian.push('zhanghao = ?');
        canshu.push(zhanghao);
    }
    if (dongzuo) {
        tiaojian.push('dongzuo = ?');
        canshu.push(dongzuo);
    }
    const sql = `SELECT * FROM rizhi ${tiaojian.length ? 'WHERE ' + tiaojian.join(' AND ') : ''} ORDER BY id DESC LIMIT ?`;
    canshu.push(Number(xianzhi) || 100);
    return chaxun(sql, canshu);
}

module.exports = { jilu, chaxunRizhi };
