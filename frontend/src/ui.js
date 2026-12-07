/**
 * 通用 UI 组件与全局状态（无彩色圆角标签框、无圆圈套数字）
 */
(function (global) {
    const { reactive, ref } = Vue;

    const TUBIAO = {
        gaishu: '<rect x="3" y="3" width="7.5" height="9" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="5.5" rx="1.5"/><rect x="13.5" y="11.5" width="7.5" height="9.5" rx="1.5"/><rect x="3" y="15" width="7.5" height="6" rx="1.5"/>',
        shangpin: '<path d="M12 2.8 3.5 7.2v9.6L12 21.2l8.5-4.4V7.2L12 2.8Z"/><path d="M3.5 7.2 12 11.6l8.5-4.4M12 11.6v9.6"/>',
        shangliang: '<path d="M12 3v12m0-12-4 4m4-4 4 4"/><path d="M4 15.5V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3.5"/>',
        suyuan: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/><path d="M8.5 10.5h4M10.5 8.5v4"/>',
        cunzheng: '<path d="M6 3h8l5 5v13H6V3Z"/><path d="M14 3v5h5"/><path d="m9.2 14.2 1.8 1.8 3.8-4"/>',
        qukuai: '<path d="M12 2.5 3.5 7v10L12 21.5 20.5 17V7L12 2.5Z"/><path d="M3.5 7 12 11.5 20.5 7M12 11.5v10"/>',
        jiedian: '<circle cx="6" cy="6" r="2.8"/><circle cx="18" cy="6" r="2.8"/><circle cx="6" cy="18" r="2.8"/><circle cx="18" cy="18" r="2.8"/><path d="M8.8 6h6.4M8.8 18h6.4M6 8.8v6.4M18 8.8v6.4M8 8l8 8M16 8l-8 8"/>',
        rizhi: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
        tuichu: '<path d="M9 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4"/><path d="m16 16 4-4-4-4M20 12H9"/>',
        anquan: '<path d="M12 2.8 4.5 5.8v5.7c0 4.8 3.2 8.2 7.5 9.7 4.3-1.5 7.5-4.9 7.5-9.7V5.8L12 2.8Z"/><path d="m9 12.2 2 2 4.2-4.4"/>',
        lian: '<path d="M9.5 14.5 14.5 9.5"/><path d="M7.5 11.5 5.6 13.4a3.5 3.5 0 0 0 5 5l1.9-1.9"/><path d="m16.5 12.5 1.9-1.9a3.5 3.5 0 0 0-5-5l-1.9 1.9"/>',
        sousuo: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.6 15.6 4.9 4.9"/>',
        xinjian: '<path d="M12 5v14M5 12h14"/>',
        tongbu: '<path d="M20 11a8 8 0 0 0-14.6-4.5L3.5 8.5M4 13a8 8 0 0 0 14.6 4.5l1.9-2"/><path d="M3.5 4.5v4h4M20.5 19.5v-4h-4"/>',
        fuzhi: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
        yifu: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
        cuowu: '<circle cx="12" cy="12" r="9"/><path d="M12 8v4.5M12 16h.01"/>',
        qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 19h2v2M19 14h2v2"/>',
        print: '<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="1.5"/><path d="M7 14h10v6H7z"/>',
        upload: '<path d="M12 15V4m0 0-4 4m4-4 4 4"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
        external: '<path d="M14 4h6v6M20 4 10 14"/><path d="M18 13v6a1.5 1.5 0 0 1-1.5 1.5H5.5A1.5 1.5 0 0 1 4 19V7.5A1.5 1.5 0 0 1 5.5 6h6"/>',
        key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8.5-8.5M16 7l2.5 2.5M18.5 4.5 21 7"/>'
    };

    const FTP = {
        TUBIAO,
        tu: (ming) => TUBIAO[ming] || '',
        tishi: function (xiaoxi, leixing) {
            if (window.ElMessage) {
                window.ElMessage({ message: xiaoxi, type: leixing || 'success', duration: 2400, showClose: true });
            }
        },
        cuowu: function (xiaoxi) {
            FTP.tishi(xiaoxi, 'error');
        },
        fuZhi: async function (wenben) {
            const chenggong = await global.API.fuzhi(wenben);
            FTP.tishi(chenggong ? '已复制到剪贴板' : '复制失败', chenggong ? 'success' : 'warning');
            return chenggong;
        }
    };

    const zhuangtai = reactive({
        yonghu: global.API.quYonghu(),
        yunxuHuanjie: [],
        jiedianZaixian: 0,
        jiedianZongshu: 4,
        jiedianZhaiyao: [],
        qukuaiYizhi: true,
        gongshiGaodu: 0,
        huanjie: [],
        chengyuanBiao: {}
    });

    FTP.zhuangtai = zhuangtai;

    FTP.shezhiYonghu = function (yonghu) {
        zhuangtai.yonghu = yonghu;
        global.API.cunYonghu(yonghu);
    };

    FTP.qingchu = function () {
        zhuangtai.yonghu = null;
        global.API.tuichu();
    };

    FTP.tongbuChengyuan = async function () {
        if (!global.API.quLingpai()) return;
        try {
            const jieguo = await global.API.huanjie();
            zhuangtai.chengyuanBiao = jieguo.chengyuan || {};
            zhuangtai.yunxuHuanjie = jieguo.woYunxu || [];
        } catch (err) {
            /* 忽略 */
        }
    };

    FTP.shuaxinJiedian = async function () {
        try {
            const jieguo = await global.API.jiedian();
            zhuangtai.jiedianZaixian = jieguo.zaixianShu;
            zhuangtai.jiedianZongshu = jieguo.zongshu;
            zhuangtai.jiedianZhaiyao = (jieguo.jiedian || []).map((j) => ({
                juese: j.juese,
                mingcheng: j.mingcheng,
                zaixian: j.zaixian,
                valid: j.valid,
                gaodu: j.gaodu
            }));
            zhuangtai.qukuaiYizhi = jieguo.qukuaiYizhi;
            zhuangtai.gongshiGaodu = jieguo.gongshiGaodu;
        } catch (err) {
            zhuangtai.jiedianZaixian = 0;
        }
    };

    const zujian = {};

    // 品牌标识：直角方块内两枚首尾相接的区块（与全站 0px 几何体系一致）
    zujian.Biaoshi = {
        props: { daxiao: { type: [Number, String], default: 24 } },
        template: `<svg class="pinpai-biaoshi" :width="daxiao" :height="daxiao" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect width="24" height="24" rx="0" fill="#0F6CBD" />
            <rect x="5" y="5" width="7.5" height="7.5" rx="0" fill="#FFFFFF" />
            <rect x="12.3" y="12.3" width="6.7" height="6.7" rx="0" stroke="#FFFFFF" stroke-width="1.6" />
        </svg>`
    };

    zujian.Tubiao = {
        props: { ming: String, daxiao: { type: [Number, String], default: 16 } },
        template: `<svg :width="daxiao" :height="daxiao" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" v-html="tuxing" aria-hidden="true"></svg>`,
        computed: {
            tuxing: function () {
                return FTP.tu(this.ming);
            }
        }
    };

    // 纯净内联哈希：点击复制 + 绿钩瞬时反馈（无圆角灰底框）
    zujian.Hash = {
        props: { zhi: String, chang: { type: Number, default: 10 }, quan: Boolean },
        template: `
            <span class="hash" :class="{ copied: yifuzhi }" :title="zhi || ''" @click.stop="fuzhi">
                <span class="hash-text">{{ xianshi }}</span>
                <ftp-tubiao v-if="zhi" :ming="yifuzhi ? 'yifu' : 'fuzhi'" :daxiao="12" class="hash-ico" />
            </span>`,
        setup: function (props) {
            const yifuzhi = ref(false);
            let timer = null;
            async function fuzhi() {
                if (!props.zhi) return;
                const ok = await FTP.fuZhi(props.zhi);
                if (ok) {
                    yifuzhi.value = true;
                    clearTimeout(timer);
                    timer = setTimeout(() => {
                        yifuzhi.value = false;
                    }, 1200);
                }
            }
            return { yifuzhi, fuzhi };
        },
        computed: {
            xianshi: function () {
                if (!this.zhi) return '—';
                return this.quan ? this.zhi : global.API.duanHash(this.zhi, this.chang);
            }
        }
    };

    zujian.Kong = {
        props: { wenben: { type: String, default: '暂无记录' }, tubiao: { type: String, default: 'qukuai' } },
        template: `
            <div class="kong-zhuangtai">
                <div class="tuxing"><ftp-tubiao :ming="tubiao" :daxiao="22" /></div>
                <div>{{ wenben }}</div>
                <div v-if="$slots.default" class="kong-caozuo"><slot /></div>
            </div>`
    };

    // 页头：纯黑体标题 + 纯文字计数 + 操作按钮
    zujian.YeTou = {
        props: { biaoti: String, biaoji: String },
        template: `
            <div class="ye-tou">
                <div class="ye-tou-zuo">
                    <h2>{{ biaoti }}</h2>
                    <span v-if="biaoji" class="ye-biaoji">{{ biaoji }}</span>
                </div>
                <div class="caozuo"><slot /></div>
            </div>`
    };

    // 状态文字：直接对应语义色 + 粗体，无圆点、无圆角彩色框
    zujian.Zhuangtai = {
        props: { zhi: String },
        template: `<span class="zhuangtai-wen" :class="leibie">{{ wenben }}</span>`,
        computed: {
            wenben: function () {
                return global.API.ZHUANGTAI_WENBEN[this.zhi] || this.zhi || '—';
            },
            leibie: function () {
                if (this.zhi === 'yijiaofu') return 'ok';
                if (this.zhi === 'yifangxing') return 'warn';
                if (this.zhi === 'baoshui' || this.zhi === 'yunshu') return 'blue';
                if (this.zhi === 'yibaoguan') return 'sky';
                if (this.zhi === 'zaitu') return 'slate';
                return 'muted';
            }
        }
    };

    // 极简跨境流转时间轴（序号标尺 + 粗体语义色状态，无圆点、无圆角标签盒）
    zujian.ShijianZhou = {
        props: {
            huanjie: { type: Array, default: () => [] },
            zongshu: { type: Number, default: 6 },
            keChaZhengju: { type: Boolean, default: false }
        },
        emits: ['merkle'],
        template: `
            <div class="shijian-zhou">
                <div
                    class="shijian-jiedian"
                    v-for="(xiang, suoyin) in quanbu"
                    :key="suoyin"
                    :style="{ '--stagger': suoyin }"
                >
                    <div class="jiedian-xu-col" :class="{ wancheng: xiang.yiwancheng, dangqian: xiang.dangqian }">
                        {{ String(xiang.xuhao).padStart(2, '0') }}
                    </div>

                    <div class="jiedian-ka" v-if="xiang.yiwancheng">
                        <div class="jiedian-ka-tou">
                            <b class="jiedian-ming">{{ xiang.huanjieMingcheng }}</b>
                            <span class="juese-wen ruo">{{ xiang.caozuoJueseMingcheng }}</span>
                            <span v-if="xiang.haoshi" class="jiedian-haoshi">+{{ xiang.haoshi }}</span>
                            <span class="shijian">{{ shijian(xiang.shijianchuo) }}</span>
                        </div>

                        <div class="jiedian-neirong">
                            <div class="xiang"><span>地点</span><b>{{ xiang.didian || '—' }}</b></div>
                            <div class="xiang"><span>主体</span><b>{{ xiang.qiyeMingcheng || '—' }}</b></div>
                            <div class="xiang" v-if="xiang.danzhengMingcheng"><span>单据</span><b>{{ xiang.danzhengMingcheng }}</b></div>
                            <div class="xiang" v-if="xiang.shuzi && xiang.shuzi.wendu !== undefined">
                                <span>温控</span>
                                <span class="zhuangtai-wen" :class="Number(xiang.shuzi.wendu) <= 8 ? 'ok' : 'warn'">
                                    {{ xiang.shuzi.wendu }} ℃
                                </span>
                            </div>
                            <div class="xiang" v-if="xiang.shuzi && xiang.shuzi.kuwei"><span>库位</span><b class="mono">{{ xiang.shuzi.kuwei }}</b></div>
                            <div class="xiang" v-if="xiang.shuzi && xiang.shuzi.fangxingHao"><span>放行号</span><b class="mono">{{ xiang.shuzi.fangxingHao }}</b></div>
                            <div class="xiang" v-if="xiang.shuzi && xiang.shuzi.shouhuoren"><span>收货方</span><b>{{ xiang.shuzi.shouhuoren }}</b></div>
                            <div class="xiang" v-if="xiang.danzhengHash"><span>单据指纹</span><ftp-hash :zhi="xiang.danzhengHash" :chang="8" /></div>
                        </div>

                        <div class="jiedian-di">
                            <span class="mono" style="color:var(--brand);font-weight:700">区块 #{{ xiang.kuaimaIndex }}</span>
                            <ftp-hash :zhi="xiang.kuaimaHash" :chang="8" />
                            <span v-if="xiang.qianmingYouxiao === true" class="zhuangtai-wen ok">签名有效</span>
                            <span v-else-if="xiang.qianmingYouxiao === false" class="zhuangtai-wen err">签名异常</span>
                            <button
                                v-if="keChaZhengju"
                                type="button"
                                class="btn-link-inline"
                                @click="$emit('merkle', xiang)"
                            >Merkle 证明</button>
                        </div>
                    </div>

                    <div class="jiedian-ka" v-else>
                        <div class="jiedian-ka-tou">
                            <b class="jiedian-ming" style="color:var(--ink-muted)">{{ xiang.huanjieMingcheng }}</b>
                            <span class="zhuangtai-wen" :class="xiang.dangqian ? 'warn' : 'muted'">
                                {{ xiang.dangqian ? '待签署' : '未开始' }}
                            </span>
                        </div>
                    </div>
                </div>
            </div>`,
        computed: {
            quanbu: function () {
                const liebiao = [];
                for (let i = 0; i < this.zongshu; i++) {
                    const jilu = this.huanjie[i];
                    if (jilu) {
                        const prev = i > 0 ? this.huanjie[i - 1] : null;
                        const delta = prev ? Number(jilu.shijianchuo) - Number(prev.shijianchuo) : 0;
                        liebiao.push(
                            Object.assign({}, jilu, {
                                xuhao: i + 1,
                                yiwancheng: true,
                                haoshi: delta > 0 ? global.API.shichang(delta) : '',
                                caozuoJueseMingcheng: global.API.JUESE_WENBEN[jilu.caozuoJuese] || jilu.caozuoJuese
                            })
                        );
                    } else {
                        const dingyi = (global.API.QUANBU_HUANJIE || [])[i] || {};
                        liebiao.push({
                            xuhao: i + 1,
                            yiwancheng: false,
                            dangqian: i === this.huanjie.length,
                            huanjieMingcheng: dingyi.mingcheng || '待定环节'
                        });
                    }
                }
                return liebiao;
            }
        },
        methods: {
            shijian: global.API.shijian
        }
    };

    FTP.zujian = zujian;
    global.FTP = FTP;
})(window);
