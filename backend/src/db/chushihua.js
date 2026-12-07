/**
 * 初始数据：4 家联盟企业 + 4 个演示账号
 * 幂等执行，重复启动不会产生重复数据
 */
const { chaxunYi, zhixing, jiamiMima } = require('./shujuku');
const path = require('path');
const fs = require('fs');
const { lianmengLujing } = require('../peizhi');

const QIYE_LIEBIAO = [
    {
        id: 'QY-GYS-001',
        mingcheng: '澳洲南岭乳业（墨尔本）有限公司',
        juese: 'gongyingshang',
        xinyongDaima: 'AU-91310000MA1K3XYZ01',
        lianxiRen: '王采购',
        dianhua: '+61 3 9000 1001',
        dizhi: '澳大利亚 维多利亚州 墨尔本市 南岭大道 18 号'
    },
    {
        id: 'QY-WL-002',
        mingcheng: '海口综保跨境物流有限公司',
        juese: 'wuliu',
        xinyongDaima: 'CN-91460100MA5T8ABC02',
        lianxiRen: '李仓管',
        dianhua: '0898-6688 1002',
        dizhi: '海南省海口市综合保税区保税大道 6 号'
    },
    {
        id: 'QY-HG-003',
        mingcheng: '海口海关驻综合保税区办事处',
        juese: 'haiguan',
        xinyongDaima: 'CN-HG-460100-003',
        lianxiRen: '张关员',
        dianhua: '0898-6688 1003',
        dizhi: '海南省海口市综合保税区查验场 2 号'
    },
    {
        id: 'QY-JG-004',
        mingcheng: '海南自贸港口岸数字化监管中心',
        juese: 'jianguan',
        xinyongDaima: 'CN-JG-460100-004',
        lianxiRen: '赵审计',
        dianhua: '0898-6688 1004',
        dizhi: '海南省海口市国兴大道 9 号'
    }
];

const YONGHU_LIEBIAO = [
    { zhanghao: 'gys001', mima: '123456', xingming: '王采购', juese: 'gongyingshang', qiyeId: 'QY-GYS-001' },
    { zhanghao: 'wl001', mima: '123456', xingming: '李仓管', juese: 'wuliu', qiyeId: 'QY-WL-002' },
    { zhanghao: 'hg001', mima: '123456', xingming: '张关员', juese: 'haiguan', qiyeId: 'QY-HG-003' },
    { zhanghao: 'jg001', mima: '123456', xingming: '赵审计', juese: 'jianguan', qiyeId: 'QY-JG-004' }
];

function chushiHua() {
    // 企业
    for (const qiye of QIYE_LIEBIAO) {
        if (!chaxunYi('SELECT id FROM qiye WHERE id = ?', [qiye.id])) {
            zhixing(
                'INSERT INTO qiye (id, mingcheng, juese, xinyongDaima, lianxiRen, dianhua, dizhi) VALUES (?, ?, ?, ?, ?, ?, ?)',
                [qiye.id, qiye.mingcheng, qiye.juese, qiye.xinyongDaima, qiye.lianxiRen, qiye.dianhua, qiye.dizhi]
            );
        }
    }

    // 账号
    for (const yonghu of YONGHU_LIEBIAO) {
        if (!chaxunYi('SELECT id FROM yonghu WHERE zhanghao = ?', [yonghu.zhanghao])) {
            zhixing(
                'INSERT INTO yonghu (zhanghao, mimaZhaiyao, xingming, juese, qiyeId, zhuangtai, chuangjianShijian) VALUES (?, ?, ?, ?, ?, ?, ?)',
                [
                    yonghu.zhanghao,
                    jiamiMima(yonghu.mima),
                    yonghu.xingming,
                    yonghu.juese,
                    yonghu.qiyeId,
                    'zhengchang',
                    new Date().toISOString()
                ]
            );
            console.log('==========', `已创建演示账号 ${yonghu.zhanghao} / ${yonghu.mima}（${yonghu.xingming}）`);
        }
    }

    // 校验联盟白名单与数据库企业是否一致
    try {
        if (fs.existsSync(lianmengLujing)) {
            const baimingdan = JSON.parse(fs.readFileSync(lianmengLujing, 'utf8'));
            const bufen = Object.values(baimingdan)
                .filter((xiang) => !chaxunYi('SELECT id FROM qiye WHERE id = ?', [xiang.qiyeId]))
                .map((xiang) => xiang.qiyeId);
            if (bufen.length) {
                console.log('=-=-=-=-=-=', '白名单中的企业未入库:', bufen.join(','));
            }
        }
    } catch (err) {
        console.log('=-=-=-=-=-=', '校验联盟白名单失败:', err.message);
    }
}

module.exports = { chushiHua, QIYE_LIEBIAO, YONGHU_LIEBIAO };
