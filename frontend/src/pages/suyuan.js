/**
 * 溯源查询（白纸公证凭证风格，无深蓝渐变底、无圆角彩色框）
 */
(function () {
    const { ref, computed, onMounted, onBeforeUnmount, watch } = Vue;
    const { useRoute } = VueRouter;
    const API = window.API;
    const FTP = window.FTP;

    window.YeSuyuan = {
        template: `
        <div>
            <div class="no-print" style="margin-bottom:18px">
                <div class="hang" style="justify-content:space-between;gap:12px;flex-wrap:wrap">
                    <div class="hang" style="gap:8px;flex:1;min-width:260px">
                        <el-input
                            v-model="suyuanMa"
                            placeholder="输入溯源码"
                            style="max-width:340px"
                            clearable
                            @keyup.enter="chaxun(false)"
                        >
                            <template #prefix><ftp-tubiao ming="sousuo" :daxiao="14" /></template>
                        </el-input>
                        <el-button type="primary" :loading="anniuJiazai" @click="chaxun(false)">查询</el-button>
                    </div>
                    <div v-if="shuju" class="hang" style="gap:10px">
                        <el-button @click="dayin">打印凭证</el-button>
                        <el-button type="primary" @click="dakaiGongkai">公开验真页</el-button>
                    </div>
                </div>
                <div class="tab-strip" style="margin-top:10px;border-bottom:1px solid var(--edge);gap:14px">
                    <button
                        v-for="xiang in kuaijie"
                        :key="xiang.suyuanMa"
                        type="button"
                        class="tab-btn"
                        :class="{ active: shuju && shuju.suyuanMa === xiang.suyuanMa }"
                        @click="qiehuanMa(xiang.suyuanMa)"
                    >
                        <span class="mono">{{ xiang.suyuanMa }}</span>
                        <em>{{ xiang.shangpinMingcheng.slice(0, 4) }}</em>
                    </button>
                </div>
            </div>

            <div v-if="cuowu" style="margin-top:16px">
                <el-alert :title="cuowu" type="error" :closable="false" show-icon />
            </div>

            <template v-if="shuju">
                <div class="passport-card" style="margin-top:16px">
                    <div class="passport-banner">
                        <div class="passport-main">
                            <div class="passport-meta-top">
                                <span class="passport-code">{{ shuju.suyuanMa }}</span>
                                <span class="zhuangtai-wen" :class="shuju.yanzheng.quanbuQianmingYouxiao ? 'ok' : 'err'">
                                    {{ shuju.yanzheng.quanbuQianmingYouxiao ? 'Ed25519 全链验签通过' : '签名异常' }}
                                </span>
                            </div>
                            <h2>{{ shuju.shangpin.shangpinMingcheng }}</h2>
                            <div class="passport-specs">
                                <span>规格<b>{{ shuju.shangpin.guige }}</b></span>
                                <span>批次<b class="mono">{{ shuju.shangpin.pici }}</b></span>
                                <span>原产地<b>{{ shuju.shangpin.yuanchandi }}</b></span>
                                <span>数量<b class="mono">{{ shuju.shangpin.shuliang }}</b> {{ shuju.shangpin.danwei }}</span>
                            </div>
                        </div>

                        <div class="passport-right">
                            <ftp-seal :valid="shuju.yanzheng.quanbuQianmingYouxiao" :closed="shuju.yanzheng.yibihe" />
                            <div class="no-print">
                                <ftp-qr :text="gongkaiUrl" :size="82" />
                            </div>
                        </div>
                    </div>

                    <div class="passport-metrics">
                        <div class="passport-metric">
                            <span>当前状态</span>
                            <b>{{ zhuangtaiWenben }}（<span class="mono">{{ shuju.jindu }}/{{ shuju.jinduZongshu }}</span>）</b>
                        </div>
                        <div class="passport-metric">
                            <span>最新区块</span>
                            <b class="mono">#{{ shuju.yanzheng.zuixinQuKuai }}</b>
                        </div>
                        <div class="passport-metric">
                            <span>冷链温控</span>
                            <b v-if="shuju.wenkong && shuju.wenkong.jilu && shuju.wenkong.jilu.length">
                                <span class="mono">{{ shuju.wenkong.zuidi }}–{{ shuju.wenkong.zuigao }}</span> ℃ · {{ shuju.wenkong.hegui ? '合规' : '恒温' }}
                            </b>
                            <b v-else>常温</b>
                        </div>
                        <div class="passport-metric">
                            <span>流转总耗时</span>
                            <b>{{ shichang(shuju.shixiao && shuju.shixiao.zongHaishiMs) }}</b>
                        </div>
                        <div class="passport-metric">
                            <span>链路连续性</span>
                            <b :style="{ color: shuju.yanzheng.wanzhengLianlu ? 'var(--semantic-ok)' : 'var(--semantic-err)' }">
                                {{ shuju.yanzheng.wanzhengLianlu ? '1–' + shuju.jindu + ' 连续' : '存在断点' }}
                            </b>
                        </div>
                    </div>

                    <div class="stage-track">
                        <div
                            v-for="(h, i) in quanbuHuanjie"
                            :key="h.daiMa"
                            class="stage-step"
                            :class="{ done: i < shuju.jindu, current: i === shuju.jindu }"
                        >
                            <div class="stage-bar"></div>
                            <div class="stage-step-head">
                                <span class="stage-step-num">0{{ i + 1 }}</span>
                                <span class="stage-step-name">{{ h.mingcheng }}</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="wangge" style="grid-template-columns:1.85fr 1fr;margin-top:16px;align-items:start">
                    <div class="ka">
                        <div class="ka-tou">
                            <h3>全链路流转记录</h3>
                            <span class="fuzhu">{{ shuju.huanjie.length }} / 6 环节</span>
                        </div>
                        <div class="ka-ti">
                            <ftp-shijian-zhou :huanjie="shuju.huanjie" :zongshu="6" :ke-cha-zhengju="true" @merkle="kanZhengju" />
                        </div>
                    </div>

                    <div class="ka">
                        <div class="ka-tou">
                            <h3>关联单据存证</h3>
                            <span class="fuzhu">{{ (shuju.cunzheng || []).length }} 份</span>
                        </div>
                        <div class="ka-ti" style="padding:10px 24px 16px">
                            <div
                                v-for="cz in shuju.cunzheng"
                                :key="cz.shijianBianhao"
                                style="padding:10px 0;border-bottom:1px solid var(--edge-soft)"
                            >
                                <div style="font-size:13.5px;font-weight:500;color:var(--ink-primary);margin-bottom:4px">{{ cz.danzhengMingcheng }}</div>
                                <div class="hang" style="justify-content:space-between;flex-wrap:wrap">
                                    <ftp-hash :zhi="cz.danzhengHash" :chang="10" />
                                    <span class="wenben-er"><span class="mono">#{{ cz.kuaimaIndex }}</span> · {{ jueseWenben(cz.caozuoJuese) }}</span>
                                </div>
                            </div>
                            <ftp-kong v-if="!shuju.cunzheng || shuju.cunzheng.length === 0" wenben="暂无独立关联存证" tubiao="cunzheng" />
                        </div>
                    </div>
                </div>
            </template>

            <div v-else-if="!jiazai && !cuowu" class="ka" style="margin-top:16px">
                <ftp-kong wenben="请输入溯源码查询" tubiao="suyuan" />
            </div>

            <el-dialog v-model="zhengjuKejian" title="Merkle 证明树" width="640px">
                <ftp-merkle-tree v-if="zhengju" :zhengju="zhengju" :event-id="zhengjuJiaoyi.shijianBianhao" />
            </el-dialog>
        </div>`,
        setup: function () {
            const route = useRoute();
            const suyuanMa = ref('');
            const shuju = ref(null);
            const jiazai = ref(false);
            const anniuJiazai = ref(false);
            let jiazaiTimer = null;
            let qingqiuHao = 0;
            const cuowu = ref('');
            const kuaijie = ref([]);
            const zhengjuKejian = ref(false);
            const zhengju = ref(null);
            const zhengjuJiaoyi = ref({});

            const quanbuHuanjie = computed(() => API.QUANBU_HUANJIE || []);
            const gongkaiUrl = computed(() =>
                shuju.value ? location.origin + location.pathname + '#/yanzheng/' + encodeURIComponent(shuju.value.suyuanMa) : ''
            );
            const zhuangtaiWenben = computed(() => {
                if (!shuju.value) return '';
                const biao = { 1: '海外备案', 2: '已报关', 3: '国际运输', 4: '保税仓储', 5: '海关放行', 6: '已交付' };
                return biao[shuju.value.jindu] || '待上链';
            });

            function jueseWenben(juese) {
                return API.JUESE_WENBEN[juese] || juese;
            }
            function shichang(ms) {
                return API.shichang(ms);
            }
            function duanHash(h, n) {
                return API.duanHash(h, n);
            }

            async function chaxun(jingmo) {
                const ma = (suyuanMa.value || '').trim();
                if (!ma) {
                    FTP.cuowu('请输入溯源码');
                    return;
                }
                const dangqianHao = ++qingqiuHao;
                jiazai.value = true;
                cuowu.value = '';
                if (jiazaiTimer) {
                    clearTimeout(jiazaiTimer);
                    jiazaiTimer = null;
                }
                if (jingmo === true) {
                    anniuJiazai.value = false;
                } else {
                    jiazaiTimer = setTimeout(() => {
                        if (dangqianHao === qingqiuHao) anniuJiazai.value = true;
                    }, 220);
                }
                try {
                    const fanhui = await API.suyuan(ma);
                    if (dangqianHao !== qingqiuHao) return;
                    shuju.value = fanhui;
                } catch (err) {
                    if (dangqianHao !== qingqiuHao) return;
                    shuju.value = null;
                    cuowu.value = err.message;
                } finally {
                    if (dangqianHao === qingqiuHao) {
                        if (jiazaiTimer) {
                            clearTimeout(jiazaiTimer);
                            jiazaiTimer = null;
                        }
                        jiazai.value = false;
                        anniuJiazai.value = false;
                    }
                }
            }

            function qiehuanMa(ma) {
                if (shuju.value && shuju.value.suyuanMa === ma && suyuanMa.value === ma) return;
                suyuanMa.value = ma;
                chaxun(true);
            }

            async function kanZhengju(jiaoyi) {
                try {
                    const fanhui = await API.zhengju(shuju.value.suyuanMa, jiaoyi.shijianBianhao);
                    zhengju.value = fanhui.zhengju;
                    zhengjuJiaoyi.value = jiaoyi;
                    zhengjuKejian.value = true;
                } catch (err) {
                    FTP.cuowu(err.message);
                }
            }

            function dakaiGongkai() {
                window.open(gongkaiUrl.value, '_blank');
            }
            function dayin() {
                window.print();
            }

            async function jiazaiKuaijie() {
                try {
                    const jieguo = await API.shangpin('?xianzhi=8');
                    const list = (jieguo.liebiao || []).map((x) => ({
                        suyuanMa: x.suyuanMa,
                        shangpinMingcheng: x.shangpinMingcheng
                    }));
                    list.sort((a, b) => {
                        if (a.suyuanMa === 'FTP-2026-0001') return -1;
                        if (b.suyuanMa === 'FTP-2026-0001') return 1;
                        return a.suyuanMa.localeCompare(b.suyuanMa);
                    });
                    kuaijie.value = list.slice(0, 6);
                } catch (err) {
                    /* 忽略 */
                }
            }

            watch(
                () => route.query.ma,
                (ma) => {
                    if (ma && ma !== suyuanMa.value) {
                        suyuanMa.value = String(ma);
                        chaxun(true);
                    }
                }
            );

            onMounted(async () => {
                await jiazaiKuaijie();
                const ma = route.query.ma;
                if (ma) {
                    suyuanMa.value = String(ma);
                    chaxun(true);
                } else if (kuaijie.value.length) {
                    suyuanMa.value = kuaijie.value[0].suyuanMa;
                    chaxun(true);
                }
            });

            onBeforeUnmount(() => {
                if (jiazaiTimer) {
                    clearTimeout(jiazaiTimer);
                    jiazaiTimer = null;
                }
            });

            return {
                suyuanMa,
                shuju,
                jiazai,
                anniuJiazai,
                cuowu,
                kuaijie,
                zhengjuKejian,
                zhengju,
                zhengjuJiaoyi,
                quanbuHuanjie,
                gongkaiUrl,
                zhuangtaiWenben,
                chaxun,
                qiehuanMa,
                kanZhengju,
                dakaiGongkai,
                dayin,
                jueseWenben,
                shichang,
                duanHash
            };
        }
    };
})();
