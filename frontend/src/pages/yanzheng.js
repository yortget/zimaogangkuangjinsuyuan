/**
 * 公开验真页（白纸公证凭证，零圆角彩色框、零深蓝渐变）
 */
(function () {
    const { ref, computed, onMounted, watch } = Vue;
    const { useRoute, useRouter } = VueRouter;
    const API = window.API;
    const FTP = window.FTP;

    window.YeYanzheng = {
        template: `
        <div class="yanzheng-ye">
            <div class="yanzheng-nei">
                <header class="yanzheng-tou no-print">
                    <ftp-biaoshi :daxiao="24" />
                    <b>海南自贸港跨境商品溯源存证平台</b>
                    <div style="margin-left:auto" class="hang">
                        <el-button v-if="shuju" size="small" @click="dayin">打印凭证</el-button>
                        <el-button size="small" type="primary" @click="huishou">业务系统</el-button>
                    </div>
                </header>

                <div class="yanzheng-search no-print">
                    <el-input v-model="shuruMa" placeholder="输入溯源码" clearable @keyup.enter="chongcha">
                        <template #prefix><ftp-tubiao ming="sousuo" :daxiao="14" /></template>
                    </el-input>
                    <el-button type="primary" :loading="jiazai" @click="chongcha">验真</el-button>
                </div>

                <div v-if="jiazai" class="ka-box" style="padding:56px 20px;text-align:center;color:var(--ink-muted)">
                    正在核验链上数据与签名…
                </div>

                <div v-else-if="cuowu" class="ka-box" style="padding:36px 28px">
                    <el-alert type="error" :title="cuowu" :closable="false" show-icon />
                </div>

                <template v-else-if="shuju">
                    <div class="passport-card">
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
                                </div>
                            </div>
                            <div class="passport-right">
                                <ftp-seal :valid="shuju.yanzheng.quanbuQianmingYouxiao" :closed="shuju.yanzheng.yibihe" />
                                <ftp-qr :text="dangqianUrl" :size="78" />
                            </div>
                        </div>

                        <div class="passport-metrics passport-metrics-4">
                            <div class="passport-metric">
                                <span>流转进度</span>
                                <b class="mono">{{ shuju.jindu }} / {{ shuju.jinduZongshu }}</b>
                            </div>
                            <div class="passport-metric">
                                <span>最新区块</span>
                                <b class="mono">#{{ shuju.yanzheng.zuixinQuKuai }}</b>
                            </div>
                            <div class="passport-metric">
                                <span>冷链温控</span>
                                <b v-if="shuju.wenkong && shuju.wenkong.jilu && shuju.wenkong.jilu.length">
                                    <span class="mono">{{ shuju.wenkong.zuidi }}–{{ shuju.wenkong.zuigao }}</span> ℃
                                </b>
                                <b v-else>常温</b>
                            </div>
                            <div class="passport-metric">
                                <span>核验时间</span>
                                <b class="mono">{{ duanShijian(shuju.yanzheng.jianchaShijian) }}</b>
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

                    <div class="ka-box" style="margin-top:16px">
                        <div class="ka-tou">
                            <h3>全链路签名记录</h3>
                            <span class="fuzhu">{{ shuju.huanjie.length }} / 6 环节</span>
                        </div>
                        <div class="ka-ti">
                            <ftp-shijian-zhou :huanjie="shuju.huanjie" :zongshu="6" :ke-cha-zhengju="true" @merkle="kanZhengju" />
                        </div>
                    </div>
                </template>
            </div>

            <el-dialog v-model="zhengjuKejian" title="Merkle 证明树" width="620px">
                <ftp-merkle-tree v-if="zhengju" :zhengju="zhengju" :event-id="zhengjuId" />
            </el-dialog>
        </div>`,
        setup: function () {
            const route = useRoute();
            const router = useRouter();
            const shuju = ref(null);
            const jiazai = ref(true);
            const cuowu = ref('');
            const suyuanMa = ref('');
            const shuruMa = ref('');
            const zhengjuKejian = ref(false);
            const zhengju = ref(null);
            const zhengjuId = ref('');

            const quanbuHuanjie = computed(() => API.QUANBU_HUANJIE || []);
            const dangqianUrl = computed(() => location.origin + location.pathname + '#/yanzheng/' + encodeURIComponent(suyuanMa.value));

            function duanShijian(zhi) {
                return API.duanShijian(zhi);
            }
            function huishou() {
                router.push('/gaishu');
            }
            function dayin() {
                window.print();
            }

            async function jiazaiSuyuan(ma) {
                suyuanMa.value = ma;
                shuruMa.value = ma;
                if (!ma) {
                    cuowu.value = '缺少溯源码';
                    jiazai.value = false;
                    return;
                }
                jiazai.value = true;
                cuowu.value = '';
                try {
                    shuju.value = await API.suyuan(ma);
                } catch (err) {
                    shuju.value = null;
                    cuowu.value = err.message;
                } finally {
                    jiazai.value = false;
                }
            }

            function chongcha() {
                const ma = (shuruMa.value || '').trim();
                if (!ma) return;
                router.push('/yanzheng/' + encodeURIComponent(ma));
            }

            async function kanZhengju(jiaoyi) {
                try {
                    const fanhui = await API.zhengju(suyuanMa.value, jiaoyi.shijianBianhao);
                    zhengju.value = fanhui.zhengju;
                    zhengjuId.value = jiaoyi.shijianBianhao;
                    zhengjuKejian.value = true;
                } catch (err) {
                    FTP.cuowu(err.message);
                }
            }

            watch(
                () => route.params.suyuanMa,
                (ma) => {
                    if (ma) jiazaiSuyuan(decodeURIComponent(String(ma)));
                }
            );

            onMounted(() => {
                const ma = route.params.suyuanMa ? decodeURIComponent(String(route.params.suyuanMa)) : '';
                jiazaiSuyuan(ma);
            });

            return {
                shuju,
                jiazai,
                cuowu,
                suyuanMa,
                shuruMa,
                quanbuHuanjie,
                dangqianUrl,
                zhengjuKejian,
                zhengju,
                zhengjuId,
                duanShijian,
                huishou,
                dayin,
                chongcha,
                kanZhengju
            };
        }
    };
})();
