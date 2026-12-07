/**
 * 区块浏览器（无圆角彩色框 + 链条流 + 精密详情抽屉）
 */
(function () {
    const { ref, onMounted, watch } = Vue;
    const { useRoute } = VueRouter;
    const API = window.API;
    const FTP = window.FTP;

    window.YeQukuai = {
        template: `
        <div>
            <section class="ka">
                <div class="ka-tou" style="justify-content:space-between">
                    <h3>区块列表</h3>
                    <div class="hang" style="gap:8px">
                        <el-input v-model="tiaozhuan" placeholder="高度" style="width:100px" @keyup.enter="tiaozhuanDao" />
                        <el-button @click="tiaozhuanDao">定位</el-button>
                        <el-button @click="jiazaiLiebiao" :loading="jiazai">刷新</el-button>
                    </div>
                </div>
                <el-table :data="liebiao" v-loading="jiazai" style="width:100%" @row-click="kanXiangqing">
                    <el-table-column label="高度" width="72">
                        <template #default="{ row }">
                            <b class="mono" style="color:var(--brand)">#{{ row.index }}</b>
                        </template>
                    </el-table-column>
                    <el-table-column label="区块哈希" min-width="170">
                        <template #default="{ row }"><ftp-hash :zhi="row.hash" :chang="9" /></template>
                    </el-table-column>
                    <el-table-column label="Merkle 根" min-width="160">
                        <template #default="{ row }">
                            <ftp-hash v-if="row.index !== 0" :zhi="row.merkleGen" :chang="8" />
                            <span v-else class="wenben-er">创世块</span>
                        </template>
                    </el-table-column>
                    <el-table-column label="交易" width="64">
                        <template #default="{ row }"><span class="mono">{{ row.jiaoyiShu }}</span> 笔</template>
                    </el-table-column>
                    <el-table-column label="出块节点" width="124">
                        <template #default="{ row }"><span class="juese-wen">{{ jueseWenben(row.chukuaijuese) }}</span></template>
                    </el-table-column>
                    <el-table-column label="出块时间" width="142">
                        <template #default="{ row }"><span class="mono">{{ duanShijian(row.timestamp) }}</span></template>
                    </el-table-column>
                </el-table>
                <div style="padding:16px 24px;display:flex;justify-content:flex-end">
                    <el-pagination background layout="prev, pager, next, total" :total="zongshu" :page-size="meiye"
                        :current-page="ye" @current-change="huanYe" />
                </div>
            </section>

            <el-drawer v-model="xiangqingKejian" :title="'区块 #' + (qukuai ? qukuai.index : '')" size="680px">
                <div v-if="qukuai">
                    <el-descriptions :column="2" border size="small">
                        <el-descriptions-item label="区块哈希" :span="2"><ftp-hash :zhi="qukuai.hash" :chang="22" /></el-descriptions-item>
                        <el-descriptions-item label="前序哈希" :span="2"><ftp-hash :zhi="qukuai.previousHash" :chang="22" /></el-descriptions-item>
                        <el-descriptions-item label="Merkle 根" :span="2"><ftp-hash :zhi="qukuai.merkleGen" :chang="22" /></el-descriptions-item>
                        <el-descriptions-item label="高度"><span class="mono">#{{ qukuai.index }}</span></el-descriptions-item>
                        <el-descriptions-item label="交易数"><span class="mono">{{ qukuai.jiaoyiShu }}</span> 笔</el-descriptions-item>
                        <el-descriptions-item label="PoW 难度"><span class="mono">{{ qukuai.nandu }}</span></el-descriptions-item>
                        <el-descriptions-item label="Nonce"><span class="mono">{{ qukuai.nonce }}</span></el-descriptions-item>
                        <el-descriptions-item label="出块节点">{{ jueseWenben(qukuai.chukuaijuese) }}</el-descriptions-item>
                        <el-descriptions-item label="出块时间"><span class="mono">{{ shijian(qukuai.timestamp) }}</span></el-descriptions-item>
                    </el-descriptions>

                    <div class="hang" style="margin:22px 0 10px;justify-content:space-between">
                        <b style="font-size:14px">区块体交易</b>
                        <span class="wenben-er"><span class="mono">{{ (qukuai.jiaoyi || []).length }}</span> 笔</span>
                    </div>

                    <div
                        v-for="jiaoyi in qukuai.jiaoyi"
                        :key="jiaoyi.shijianBianhao"
                        style="border-top:1px solid var(--edge-soft);padding:14px 0"
                    >
                        <div class="hang" style="justify-content:space-between;flex-wrap:wrap">
                            <div class="hang" style="gap:10px">
                                <b style="font-size:13.5px;color:var(--ink-primary)">
                                    {{ jiaoyi.huanjieMingcheng || (jiaoyi.leixing === 'wenjian_cunzheng' ? '单据存证' : '交易') }}
                                </b>
                                <span class="juese-wen ruo">{{ jueseWenben(jiaoyi.caozuoJuese) }}</span>
                                <span v-if="jiaoyi.suyuanMa" class="mono" style="font-size:12px;color:var(--ink-primary)">{{ jiaoyi.suyuanMa }}</span>
                            </div>
                            <span class="zhuangtai-wen" :class="jiaoyi.qianmingYouxiao ? 'ok' : 'err'">
                                {{ jiaoyi.qianmingYouxiao ? '签名有效' : '签名异常' }}
                            </span>
                        </div>
                        <div class="kv-list" style="margin-top:10px">
                            <div class="kv-row"><span>事件号</span><ftp-hash :zhi="jiaoyi.shijianBianhao" :chang="16" /></div>
                            <div class="kv-row" v-if="jiaoyi.qiyeMingcheng"><span>主体</span><b>{{ jiaoyi.qiyeMingcheng }}</b></div>
                            <div class="kv-row" v-if="jiaoyi.didian"><span>地点</span><b>{{ jiaoyi.didian }}</b></div>
                            <div class="kv-row" v-if="jiaoyi.danzhengMingcheng">
                                <span>单据</span>
                                <span class="hang" style="gap:8px">
                                    <b>{{ jiaoyi.danzhengMingcheng }}</b>
                                    <ftp-hash v-if="jiaoyi.danzhengHash" :zhi="jiaoyi.danzhengHash" :chang="10" />
                                </span>
                            </div>
                            <div class="kv-row"><span>业务时间</span><span class="mono">{{ shijian(jiaoyi.shijianchuo) }}</span></div>
                        </div>
                        <div class="hang" style="margin-top:10px;gap:16px">
                            <button type="button" class="btn-link-inline" style="margin-left:0" @click="chakanMerkle(jiaoyi)">Merkle 证明树</button>
                            <button type="button" class="btn-link-inline muted" style="margin-left:0" @click="fuzhiJiaoyi(jiaoyi)">复制交易 JSON</button>
                        </div>
                    </div>
                    <ftp-kong v-if="!qukuai.jiaoyi || qukuai.jiaoyi.length === 0" wenben="创世区块不含业务交易" />
                </div>
            </el-drawer>

            <el-dialog v-model="merkleKejian" title="Merkle 证明树" width="640px">
                <ftp-merkle-tree v-if="merkle" :zhengju="merkle" :event-id="merkleId" />
            </el-dialog>
        </div>`,
        setup: function () {
            const route = useRoute();
            const liebiao = ref([]);
            const zongshu = ref(0);
            const ye = ref(1);
            const meiye = ref(10);
            const jiazai = ref(false);
            const xiangqingKejian = ref(false);
            const qukuai = ref(null);
            const tiaozhuan = ref('');
            const merkleKejian = ref(false);
            const merkle = ref(null);
            const merkleId = ref('');

            function jueseWenben(juese) {
                return API.JUESE_WENBEN[juese] || (juese === 'genesis' ? '创世' : juese || '—');
            }
            function shijian(zhi) {
                return API.shijian(zhi);
            }
            function duanShijian(zhi) {
                return API.duanShijian(zhi);
            }

            async function jiazaiLiebiao() {
                jiazai.value = true;
                try {
                    const jieguo = await API.qukuai('?ye=' + ye.value + '&meiye=' + meiye.value);
                    liebiao.value = jieguo.liebiao || [];
                    zongshu.value = jieguo.zongshu || 0;
                } catch (err) {
                    FTP.cuowu(err.message);
                } finally {
                    jiazai.value = false;
                }
            }

            function huanYe(xinYe) {
                ye.value = xinYe;
                jiazaiLiebiao();
            }

            async function kanXiangqing(hang) {
                try {
                    const jieguo = await API.qukuaiXiangqing(hang.index);
                    qukuai.value = jieguo.qukuai;
                    xiangqingKejian.value = true;
                } catch (err) {
                    FTP.cuowu(err.message);
                }
            }

            function tiaozhuanDao() {
                const hao = Number(tiaozhuan.value);
                if (!Number.isFinite(hao) || hao < 0) {
                    FTP.cuowu('请输入有效区块高度');
                    return;
                }
                kanXiangqing({ index: hao });
            }

            function chakanMerkle(jiaoyi) {
                merkleId.value = jiaoyi.shijianBianhao || '';
                merkle.value = {
                    yeziHash: '',
                    merkleGen: qukuai.value.merkleGen,
                    zhengju: jiaoyi.merkleZhengju || [],
                    keyaozheng: !!jiaoyi.merkleKeyaozheng
                };
                API.zhengju(jiaoyi.suyuanMa || '-', jiaoyi.shijianBianhao)
                    .then((jieguo) => {
                        if (jieguo && jieguo.zhengju) merkle.value = jieguo.zhengju;
                    })
                    .catch(() => {});
                merkleKejian.value = true;
            }

            function fuzhiJiaoyi(jiaoyi) {
                FTP.fuZhi(JSON.stringify(jiaoyi, null, 2));
            }

            watch(
                () => route.query.index,
                (hao) => {
                    if (hao !== undefined && hao !== null && hao !== '') {
                        kanXiangqing({ index: Number(hao) });
                    }
                }
            );

            onMounted(async () => {
                await jiazaiLiebiao();
                if (route.query.index !== undefined && route.query.index !== null && route.query.index !== '') {
                    kanXiangqing({ index: Number(route.query.index) });
                }
            });

            return {
                liebiao,
                zongshu,
                ye,
                meiye,
                jiazai,
                xiangqingKejian,
                qukuai,
                tiaozhuan,
                merkleKejian,
                merkle,
                merkleId,
                jiazaiLiebiao,
                huanYe,
                kanXiangqing,
                tiaozhuanDao,
                chakanMerkle,
                fuzhiJiaoyi,
                jueseWenben,
                shijian,
                duanShijian
            };
        }
    };
})();
