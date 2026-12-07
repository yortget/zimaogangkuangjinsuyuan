#!/usr/bin/env node
/**
 * 一键启动 4 节点联盟链（本地演示/答辩用）
 * ------------------------------------------------------------------
 * 用法：node contracts/scripts/qidongJiqun.js
 * 说明：子进程使用 stdio: 'inherit' 继承父进程输出，日志可直接在终端观察。
 */
const path = require('path');
const { spawn } = require('child_process');
const { quQuanbuJiedian } = require('../chain/lianmengPeizhi.js');

const RUOKOU = path.resolve(__dirname, '..', 'index.js');
const jiedianLiebiao = quQuanbuJiedian();

if (jiedianLiebiao.length === 0) {
    console.log('=-=-=-=-=-=', '未找到联盟配置，请先执行 node contracts/scripts/shengchengMiYao.js');
    process.exit(1);
}

console.log('+-+-+-+-+-+-+-+-+', '正在启动自贸港溯源联盟链 4 节点...');
console.log('提示：各节点会自动两两互联，启动顺序不同也不影响组网。\n');

const ziJincheng = jiedianLiebiao.map((jiedian, suoyin) => {
    const canshu = ['--juese', jiedian.juese, '--p2p', String(jiedian.p2pDuankou), '--api', String(jiedian.apiDuankou)];
    const jincheng = spawn(process.execPath, [RUOKOU, ...canshu], {
        cwd: path.resolve(__dirname, '..'),
        stdio: 'inherit',
        env: { ...process.env, FTP_JIEDIAN: jiedian.juese }
    });
    jincheng.on('exit', (daima) => {
        console.log('----------', `节点 ${jiedian.juese} 已退出，退出码 ${daima}`);
    });
    return jincheng;
});

const guanbi = () => {
    console.log('\n----------', '正在停止全部节点...');
    for (const jincheng of ziJincheng) {
        if (!jincheng.killed) {
            jincheng.kill('SIGINT');
        }
    }
    setTimeout(() => process.exit(0), 500);
};

process.on('SIGINT', guanbi);
process.on('SIGTERM', guanbi);
