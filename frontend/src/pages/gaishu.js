/**
 * 首页门户与数据概览（融合官方门户中枢检索 + 4 栏架构指标 + 非对称 Bento 实况看板）
 */
(function () {
    const { ref, computed, onMounted, onBeforeUnmount, nextTick } = Vue;
    const API = window.API;
    const FTP = window.FTP;

    window.YeGaishu = {
        template: `
        <div class="portal-page">
            <section class="portal-hero">
                <h1 class="portal-hero-title">海南自贸港跨境商品溯源与存证</h1>

                <div class="portal-search">
                    <ftp-tubiao ming="sousuo" :daxiao="18" class="portal-search-ico" />
                    <input
                        id="shouye-sousuo"
                        v-model="chaxunCi"
                        type="text"
                        placeholder="输入商品溯源码或区块高度"
                        @keyup.enter="zhixingChaxun"
                    />
                    <button type="button" class="portal-search-btn" @click="zhixingChaxun">立即查验</button>
                </div>
            </section>

            <section class="portal-section">
                <div class="ye-tou portal-sec-head">
                    <h2>数据概览</h2>
                    <div class="caozuo">
                        <el-button @click="shuaxin" :loading="jiazai">刷新数据</el-button>
                        <el-button v-if="nengShangLian" type="primary" @click="$router.push('/shangliang')">环节上链</el-button>
                    </div>
                </div>

                <div class="portal-kpis">
                    <div class="zhibiao-ka portal-kpi" role="button" tabindex="0" @click="$router.push('/qukuai')" @keyup.enter="$router.push('/qukuai')">
                        <span class="biaoti">链上交易总数</span>
                        <div class="shuzi"><ftp-count :value="tongji.jiaoyiShu" /><small>笔</small></div>
                    </div>

                    <div class="zhibiao-ka portal-kpi" role="button" tabindex="0" @click="$router.push('/qukuai')" @keyup.enter="$router.push('/qukuai')">
                        <span class="biaoti">联盟链区块高度</span>
                        <div class="shuzi">#<ftp-count :value="tongji.gaodu" /><small>块</small></div>
                    </div>

                    <div class="zhibiao-ka portal-kpi" role="button" tabindex="0" @click="$router.push('/shangpin')" @keyup.enter="$router.push('/shangpin')">
                        <span class="biaoti">在链商品批次</span>
                        <div class="shuzi"><ftp-count :value="tongji.suyuanShu" /><small>批</small></div>
                    </div>

                    <div class="zhibiao-ka portal-kpi" role="button" tabindex="0" @click="$router.push('/cunzheng')" @keyup.enter="$router.push('/cunzheng')">
                        <span class="biaoti">单据哈希存证</span>
                        <div class="shuzi"><ftp-count :value="tongji.cunzhengShu" /><small>份</small></div>
                    </div>
                </div>
            </section>

            <section class="portal-bento-main">
                <div class="bento-card">
                    <div class="bento-head">
                        <h3>链上交易趋势</h3>
                        <span class="bento-meta">近 7 日上链统计</span>
                    </div>
                    <div class="bento-body">
                        <div ref="qushiTu" style="height:268px"></div>
                    </div>
                </div>

                <div class="bento-card">
                    <div class="bento-head">
                        <h3>最新出块记录</h3>
                        <button type="button" class="btn-link-inline" @click="$router.push('/qukuai')">全部区块</button>
                    </div>
                    <div class="bento-feed" v-if="zuijinWuKuai.length">
                        <div
                            v-for="kuai in zuijinWuKuai"
                            :key="kuai.index"
                            class="block-feed-row"
                            role="button"
                            tabindex="0"
                            @click="kanKuai(kuai)"
                            @keyup.enter="kanKuai(kuai)"
                        >
                            <span class="block-feed-idx mono">#{{ kuai.index }}</span>
                            <div class="block-feed-mid">
                                <div class="block-feed-role">{{ jueseWenben(kuai.chukuaijuese) }}</div>
                                <div class="block-feed-hash mono">{{ kuai.hash }}</div>
                            </div>
                            <span class="block-feed-time mono">{{ duanShijian(kuai.timestamp) }}</span>
                        </div>
                    </div>
                    <ftp-kong v-else wenben="暂无区块记录" />
                </div>
            </section>

            <section class="portal-bento-sub">
                <div class="bento-card">
                    <div class="bento-head">
                        <h3>在链商品动态</h3>
                        <button type="button" class="btn-link-inline" @click="$router.push('/shangpin')">全部商品</button>
                    </div>
                    <div class="bento-feed" v-if="zuijinShangpin.length">
                        <div
                            v-for="item in zuijinShangpin"
                            :key="item.suyuanMa"
                            class="goods-feed-row"
                            role="button"
                            tabindex="0"
                            @click="kanSuyuan(item.suyuanMa)"
                            @keyup.enter="kanSuyuan(item.suyuanMa)"
                        >
                            <div class="goods-feed-main">
                                <div class="goods-feed-name">{{ item.shangpinMingcheng }}</div>
                                <div class="goods-feed-meta">
                                    <span class="mono">{{ item.suyuanMa }}</span>
                                    <span>{{ item.yuanchandi }}</span>
                                </div>
                            </div>
                            <div class="goods-feed-prog">
                                <div class="goods-feed-bars">
                                    <span
                                        v-for="n in 6"
                                        :key="n"
                                        :class="{ filled: n <= item.jindu, done: item.jindu === 6 && n <= item.jindu }"
                                    ></span>
                                </div>
                                <span class="mono">{{ item.jindu }}/6</span>
                            </div>
                            <div class="goods-feed-status">
                                <ftp-zhuangtai :zhi="item.zhuangtai" />
                            </div>
                        </div>
                    </div>
                    <ftp-kong v-else wenben="暂无在链商品批次" />
                </div>

                <div class="bento-card">
                    <div class="bento-head">
                        <h3>各环节上链分布</h3>
                        <span class="bento-meta">全流程 6 环节</span>
                    </div>
                    <div class="bento-body">
                        <div ref="huanjieTu" style="height:268px"></div>
                    </div>
                </div>
            </section>

            <section class="bento-card portal-nodes-card">
                <div class="bento-head">
                    <h3>联盟共识成员</h3>
                    <button type="button" class="btn-link-inline" @click="$router.push('/jiedian')">节点与安全自检</button>
                </div>
                <div class="portal-node-grid">
                    <div
                        v-for="jiedian in tongji.jiedian"
                        :key="jiedian.juese"
                        class="portal-node-tile"
                        role="button"
                        tabindex="0"
                        @click="$router.push('/jiedian')"
                        @keyup.enter="$router.push('/jiedian')"
                    >
                        <div class="portal-node-top">
                            <b>{{ jiedian.mingcheng }}</b>
                            <span class="zhuangtai-wen" :class="!jiedian.zaixian ? 'muted' : (jiedian.valid ? 'ok' : 'err')">
                                {{ !jiedian.zaixian ? '离线' : (jiedian.valid ? '正常' : '异常') }}
                            </span>
                        </div>
                        <div class="portal-node-bottom">
                            <span>已签发 <b class="mono">{{ jueseBishu(jiedian.juese) }}</b> 笔</span>
                            <span class="mono" v-if="jiedian.gaodu !== undefined">#{{ jiedian.gaodu }}</span>
                        </div>
                    </div>
                </div>
            </section>
        </div>`,
        setup: function () {
            const jiazai = ref(false);
            const chaxunCi = ref('');
            const huanjieTu = ref(null);
            const qushiTu = ref(null);
            const shangpinLiebiao = ref([]);
            const tongji = ref({
                gaodu: 0,
                qukuaiShu: 0,
                jiaoyiShu: 0,
                suyuanShu: 0,
                cunzhengShu: 0,
                gongshiGaodu: 0,
                jiedian: [],
                qukuaiYizhi: true,
                zuijinKuai: [],
                huanjieFenbu: [],
                meiri: [],
                jueseFenbu: []
            });
            let huanjieChart = null;
            let qushiChart = null;

            const nengShangLian = computed(() => FTP.zhuangtai.yonghu && FTP.zhuangtai.yonghu.juese !== 'jianguan');
            const zuijinWuKuai = computed(() => (tongji.value.zuijinKuai || []).slice(0, 5));
            const zuijinShangpin = computed(() => (shangpinLiebiao.value || []).slice(0, 5));
            const yangliShangpin = computed(() => {
                const all = shangpinLiebiao.value || [];
                const zhengshi = all.filter((x) => !String(x.shangpinMingcheng || '').includes('自检'));
                return (zhengshi.length >= 2 ? zhengshi : all).slice(0, 2);
            });

            function jueseBishu(juese) {
                const hit = (tongji.value.jueseFenbu || []).find((x) => x.juese === juese);
                return hit ? hit.shu : 0;
            }
            function jueseWenben(juese) {
                return API.JUESE_WENBEN[juese] || (juese === 'genesis' ? '创世' : juese || '—');
            }
            function duanShijian(zhi) {
                return API.duanShijian(zhi);
            }
            function kanKuai(hang) {
                window.FTPRouter.push('/qukuai?index=' + hang.index);
            }
            function kanSuyuan(ma) {
                window.FTPRouter.push('/suyuan?ma=' + encodeURIComponent(ma));
            }
            function zhixingChaxun() {
                const zhi = (chaxunCi.value || '').trim();
                if (!zhi) {
                    const shou = yangliShangpin.value[0];
                    if (shou) kanSuyuan(shou.suyuanMa);
                    else window.FTPRouter.push('/suyuan');
                    return;
                }
                if (/^#?\d+$/.test(zhi)) {
                    window.FTPRouter.push('/qukuai?index=' + encodeURIComponent(zhi.replace(/^#/, '')));
                } else {
                    kanSuyuan(zhi.toUpperCase());
                }
                chaxunCi.value = '';
            }

            const CHART_FONT = '"Segoe UI Variable Text", "Segoe UI", "Noto Sans SC", "Microsoft YaHei UI", sans-serif';
            const CHART_TOOLTIP = {
                backgroundColor: 'rgba(255, 255, 255, 0.98)',
                borderColor: '#dfe4ea',
                borderWidth: 1,
                padding: [9, 12],
                extraCssText: 'border-radius: 0; box-shadow: 0 18px 40px -24px rgba(15, 23, 42, 0.38), 0 2px 8px rgba(15, 23, 42, 0.06);',
                textStyle: { color: '#111827', fontSize: 12.5, fontFamily: CHART_FONT }
            };

            function huizhi() {
                try {
                    if (!huanjieTu.value || !qushiTu.value || !window.echarts) return;
                    if (!qushiChart) qushiChart = echarts.init(qushiTu.value);
                    const meiri = tongji.value.meiri || [];
                    const riqi = meiri.map((x) => x.riqi);
                    const shu = meiri.map((x) => x.shu);
                    qushiChart.setOption({
                        animationDuration: 420,
                        animationEasing: 'cubicOut',
                        textStyle: { fontFamily: CHART_FONT },
                        grid: { left: 4, right: 14, top: 16, bottom: 4, containLabel: true },
                        tooltip: Object.assign({}, CHART_TOOLTIP, {
                            trigger: 'axis',
                            axisPointer: {
                                type: 'line',
                                lineStyle: { color: '#94a3b8', width: 1, type: 'dashed' }
                            },
                            formatter: (params) => {
                                const p = params && params[0];
                                if (!p) return '';
                                return `<div style="font-size:11.5px;color:#8a94a3;margin-bottom:3px">${p.axisValue}</div>` +
                                    `<div style="font-size:13px;font-weight:600;color:#111827">上链 ${p.value} 笔</div>`;
                            }
                        }),
                        xAxis: {
                            type: 'category',
                            boundaryGap: false,
                            data: riqi,
                            axisLine: { show: false },
                            axisTick: { show: false },
                            axisLabel: { color: '#8a94a3', fontSize: 12, margin: 14, fontFamily: CHART_FONT }
                        },
                        yAxis: {
                            type: 'value',
                            minInterval: 1,
                            splitNumber: 4,
                            axisLine: { show: false },
                            axisTick: { show: false },
                            splitLine: { lineStyle: { color: '#eef1f4', width: 1 } },
                            axisLabel: { color: '#9aa4b2', fontSize: 11.5, margin: 10, fontFamily: CHART_FONT }
                        },
                        series: [
                            {
                                type: 'line',
                                data: shu,
                                smooth: 0.35,
                                symbol: 'circle',
                                symbolSize: 7,
                                showSymbol: false,
                                lineStyle: { width: 2, color: '#0f6cbd', cap: 'butt' },
                                itemStyle: { color: '#0f6cbd', borderColor: '#ffffff', borderWidth: 2 },
                                emphasis: { scale: 1.3, itemStyle: { borderWidth: 2 } },
                                areaStyle: { color: 'rgba(15, 108, 189, 0.12)' },
                                markPoint: shu.length
                                    ? {
                                        silent: true,
                                        symbol: 'circle',
                                        symbolSize: 7,
                                        data: [{ coord: [riqi[riqi.length - 1], shu[shu.length - 1]] }],
                                        itemStyle: { color: '#0f6cbd', borderColor: '#ffffff', borderWidth: 2 },
                                        label: { show: false }
                                    }
                                    : undefined
                            }
                        ]
                    });

                    if (!huanjieChart) huanjieChart = echarts.init(huanjieTu.value);
                    const huanjie = tongji.value.huanjieFenbu || [];
                    const stageColors = ['#cfe2f2', '#a9c9e6', '#6ea8db', '#2f80c9', '#0f6cbd', '#0a4b85'];
                    huanjieChart.setOption({
                        animationDuration: 420,
                        animationEasing: 'cubicOut',
                        textStyle: { fontFamily: CHART_FONT },
                        grid: { left: 4, right: 10, top: 26, bottom: 4, containLabel: true },
                        tooltip: Object.assign({}, CHART_TOOLTIP, {
                            trigger: 'axis',
                            axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(15, 108, 189, 0.05)' } },
                            formatter: (params) => {
                                const p = params && params[0];
                                if (!p) return '';
                                return `<div style="font-size:11.5px;color:#8a94a3;margin-bottom:3px">${p.axisValue}</div>` +
                                    `<div style="font-size:13px;font-weight:600;color:#111827">${p.value} 笔上链</div>`;
                            }
                        }),
                        xAxis: {
                            type: 'category',
                            data: huanjie.map((x) => x.mingcheng.replace('备案', '').replace('查验', '')),
                            axisLine: { show: false },
                            axisTick: { show: false },
                            axisLabel: { color: '#8a94a3', fontSize: 12, margin: 12, interval: 0, fontFamily: CHART_FONT }
                        },
                        yAxis: {
                            type: 'value',
                            minInterval: 1,
                            splitNumber: 4,
                            axisLine: { show: false },
                            axisTick: { show: false },
                            splitLine: { lineStyle: { color: '#eef1f4', width: 1 } },
                            axisLabel: { color: '#9aa4b2', fontSize: 11.5, margin: 10, fontFamily: CHART_FONT }
                        },
                        series: [
                            {
                                type: 'bar',
                                data: huanjie.map((x, idx) => ({
                                    value: x.shu,
                                    itemStyle: {
                                        color: stageColors[idx % stageColors.length],
                                        borderRadius: 0
                                    }
                                })),
                                barWidth: 24,
                                label: { show: true, position: 'top', color: '#374151', fontSize: 11.5, fontWeight: 600, fontFamily: CHART_FONT }
                            }
                        ]
                    });
                } catch (err) {
                    /* 忽略 */
                }
            }

            async function shuaxin() {
                jiazai.value = true;
                try {
                    const [jieguo, shangpinJieguo] = await Promise.all([
                        API.tongji(),
                        API.shangpin('?xianzhi=8').catch(() => ({ liebiao: [] }))
                    ]);
                    tongji.value = jieguo;
                    shangpinLiebiao.value = (shangpinJieguo && shangpinJieguo.liebiao) || [];
                    FTP.zhuangtai.jiedianZaixian = (jieguo.jiedian || []).filter((x) => x.zaixian).length;
                    FTP.zhuangtai.jiedianZongshu = (jieguo.jiedian || []).length;
                    FTP.zhuangtai.gongshiGaodu = jieguo.gongshiGaodu;
                    FTP.zhuangtai.qukuaiYizhi = jieguo.qukuaiYizhi;
                    await nextTick();
                    huizhi();
                } catch (err) {
                    FTP.cuowu(err.message);
                } finally {
                    jiazai.value = false;
                }
            }

            function gaibianDaxiao() {
                if (huanjieChart) huanjieChart.resize();
                if (qushiChart) qushiChart.resize();
            }

            onMounted(() => {
                shuaxin();
                window.addEventListener('resize', gaibianDaxiao);
            });

            onBeforeUnmount(() => {
                window.removeEventListener('resize', gaibianDaxiao);
                if (huanjieChart) huanjieChart.dispose();
                if (qushiChart) qushiChart.dispose();
            });

            return {
                tongji,
                jiazai,
                chaxunCi,
                huanjieTu,
                qushiTu,
                nengShangLian,
                zuijinWuKuai,
                zuijinShangpin,
                yangliShangpin,
                jueseBishu,
                shuaxin,
                jueseWenben,
                duanShijian,
                kanKuai,
                kanSuyuan,
                zhixingChaxun
            };
        }
    };
})();
