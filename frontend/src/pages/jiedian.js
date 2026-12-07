/**
 * 联盟节点（纯白 P2P 拓扑 + 极简节点卡 + 公钥白名单 + 链端安全自检台）
 */
(function () {
    const { ref, computed, onMounted } = Vue;
    const API = window.API;
    const FTP = window.FTP;

    window.YeJiedian = {
        template: `
        <div>
            <section class="ka" style="margin-bottom:22px">
                <div class="ka-tou" style="justify-content:space-between">
                    <div class="hang" style="gap:14px">
                        <h3>P2P 全互联网络拓扑</h3>
                        <span class="zhuangtai-wen" :class="quanbuJiankang ? 'ok' : 'err'">
                            {{ quanbuJiankang ? '全网账本一致' : '存在异常节点' }}
                        </span>
                    </div>
                    <div class="hang" style="gap:8px">
                        <el-button @click="xieyiKejian = true">协议参数</el-button>
                        <el-button @click="dakaiBaimingdan">公钥白名单</el-button>
                        <el-button v-if="nengGuanli" type="primary" :loading="tongbuZhong" @click="tongbu">全网同步</el-button>
                        <el-button @click="jiazai">刷新</el-button>
                    </div>
                </div>
                <div class="ka-ti" style="padding:14px 20px">
                    <ftp-topology
                        :jiedian="jiedianLiebiao"
                        :selected="xuanzhongJuese"
                        :consistent="quanbuJiankang"
                        @select="(j) => xuanzhongJuese = j"
                    />
                </div>
            </section>

            <div class="wangge" style="grid-template-columns:repeat(2, 1fr);gap:16px">
                <div
                    v-for="jiedian in jiedianLiebiao"
                    :key="jiedian.juese"
                    class="ka-box jiedian-ka-wai"
                    :class="{ selected: xuanzhongJuese === jiedian.juese, tampered: jiedian.zaixian && jiedian.valid === false }"
                    @click="xuanzhongJuese = jiedian.juese"
                >
                    <div class="jiedian-ding">
                        <div style="flex:1;min-width:0">
                            <div class="hang" style="gap:10px">
                                <b style="font-size:16px;font-weight:500;letter-spacing:-0.015em;color:var(--ink-primary)">{{ jiedian.mingcheng }}</b>
                                <span class="zhuangtai-wen" :class="!jiedian.zaixian ? 'muted' : (jiedian.valid === false ? 'err' : 'ok')">
                                    {{ !jiedian.zaixian ? '离线' : (jiedian.valid === false ? '校验异常' : '在线') }}
                                </span>
                            </div>
                            <div class="qiye" :title="jiedian.qiyeMingcheng">{{ jiedian.qiyeMingcheng }}</div>
                        </div>
                        <div style="text-align:right;font-size:11.5px;color:var(--ink-muted)" class="mono">
                            <div>{{ jiedian.apiDizhi.replace('http://', '') }}</div>
                            <div>P2P :{{ jiedian.p2pDuankou }}</div>
                        </div>
                    </div>

                    <div class="jiedian-tongji">
                        <div><b>{{ jiedian.gaodu !== undefined ? '#' + jiedian.gaodu : '—' }}</b><span>区块高度</span></div>
                        <div><b>{{ jiedian.peerCount !== undefined ? jiedian.peerCount : '—' }}</b><span>P2P 邻居</span></div>
                        <div><b>{{ jiedian.yanchi !== undefined ? jiedian.yanchi + 'ms' : '—' }}</b><span>响应延迟</span></div>
                    </div>

                    <div class="kv-list">
                        <div class="kv-row">
                            <span>链尾哈希</span>
                            <ftp-hash :zhi="jiedian.latestHash" :chang="10" />
                        </div>
                        <div class="kv-row" v-if="jiedian.valid === false && jiedian.validReason">
                            <span>异常定位</span>
                            <span style="color:var(--semantic-err);font-weight:600;text-align:right">{{ jiedian.validReason }}</span>
                        </div>
                        <div class="kv-row">
                            <span>写权限</span>
                            <span style="font-size:13px;color:var(--ink-primary)">{{ yunxuHuanjie(jiedian) }}</span>
                        </div>
                    </div>
                </div>
            </div>

            <section v-if="nengGuanli" class="ka" style="margin-top:24px">
                <div class="ka-tou">
                    <h3>链端安全自检台</h3>
                </div>
                <div class="ka-ti">
                    <div class="audit-console">
                        <div class="audit-box">
                            <div class="hang" style="justify-content:space-between">
                                <b style="font-size:13.5px">身份伪造直连拦截</b>
                                <el-button size="small" type="primary" :loading="weizaoZhong" @click="paoWeizao">执行检测</el-button>
                            </div>
                            <div v-if="weizaoJieguo" class="audit-result" :class="weizaoJieguo.blocked ? 'ok' : 'err'">
                                <div class="hang" style="justify-content:space-between;margin-bottom:4px">
                                    <span class="zhuangtai-wen" :class="weizaoJieguo.blocked ? 'ok' : 'err'">
                                        HTTP {{ weizaoJieguo.httpStatus }} · {{ weizaoJieguo.blocked ? '链端已拦截' : '未拦截' }}
                                    </span>
                                    <span class="mono wenben-er">{{ weizaoJieguo.nodeRole }}</span>
                                </div>
                                <div>{{ weizaoJieguo.reason }}</div>
                            </div>
                        </div>

                        <div class="audit-box">
                            <div class="hang" style="justify-content:space-between;flex-wrap:wrap;gap:8px">
                                <b style="font-size:13.5px">单节点防篡改与 P2P 自愈</b>
                                <div class="hang" style="gap:6px">
                                    <el-select v-model="cuangaiJuese" size="small" style="width:118px">
                                        <el-option v-for="j in jiedianLiebiao" :key="j.juese" :label="j.mingcheng" :value="j.juese" />
                                    </el-select>
                                    <el-button size="small" type="danger" plain :loading="cuangaiZhong" @click="paoCuangai">模拟篡改</el-button>
                                    <el-button size="small" type="primary" :loading="tongbuZhong" @click="tongbu">同步修复</el-button>
                                </div>
                            </div>
                            <div v-if="cuangaiJieguo" class="audit-result" :class="cuangaiJieguo.recovered ? 'ok' : 'err'">
                                <span v-if="cuangaiJieguo.recovered" class="zhuangtai-wen ok">
                                    P2P 共识自愈完成 · 全部节点账本校验恢复通过
                                </span>
                                <template v-else>
                                    <div style="font-weight:700">检出账本篡改 · 区块 #{{ cuangaiJieguo.blockIndex }}</div>
                                    <div>{{ cuangaiJieguo.validation && cuangaiJieguo.validation.reason }}</div>
                                </template>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <el-dialog v-model="xieyiKejian" title="联盟链协议参数" width="680px">
                <el-descriptions :column="2" border>
                    <el-descriptions-item label="哈希算法"><span class="mono">SHA-256</span></el-descriptions-item>
                    <el-descriptions-item label="签名算法"><span class="mono">Ed25519</span></el-descriptions-item>
                    <el-descriptions-item label="共识规则">PoW 难度 {{ xieyi.gongzuoliangNandu || 3 }} + 最长链</el-descriptions-item>
                    <el-descriptions-item label="单块上限"><span class="mono">{{ xieyi.zuidaJiaoyiShu || 50 }}</span> 笔</el-descriptions-item>
                    <el-descriptions-item label="组网协议"><span class="mono">TCP / NDJSON</span></el-descriptions-item>
                    <el-descriptions-item label="账本落盘">原子写入 + 备份</el-descriptions-item>
                    <el-descriptions-item label="准入机制">公钥白名单</el-descriptions-item>
                    <el-descriptions-item label="状态机">链端确定性合约</el-descriptions-item>
                </el-descriptions>
            </el-dialog>

            <el-dialog v-model="baimingdanKejian" title="联盟成员公钥白名单" width="760px">
                <el-table :data="chengyuanLiebiao" size="small" style="width:100%">
                    <el-table-column prop="mingcheng" label="角色" width="120" />
                    <el-table-column prop="qiyeMingcheng" label="备案机构" min-width="200" />
                    <el-table-column prop="qiyeId" label="编号" width="110">
                        <template #default="{ row }"><span class="mono">{{ row.qiyeId }}</span></template>
                    </el-table-column>
                    <el-table-column label="Ed25519 公钥" min-width="220">
                        <template #default="{ row }"><ftp-hash :zhi="row.gongyao" :chang="14" /></template>
                    </el-table-column>
                </el-table>
            </el-dialog>
        </div>`,
        setup: function () {
            const jiedianLiebiao = ref([]);
            const zaixianShu = ref(0);
            const zongshu = ref(4);
            const gongshiGaodu = ref(0);
            const qukuaiYizhi = ref(true);
            const lianmingcheng = ref('海南自贸港跨境商品溯源存证联盟链');
            const jianchaShijian = ref('');
            const xieyi = ref({});
            const tongbuZhong = ref(false);
            const xuanzhongJuese = ref('gongyingshang');
            const baimingdanKejian = ref(false);
            const xieyiKejian = ref(false);
            const weizaoZhong = ref(false);
            const weizaoJieguo = ref(null);
            const cuangaiJuese = ref('gongyingshang');
            const cuangaiZhong = ref(false);
            const cuangaiJieguo = ref(null);

            const nengGuanli = computed(
                () => FTP.zhuangtai.yonghu && ['jianguan', 'haiguan'].indexOf(FTP.zhuangtai.yonghu.juese) >= 0
            );
            const quanbuJiankang = computed(
                () => qukuaiYizhi.value && jiedianLiebiao.value.every((j) => j.zaixian && j.valid !== false)
            );
            const chengyuanLiebiao = computed(() => Object.values(FTP.zhuangtai.chengyuanBiao || {}));

            function shijian(zhi) {
                return API.shijian(zhi);
            }
            function yunxuHuanjie(jiedian) {
                const list =
                    (jiedian && jiedian.yunxuHuanjie) ||
                    (FTP.zhuangtai.chengyuanBiao && FTP.zhuangtai.chengyuanBiao[jiedian.juese] && FTP.zhuangtai.chengyuanBiao[jiedian.juese].yunxuHuanjie) ||
                    [];
                if (!list.length) return '只读 / 存证';
                const zidian = {};
                (API.QUANBU_HUANJIE || []).forEach((x) => (zidian[x.daiMa] = x.mingcheng));
                return list.map((x) => zidian[x] || x).join(' · ');
            }

            async function jiazai() {
                try {
                    const jieguo = await API.jiedian();
                    jiedianLiebiao.value = jieguo.jiedian || [];
                    zaixianShu.value = jieguo.zaixianShu;
                    zongshu.value = jieguo.zongshu;
                    gongshiGaodu.value = jieguo.gongshiGaodu;
                    qukuaiYizhi.value = jieguo.qukuaiYizhi;
                    lianmingcheng.value = jieguo.lianmingcheng || lianmingcheng.value;
                    jianchaShijian.value = jieguo.jianchaShijian;
                    xieyi.value = jieguo.xieyi || {};
                    FTP.shuaxinJiedian();
                } catch (err) {
                    FTP.cuowu(err.message);
                }
            }

            async function tongbu() {
                tongbuZhong.value = true;
                try {
                    const jieguo = await API.tongbu();
                    const chenggong = (jieguo.jieguo || []).filter((x) => x.chenggong).length;
                    await jiazai();
                    if (cuangaiJieguo.value && quanbuJiankang.value) {
                        cuangaiJieguo.value = { recovered: true };
                    }
                    FTP.tishi(`全网同步完成（${chenggong} 节点）`);
                } catch (err) {
                    FTP.cuowu(err.message);
                } finally {
                    tongbuZhong.value = false;
                }
            }

            async function dakaiBaimingdan() {
                await FTP.tongbuChengyuan();
                baimingdanKejian.value = true;
            }

            async function paoWeizao() {
                weizaoZhong.value = true;
                try {
                    weizaoJieguo.value = await API.yanlianWeizao();
                } catch (err) {
                    FTP.cuowu(err.message);
                } finally {
                    weizaoZhong.value = false;
                }
            }

            async function paoCuangai() {
                cuangaiZhong.value = true;
                try {
                    cuangaiJieguo.value = await API.yanlianCuangai(cuangaiJuese.value);
                    xuanzhongJuese.value = cuangaiJuese.value;
                    await jiazai();
                } catch (err) {
                    FTP.cuowu(err.message);
                } finally {
                    cuangaiZhong.value = false;
                }
            }

            onMounted(async () => {
                await jiazai();
                await FTP.tongbuChengyuan();
            });

            return {
                jiedianLiebiao,
                zaixianShu,
                zongshu,
                gongshiGaodu,
                qukuaiYizhi,
                quanbuJiankang,
                lianmingcheng,
                jianchaShijian,
                xieyi,
                tongbuZhong,
                xuanzhongJuese,
                baimingdanKejian,
                xieyiKejian,
                chengyuanLiebiao,
                nengGuanli,
                weizaoZhong,
                weizaoJieguo,
                cuangaiJuese,
                cuangaiZhong,
                cuangaiJieguo,
                jiazai,
                tongbu,
                dakaiBaimingdan,
                paoWeizao,
                paoCuangai,
                yunxuHuanjie,
                shijian
            };
        }
    };
})();
