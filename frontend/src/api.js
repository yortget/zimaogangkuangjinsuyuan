/**
 * 前端 API 封装与通用格式化工具
 */
(function (global) {
    const JICHU = (function () {
        if (location.port === '5173' || location.port === '5174') {
            return 'http://127.0.0.1:8080/api';
        }
        if (window.__FTP_API_JICHU__) {
            return window.__FTP_API_JICHU__;
        }
        return location.origin + '/api';
    })();

    const CUNCHU_JIAN = 'ftp_suyuan_yonghu';
    const CUNCHU_LINGPAI = 'ftp_suyuan_lingpai';

    function quLingpai() {
        return localStorage.getItem(CUNCHU_LINGPAI) || '';
    }

    function cunYonghu(yonghu) {
        localStorage.setItem(CUNCHU_JIAN, JSON.stringify(yonghu || null));
    }

    function quYonghu() {
        try {
            return JSON.parse(localStorage.getItem(CUNCHU_JIAN) || 'null');
        } catch (err) {
            return null;
        }
    }

    function tuichu() {
        localStorage.removeItem(CUNCHU_LINGPAI);
        localStorage.removeItem(CUNCHU_JIAN);
    }

    async function qingqiu(luxian, xuanxiang) {
        const canshu = Object.assign({ method: 'GET', headers: {} }, xuanxiang || {});
        canshu.headers = Object.assign({ 'Content-Type': 'application/json' }, canshu.headers || {});
        const lingpai = quLingpai();
        if (lingpai) {
            canshu.headers.Authorization = 'Bearer ' + lingpai;
        }
        if (canshu.body && typeof canshu.body !== 'string') {
            canshu.body = JSON.stringify(canshu.body);
        }

        let xiangying;
        try {
            xiangying = await fetch(JICHU + luxian, canshu);
        } catch (err) {
            throw new Error('无法连接业务后端服务');
        }

        const wenben = await xiangying.text();
        let jieguo = null;
        try {
            jieguo = wenben ? JSON.parse(wenben) : null;
        } catch (err) {
            jieguo = { cuowu: wenben };
        }

        if (xiangying.status === 401) {
            tuichu();
            if (location.hash.indexOf('/denglu') < 0 && location.hash.indexOf('/yanzheng/') < 0) {
                location.hash = '#/denglu';
            }
            throw new Error((jieguo && jieguo.cuowu) || '登录已失效');
        }
        if (!xiangying.ok) {
            throw new Error((jieguo && (jieguo.cuowu || jieguo.error)) || '请求失败 ' + xiangying.status);
        }
        return jieguo;
    }

    // ---------- 格式化工具 ----------
    function shijian(wenben) {
        if (!wenben && wenben !== 0) return '—';
        const riqi = typeof wenben === 'number' ? new Date(wenben) : new Date(wenben);
        if (isNaN(riqi.getTime())) return '—';
        const bu = (n) => String(n).padStart(2, '0');
        return `${riqi.getFullYear()}-${bu(riqi.getMonth() + 1)}-${bu(riqi.getDate())} ${bu(riqi.getHours())}:${bu(riqi.getMinutes())}:${bu(riqi.getSeconds())}`;
    }

    function duanShijian(wenben) {
        const quan = shijian(wenben);
        return quan === '—' ? quan : quan.slice(5, 16);
    }

    function shichang(ms) {
        const zhi = Number(ms);
        if (!Number.isFinite(zhi) || zhi <= 0) return '—';
        const fen = Math.round(zhi / 60000);
        if (fen < 60) return fen + ' 分钟';
        const shi = Math.floor(fen / 60);
        const yufen = fen % 60;
        if (shi < 24) return yufen ? `${shi} 小时 ${yufen} 分` : `${shi} 小时`;
        const tian = Math.floor(shi / 24);
        const yushi = shi % 24;
        return yushi ? `${tian} 天 ${yushi} 小时` : `${tian} 天`;
    }

    function duanHash(hash, chang) {
        if (!hash) return '—';
        const n = chang || 10;
        return hash.length <= n * 2 ? hash : hash.slice(0, n) + '…' + hash.slice(-6);
    }

    async function wenjianHash(file) {
        const buf = await file.arrayBuffer();
        const digest = await crypto.subtle.digest('SHA-256', buf);
        return Array.from(new Uint8Array(digest))
            .map((b) => b.toString(16).padStart(2, '0'))
            .join('');
    }

    const JUESE_WENBEN = {
        gongyingshang: '海外供应商',
        wuliu: '保税物流',
        haiguan: '自贸港海关',
        jianguan: '口岸监管平台'
    };

    const ZHUANGTAI_WENBEN = {
        zaitu: '海外备案',
        yibaoguan: '已报关',
        yunshu: '国际运输',
        baoshui: '保税仓储',
        yifangxing: '海关放行',
        yijiaofu: '已交付'
    };

    function fuzhi(wenben) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            return navigator.clipboard.writeText(wenben).then(() => true).catch(() => false);
        }
        try {
            const ta = document.createElement('textarea');
            ta.value = wenben;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            const ok = document.execCommand('copy');
            document.body.removeChild(ta);
            return Promise.resolve(ok);
        } catch (err) {
            return Promise.resolve(false);
        }
    }

    global.API = {
        JICHU,
        qingqiu,
        quLingpai,
        quYonghu,
        cunYonghu,
        tuichu,
        shijian,
        duanShijian,
        shichang,
        duanHash,
        wenjianHash,
        fuzhi,
        JUESE_WENBEN,
        ZHUANGTAI_WENBEN,
        // 业务接口
        denglu: (zhanghao, mima) => qingqiu('/renzheng/denglu', { method: 'POST', body: { zhanghao, mima } }),
        wo: () => qingqiu('/renzheng/wo'),
        shangpin: (canshu) => qingqiu('/shangpin' + (canshu || '')),
        xinjianShangpin: (shuju) => qingqiu('/shangpin', { method: 'POST', body: shuju }),
        shijianLiebiao: (canshu) => qingqiu('/shijian' + (canshu || '')),
        tijiaoHuanjie: (shuju) => qingqiu('/shijian', { method: 'POST', body: shuju }),
        huanjie: () => qingqiu('/huanjie'),
        suyuan: (suyuanMa) => qingqiu('/suyuan/' + encodeURIComponent(suyuanMa)),
        zhengju: (suyuanMa, bianhao) =>
            qingqiu('/suyuan/' + encodeURIComponent(suyuanMa) + '/zhengju/' + encodeURIComponent(bianhao)),
        cunzheng: (canshu) => qingqiu('/cunzheng' + (canshu || '')),
        tijiaoCunzheng: (shuju) => qingqiu('/cunzheng', { method: 'POST', body: shuju }),
        yanzhengCunzheng: (wenjianHash) => qingqiu('/cunzheng/yanzheng', { method: 'POST', body: { wenjianHash } }),
        tongji: () => qingqiu('/lian/tongji'),
        jiedian: () => qingqiu('/lian/jiedian'),
        qukuai: (canshu) => qingqiu('/lian/qukuai' + (canshu || '')),
        qukuaiXiangqing: (index) => qingqiu('/lian/qukuai/' + index),
        tongbu: () => qingqiu('/lian/tongbu', { method: 'POST' }),
        yanlianWeizao: () => qingqiu('/lian/yanlian/weizao', { method: 'POST' }),
        yanlianCuangai: (juese) => qingqiu('/lian/yanlian/cuangai', { method: 'POST', body: { juese } }),
        rizhi: (canshu) => qingqiu('/lian/rizhi' + (canshu || '')),
        huanjieZidian: () => qingqiu('/lian/huanjie')
    };
})(window);
