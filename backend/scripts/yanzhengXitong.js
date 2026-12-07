#!/usr/bin/env node
/**
 * 系统级自检（答辩演示 / 回归测试）
 * ------------------------------------------------------------------
 * 前置条件：4 个联盟节点 + 业务后端已启动。
 * 覆盖：登录鉴权、商品备案、5 个环节流转、溯源重建与验签、
 *       单据存证与验真、区块与 Merkle 证明、四节点一致性、越权拦截。
 *
 * 用法：npm run check   （在 backend 目录）
 */
const crypto = require('crypto');
const path = require('path');

const JICHU = process.env.FTP_API || 'http://127.0.0.1:8080/api';
let tongguo = 0;
let shibai = 0;

function jilu(ming, cheng, xinxi) {
    if (cheng) {
        tongguo += 1;
        console.log(`  ✔ ${ming}${xinxi ? ' —— ' + xinxi : ''}`);
    } else {
        shibai += 1;
        console.log(`  ✘ ${ming}${xinxi ? ' —— ' + xinxi : ''}`);
    }
}

function duan(wenben, n = 18) {
    if (!wenben) return '—';
    return wenben.length > n ? wenben.slice(0, n) + '…' : wenben;
}

async function qingqiu(luxian, xuanxiang = {}) {
    const canshu = {
        method: xuanxiang.method || 'GET',
        headers: Object.assign({ 'Content-Type': 'application/json' }, xuanxiang.token ? { Authorization: 'Bearer ' + xuanxiang.token } : {}),
        signal: AbortSignal.timeout(20000)
    };
    if (xuanxiang.body) canshu.body = JSON.stringify(xuanxiang.body);
    const xiangying = await fetch(JICHU + luxian, canshu);
    const wenben = await xiangying.text();
    let jieguo = null;
    try {
        jieguo = wenben ? JSON.parse(wenben) : null;
    } catch (err) {
        jieguo = { cuowu: wenben };
    }
    return { zhuangtai: xiangying.status, jieguo };
}

async function denglu(zhanghao) {
    const { zhuangtai, jieguo } = await qingqiu('/renzheng/denglu', {
        method: 'POST',
        body: { zhanghao, mima: '123456' }
    });
    if (zhuangtai !== 200) {
        throw new Error(`账号 ${zhanghao} 登录失败：${jieguo && jieguo.cuowu}`);
    }
    return jieguo;
}

async function zhuxing() {
    console.log('==========================================================');
    console.log(' 自贸港跨境商品溯源与存证系统 · 系统级自检');
    console.log(' 接口地址:', JICHU);
    console.log('==========================================================\n');

    // 0. 健康检查
    console.log('【1】服务健康检查');
    const jiankang = await qingqiu('/jiankang');
    jilu('业务后端在线', jiankang.zhuangtai === 200);

    const jiedianXinxi = await qingqiu('/lian/jiedian');
    const jiedianLie = (jiedianXinxi.jieguo && jiedianXinxi.jieguo.jiedian) || [];
    jilu(
        `联盟节点在线 ${jiedianLie.filter((x) => x.zaixian).length}/${jiedianLie.length}`,
        jiedianLie.length === 4 && jiedianLie.every((x) => x.zaixian),
        jiedianLie.map((x) => `${x.juese}:${x.gaodu}`).join(' ')
    );

    // 1. 登录
    console.log('\n【2】四个业务方登录与权限');
    const yonghu = {};
    for (const zhanghao of ['gys001', 'wl001', 'hg001', 'jg001']) {
        const jieguo = await denglu(zhanghao);
        yonghu[jieguo.yonghu.juese] = { lingpai: jieguo.lingpai, yonghu: jieguo.yonghu };
        jilu(`${zhanghao} 登录（${jieguo.yonghu.jueseMingcheng}）`, Boolean(jieguo.lingpai));
    }
    const wo = await qingqiu('/renzheng/wo', { token: yonghu.wuliu.lingpai });
    jilu(
        '物流账号可写环节',
        (wo.jieguo.yunxuHuanjie || []).length === 3,
        (wo.jieguo.yunxuHuanjie || []).join(',')
    );

    // 2. 供应商备案新商品
    console.log('\n【3】供应商登记商品并完成海外采购备案上链');
    const suyuanMa = `FTP-2026-${String(9000 + Math.floor(Math.random() * 900)).slice(-4)}`;
    const pici = 'PC-CHECK-' + Date.now().toString().slice(-6);
    const chuangjian = await qingqiu('/shangpin', {
        method: 'POST',
        token: yonghu.gongyingshang.lingpai,
        body: {
            suyuanMa,
            shangpinMingcheng: '自检用澳洲燕麦片',
            guige: '1kg/袋',
            pici,
            yuanchandi: '澳大利亚·塔斯马尼亚',
            shuliang: 320,
            danwei: '袋',
            didian: '澳大利亚·霍巴特工厂',
            danzhengMingcheng: '原产地证明.pdf',
            beizhu: '系统自检数据'
        }
    });
    jilu(
        `备案上链（溯源码 ${suyuanMa}）`,
        chuangjian.zhuangtai === 201,
        chuangjian.jieguo && chuangjian.jieguo.kuai ? `区块 #${chuangjian.jieguo.kuai.index}` : JSON.stringify(chuangjian.jieguo)
    );

    // 3. 依序完成余下 5 个环节
    console.log('\n【4】环节 2-6 依次上链（角色权限 + 环节顺序）');
    const buzhou = [
        ['gongyingshang', 'chuchang_beian', '墨尔本港报关中心', { danzhengMingcheng: '出口报关单.pdf', danzhengHash: crypto.createHash('sha256').update(pici + 'baoguan').digest('hex') }],
        ['wuliu', 'guoji_wuliu', '南海国际航线（海运）', { shuzi: { wendu: 4.6 } }],
        ['wuliu', 'baoshui_ruku', '海口综合保税区 保税仓 C 区', { shuzi: { kuwei: 'C-02-11', wendu: 4.1 } }],
        ['haiguan', 'haiguan_fangxing', '海口综合保税区 查验场', { shuzi: { fangxingHao: 'HG-FX-CHECK-001' }, danzhengMingcheng: '海关放行通知单.pdf', danzhengHash: crypto.createHash('sha256').update(pici + 'fangxing').digest('hex') }],
        ['wuliu', 'guonei_tihuo', '海口综保直营店', { shuzi: { shouhuoren: '海口综保直营店' } }]
    ];
    for (const [juese, huanjie, didian, qita] of buzhou) {
        const jieguo = await qingqiu('/shijian', {
            method: 'POST',
            token: yonghu[juese].lingpai,
            body: Object.assign({ suyuanMa, huanjie, didian, beizhu: '系统自检' }, qita)
        });
        jilu(
            `${huanjie} 上链`,
            jieguo.zhuangtai === 201,
            jieguo.zhuangtai === 201 ? `区块 #${jieguo.jieguo.kuai.index}` : jieguo.jieguo && jieguo.jieguo.cuowu
        );
    }

    // 4. 越权拦截
    console.log('\n【5】越权与非法规操作拦截');
    const yuequan = await qingqiu('/shijian', {
        method: 'POST',
        token: yonghu.wuliu.lingpai,
        body: { suyuanMa, huanjie: 'haiguan_fangxing', didian: '非法地点' }
    });
    jilu('物流账号签发海关环节被拒绝', yuequan.zhuangtai === 403 || yuequan.zhuangtai === 409, yuequan.jieguo && yuequan.jieguo.cuowu);

    const tiaojie = await qingqiu('/shijian', {
        method: 'POST',
        token: yonghu.wuliu.lingpai,
        body: { suyuanMa, huanjie: 'guoji_wuliu', didian: '重复提交' }
    });
    jilu('重复/乱序提交被拒绝', tiaojie.zhuangtai === 409 || tiaojie.zhuangtai === 403, tiaojie.jieguo && tiaojie.jieguo.cuowu);

    // 绕过业务后端，直接向链节点提交一笔“伪造身份”交易：
    // 冒充海关角色，却用物流的私钥签名 —— 链端白名单必须拦下
    const { qianmingShijian } = require(path.join(__dirname, '..', '..', 'contracts', 'chain', 'qianmingJiaoyan.js'));
    const miyao = require(path.join(__dirname, '..', 'config', 'miyao.json'));
    const fangzaoJiaoyi = qianmingShijian(
        {
            leixing: 'suyuan_huanjie',
            shijianBianhao: `SJ-FORGERY-${Date.now()}`,
            suyuanMa,
            shangpinBianma: 'SP-FORGERY',
            shangpinMingcheng: '伪造商品',
            guige: '1kg',
            pici: pici,
            yuanchandi: '未知',
            shuliang: 1,
            danwei: '件',
            huanjie: 'haiwai_caiji',
            huanjieMingcheng: '海外采购备案',
            caozuoJuese: 'haiguan',
            gongyao: miyao.wuliu.gongyao,
            qiyeId: miyao.wuliu.qiyeId,
            didian: '伪造地点',
            beizhu: '伪造身份测试',
            shijianchuo: Date.now()
        },
        miyao.wuliu.siyao
    );
    let fangzaoZhuangtai = 0;
    let fangzaoXinxi = '';
    try {
        const xiangying = await fetch('http://127.0.0.1:3001/mineBlock', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ data: fangzaoJiaoyi }),
            signal: AbortSignal.timeout(8000)
        });
        fangzaoZhuangtai = xiangying.status;
        fangzaoXinxi = (await xiangying.json()).error || '';
    } catch (err) {
        fangzaoXinxi = err.message;
    }
    jilu('链端独立拦截伪造身份交易（绕过后端直连节点）', fangzaoZhuangtai === 403, fangzaoXinxi);

    // 5. 溯源重建与验签
    console.log('\n【6】溯源查询与链上验签');
    const suyuan = await qingqiu('/suyuan/' + suyuanMa);
    const sj = suyuan.jieguo || {};
    jilu('溯源记录可查询', suyuan.zhuangtai === 200);
    jilu(`环节数量 = 6`, (sj.huanjie || []).length === 6, `实际 ${(sj.huanjie || []).length}`);
    jilu('全部交易签名有效', Boolean(sj.yanzheng && sj.yanzheng.quanbuQianmingYouxiao));
    jilu('环节 1-6 连续', Boolean(sj.yanzheng && sj.yanzheng.wanzhengLianlu));
    jilu('全流程闭环', Boolean(sj.yanzheng && sj.yanzheng.yibihe), `最新区块 #${sj.yanzheng && sj.yanzheng.zuixinQuKuai}`);

    // 6. 存证与验真
    console.log('\n【7】单据存证与验真');
    const wenjianNeirong = `自检报告-${suyuanMa}-${Date.now()}`;
    const wenjianHash = crypto.createHash('sha256').update(wenjianNeirong).digest('hex');
    const cunzheng = await qingqiu('/cunzheng', {
        method: 'POST',
        token: yonghu.haiguan.lingpai,
        body: { danzhengMingcheng: '自检抽检报告.pdf', danzhengHash: wenjianHash, suyuanMa, beizhu: '系统自检存证' }
    });
    jilu('单据哈希存证上链', cunzheng.zhuangtai === 201, cunzheng.jieguo && cunzheng.jieguo.kuai ? `区块 #${cunzheng.jieguo.kuai.index}` : '');

    const yanzheng = await qingqiu('/cunzheng/yanzheng', { method: 'POST', body: { wenjianHash } });
    jilu('原文件哈希可验真', yanzheng.zhuangtai === 200 && yanzheng.jieguo.cunzai === true, yanzheng.jieguo && yanzheng.jieguo.jielun);

    const cuowuHash = await qingqiu('/cunzheng/yanzheng', {
        method: 'POST',
        body: { wenjianHash: crypto.createHash('sha256').update(wenjianNeirong + '被改过').digest('hex') }
    });
    jilu('篡改后的文件验真失败', cuowuHash.zhuangtai === 200 && cuowuHash.jieguo.cunzai === false);

    // 随附报关单哈希全链验真
    const baoguanHash = crypto.createHash('sha256').update(pici + 'baoguan').digest('hex');
    const suifuYanzheng = await qingqiu('/cunzheng/yanzheng', { method: 'POST', body: { wenjianHash: baoguanHash } });
    jilu(
        '环节随附报关单哈希可统一验真',
        suifuYanzheng.zhuangtai === 200 &&
            suifuYanzheng.jieguo.cunzai === true &&
            (suifuYanzheng.jieguo.lianShang || []).some((x) => x.laiyuan === 'huanjie'),
        suifuYanzheng.jieguo && suifuYanzheng.jieguo.jielun
    );

    // 安全检测演练接口（伪造拦截 + 单节点扰动与同步恢复）
    const weizaoYanlian = await qingqiu('/lian/yanlian/weizao', { method: 'POST', token: yonghu.jianguan.lingpai });
    jilu('安全检测：伪造身份拦截接口正常', weizaoYanlian.zhuangtai === 200 && weizaoYanlian.jieguo.blocked === true);

    const cuangaiYanlian = await qingqiu('/lian/yanlian/cuangai', {
        method: 'POST',
        token: yonghu.jianguan.lingpai,
        body: { juese: 'gongyingshang' }
    });
    jilu(
        '安全检测：单节点篡改立即检出异常',
        cuangaiYanlian.zhuangtai === 200 && cuangaiYanlian.jieguo.validation && cuangaiYanlian.jieguo.validation.valid === false
    );
    await qingqiu('/lian/tongbu', { method: 'POST', token: yonghu.jianguan.lingpai });
    const huifuCheck = await qingqiu('/lian/jiedian');
    jilu(
        '安全检测：触发 P2P 同步后受损节点自动恢复',
        (huifuCheck.jieguo.jiedian || []).every((x) => x.valid === true) && huifuCheck.jieguo.qukuaiYizhi === true
    );

    // 7. 区块与 Merkle 证明
    console.log('\n【8】区块浏览器与 Merkle 证明');
    const kuaiLie = await qingqiu('/lian/qukuai?ye=1&meiye=5');
    jilu('区块列表可读取', kuaiLie.zhuangtai === 200 && (kuaiLie.jieguo.liebiao || []).length > 0, `共 ${kuaiLie.jieguo.zongshu} 个区块`);
    const zuiXin = (kuaiLie.jieguo.liebiao || []).find((x) => x.index > 0);
    const kuaiXiang = zuiXin ? await qingqiu('/lian/qukuai/' + zuiXin.index) : { jieguo: {} };
    const diyiBi = ((kuaiXiang.jieguo.jiaoyi || [])[0]) || {};
    jilu('区块详情含交易与签名状态', Boolean(kuaiXiang.jieguo.qukuai) && diyiBi.qianmingYouxiao === true);
    jilu('Merkle 证明可校验', diyiBi.merkleKeyaozheng === true, `路径 ${(diyiBi.merkleZhengju || []).length} 层`);

    // 8. 四节点一致性
    console.log('\n【9】联盟节点一致性');
    const zhuangtai = await qingqiu('/lian/jiedian');
    const lie = zhuangtai.jieguo.jiedian || [];
    jilu('四个节点全部在线', lie.every((x) => x.zaixian));
    jilu('全网账本一致', zhuangtai.jieguo.qukuaiYizhi === true, `共识高度 ${zhuangtai.jieguo.gongshiGaodu}`);
    jilu('各节点全链校验通过', lie.every((x) => x.valid === true));

    // 9. 审计日志
    console.log('\n【10】审计日志（监管视角）');
    const rz = await qingqiu('/lian/rizhi?xianzhi=50', { token: yonghu.jianguan.lingpai });
    jilu('监管账号可查看审计日志', rz.zhuangtai === 200 && (rz.jieguo.liebiao || []).length > 0, `${(rz.jieguo.liebiao || []).length} 条`);
    const rzWu = await qingqiu('/lian/rizhi', { token: yonghu.wuliu.lingpai });
    jilu('物流账号无法查看审计日志', rzWu.zhuangtai === 403);

    // 10. 登出后接口不可用
    console.log('\n【11】令牌校验');
    const wuLingpai = await qingqiu('/shangpin');
    jilu('未登录访问业务接口被拒绝', wuLingpai.zhuangtai === 401);
    const cuoLingpai = await qingqiu('/shangpin', { token: 'zhe-shi-yi-ge-jia-lingpai' });
    jilu('伪造令牌被拒绝', cuoLingpai.zhuangtai === 401);

    console.log('\n==========================================================');
    console.log(` 自检完成：通过 ${tongguo} 项，失败 ${shibai} 项`);
    console.log('==========================================================');
    if (shibai > 0) {
        process.exit(1);
    }
}

zhuxing().catch((err) => {
    console.log('\n=-=-=-=-=-=', '自检异常:', err.message);
    console.log('请确认 4 个链节点与业务后端均已启动。');
    process.exit(1);
});
