#!/usr/bin/env node
/**
 * 业务后端启动入口
 */
const { dakai } = require('./db/shujuku');
const { chushiHua } = require('./db/chushihua');
const { chuangjianApp } = require('./app');
const { fuwuDuankou } = require('./peizhi');
const yewu = require('./services/yewu');
const lian = require('./services/lianClient');

async function chongjianSuoyin(cishu = 0) {
    try {
        const jieguo = await yewu.zhongjianSuoyin();
        console.log(
            '==========',
            `已从链上重建业务索引：${jieguo.qukuaiShu} 个区块 / ${jieguo.shijianShu} 笔环节交易 / ${jieguo.cunzhengShu} 笔存证，补全商品 ${jieguo.buchongShangpin} 个`
        );
        return true;
    } catch (err) {
        if (cishu === 0) {
            console.log('=-=-=-=-=-=', '链节点暂未就绪，业务后端可先启动，稍后自动重试索引重建');
        }
        if (cishu < 30) {
            setTimeout(() => chongjianSuoyin(cishu + 1), 5000);
        }
        return false;
    }
}

async function zhuxing() {
    dakai();
    chushiHua();

    const jiedian = await lian.quJiedianZhuangtai();
    const zaixian = jiedian.filter((xiang) => xiang.zaixian).length;
    console.log('+-+-+-+-+-+-+-+-+', `联盟节点在线 ${zaixian}/${jiedian.length}`);

    const app = chuangjianApp();
    const fuwu = app.listen(fuwuDuankou, () => {
        console.log('+-+-+-+-+-+-+-+-+', `业务后端已启动: http://127.0.0.1:${fuwuDuankou}/api`);
        console.log('                 健康检查: http://127.0.0.1:' + fuwuDuankou + '/api/jiankang');
    });

    // 端口被占用等监听错误：给出可操作提示，不要抛裸崩溃栈
    fuwu.on('error', (cuowu) => {
        if (cuowu && cuowu.code === 'EADDRINUSE') {
            console.log('=-=-=-=-=-=', `业务后端端口 ${fuwuDuankou} 已被占用，启动失败`);
            console.log('                 多为上一次的系统没有关干净：先在项目根目录执行 npm run stop');
        } else {
            console.log('=-=-=-=-=-=', '业务后端启动失败:', (cuowu && cuowu.message) || cuowu);
        }
        process.exit(1);
    });

    await chongjianSuoyin();

    const guanbi = () => {
        console.log('\n----------', '正在关闭业务后端...');
        fuwu.close(() => process.exit(0));
    };
    process.on('SIGINT', guanbi);
    process.on('SIGTERM', guanbi);
}

zhuxing().catch((err) => {
    console.log('=-=-=-=-=-=', '业务后端启动失败:', err.message);
    process.exit(1);
});
