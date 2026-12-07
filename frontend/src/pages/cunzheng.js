/**
 * 存证中心（极简白瓷细线布局 + 拖拽本地 SHA-256 + 全链统一验真）
 */
(function () {
    const { ref, reactive, onMounted } = Vue;
    const API = window.API;
    const FTP = window.FTP;

    window.YeCunzheng = {
        template: `
        <div>
            <section class="ka">
                <div class="ka-tou" style="justify-content:space-between;padding-top:10px;padding-bottom:0">
                    <div class="tab-strip">
                        <button type="button" class="tab-btn" :class="{ active: dangqianTab === 'cunzheng' }" @click="dangqianTab = 'cunzheng'">
                            <span>单据哈希存证</span>
                        </button>
                        <button type="button" class="tab-btn" :class="{ active: dangqianTab === 'yanzheng' }" @click="dangqianTab = 'yanzheng'">
                            <span>全链单据验真</span>
                        </button>
                    </div>
                    <el-button style="margin-bottom:8px" @click="jiazai">刷新</el-button>
                </div>

                <div v-show="dangqianTab === 'cunzheng'" class="ka-ti">
                    <div class="wangge" style="grid-template-columns:1fr 1.35fr;align-items:start">
                        <div
                            class="drop-zone"
                            :class="{ active: tuozhuaiA }"
                            style="padding:44px 20px"
                            @dragover.prevent="tuozhuaiA = true"
                            @dragleave.prevent="tuozhuaiA = false"
                            @drop.prevent="fangruCunzheng"
                            @click="xuanWenjian('A')"
                        >
                            <input ref="wenjianA" type="file" style="display:none" @change="xuanzeA" />
                            <div class="drop-zone-ico"><ftp-tubiao ming="upload" :daxiao="20" /></div>
                            <b>{{ wenjianMingA || '选择或拖拽文件计算 SHA-256' }}</b>
                        </div>

                        <div>
                            <el-form label-width="84px">
                                <el-form-item label="单据名称" required>
                                    <el-input v-model="biaodan.danzhengMingcheng" placeholder="单据名称" />
                                </el-form-item>
                                <el-form-item label="文件哈希" required>
                                    <el-input v-model="biaodan.danzhengHash" placeholder="SHA-256 哈希" class="mono" />
                                </el-form-item>
                                <div class="wangge" style="grid-template-columns:1fr 1fr;gap:14px">
                                    <el-form-item label="关联溯源">
                                        <el-input v-model="biaodan.suyuanMa" placeholder="溯源码" clearable />
                                    </el-form-item>
                                    <el-form-item label="备注">
                                        <el-input v-model="biaodan.beizhu" placeholder="备注" />
                                    </el-form-item>
                                </div>
                                <el-form-item style="margin-bottom:0">
                                    <el-button type="primary" :loading="tijiaoZhong" @click="tijiao">签名并上链存证</el-button>
                                </el-form-item>
                            </el-form>

                            <div v-if="jieguo" class="audit-result ok" style="margin-top:14px">
                                <div style="margin-bottom:6px">
                                    <span class="zhuangtai-wen ok">存证成功 · 区块 #{{ jieguo.kuai.index }}</span>
                                </div>
                                <div class="hang" style="flex-wrap:wrap;gap:14px">
                                    <span>区块 <ftp-hash :zhi="jieguo.kuai.hash" :chang="12" /></span>
                                    <span>事件 <ftp-hash :zhi="jieguo.shijianBianhao" :chang="12" /></span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div v-show="dangqianTab === 'yanzheng'" class="ka-ti">
                    <div class="wangge" style="grid-template-columns:1fr 1.35fr;align-items:start">
                        <div
                            class="drop-zone"
                            :class="{ active: tuozhuaiB }"
                            style="padding:44px 20px"
                            @dragover.prevent="tuozhuaiB = true"
                            @dragleave.prevent="tuozhuaiB = false"
                            @drop.prevent="fangruYanzheng"
                            @click="xuanWenjian('B')"
                        >
                            <input ref="wenjianB" type="file" style="display:none" @change="xuanzeB" />
                            <div class="drop-zone-ico"><ftp-tubiao ming="anquan" :daxiao="20" /></div>
                            <b>{{ wenjianMingB || '选择或拖拽待验原文件' }}</b>
                        </div>

                        <div>
                            <div class="hang" style="gap:10px;margin-bottom:14px">
                                <el-input v-model="yanzhengHash" placeholder="输入 SHA-256 哈希" clearable @keyup.enter="yanzheng" />
                                <el-button type="primary" :loading="yanzhengZhong" @click="yanzheng">验真</el-button>
                            </div>

                            <div v-if="yanzhengJieguo">
                                <div class="audit-result" :class="yanzhengJieguo.cunzai ? 'ok' : 'err'">
                                    <span class="zhuangtai-wen" :class="yanzhengJieguo.cunzai ? 'ok' : 'err'">
                                        {{ yanzhengJieguo.jielun }}
                                    </span>
                                </div>

                                <div v-if="yanzhengJieguo.lianShang && yanzhengJieguo.lianShang.length" style="margin-top:12px">
                                    <div
                                        v-for="xiang in yanzhengJieguo.lianShang"
                                        :key="xiang.shijianBianhao"
                                        style="padding:12px 0;border-bottom:1px solid var(--edge-soft)"
                                    >
                                        <div class="hang" style="justify-content:space-between;flex-wrap:wrap;margin-bottom:5px">
                                            <b style="font-size:14.5px;font-weight:500;color:var(--ink-primary)">{{ xiang.danzhengMingcheng }}</b>
                                            <span class="zhuangtai-wen" :class="xiang.qianmingYouxiao ? 'ok' : 'err'">
                                                {{ xiang.qianmingYouxiao ? '签名有效' : '签名异常' }}
                                            </span>
                                        </div>
                                        <div class="wenben-er" style="margin-bottom:6px">
                                            {{ xiang.laiyuan === 'huanjie' ? ('环节随附 · ' + xiang.huanjieMingcheng) : '独立单据存证' }} · {{ jueseWenben(xiang.caozuoJuese) }} · <span class="mono">#{{ xiang.kuaiIndex }}</span> · <span class="mono">{{ duanShijian(xiang.shijianchuo) }}</span>
                                        </div>
                                        <div class="hang" style="gap:14px;flex-wrap:wrap">
                                            <ftp-hash :zhi="xiang.kuaiHash" :chang="10" />
                                            <button type="button" class="btn-link-inline" style="margin-left:0" @click="kanZhengju(xiang)">Merkle 证明</button>
                                            <button
                                                v-if="xiang.suyuanMa"
                                                type="button"
                                                class="btn-link-inline muted"
                                                style="margin-left:0"
                                                @click="$router.push('/suyuan?ma=' + xiang.suyuanMa)"
                                            >{{ xiang.suyuanMa }}</button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section class="ka" style="margin-top:20px">
                <div class="ka-tou">
                    <h3>已存证单据</h3>
                    <span class="fuzhu">{{ liebiao.length }} 份</span>
                    <el-input v-model="guanjianzi" placeholder="筛选" clearable style="width:210px;margin-left:12px" @keyup.enter="jiazai">
                        <template #prefix><ftp-tubiao ming="sousuo" :daxiao="14" /></template>
                    </el-input>
                    <el-button @click="jiazai">筛选</el-button>
                </div>
                <el-table :data="liebiao" style="width:100%">
                    <el-table-column prop="danzhengMingcheng" label="单据名称" min-width="175" show-overflow-tooltip>
                        <template #default="{ row }">
                            <b style="font-weight:500;color:var(--ink-primary)">{{ row.danzhengMingcheng }}</b>
                        </template>
                    </el-table-column>
                    <el-table-column label="SHA-256 指纹" min-width="172">
                        <template #default="{ row }"><ftp-hash :zhi="row.danzhengHash" :chang="9" /></template>
                    </el-table-column>
                    <el-table-column label="存证方" width="108">
                        <template #default="{ row }"><span class="juese-wen">{{ jueseWenben(row.caozuoJuese) }}</span></template>
                    </el-table-column>
                    <el-table-column label="关联溯源" width="156">
                        <template #default="{ row }">
                            <button
                                v-if="row.suyuanMa"
                                type="button"
                                class="btn-link-inline mono"
                                style="margin-left:0;white-space:nowrap"
                                @click="$router.push('/suyuan?ma=' + row.suyuanMa)"
                            >{{ row.suyuanMa }}</button>
                            <span v-else class="wenben-er">—</span>
                        </template>
                    </el-table-column>
                    <el-table-column label="区块" width="66">
                        <template #default="{ row }"><span class="mono" style="font-weight:700">#{{ row.kuaiIndex }}</span></template>
                    </el-table-column>
                    <el-table-column label="存证时间" width="132">
                        <template #default="{ row }"><span class="mono">{{ duanShijian(row.shijianchuo) }}</span></template>
                    </el-table-column>
                    <el-table-column label="操作" width="68">
                        <template #default="{ row }">
                            <button type="button" class="btn-link-inline" style="margin-left:0" @click="kuaisuYanzheng(row)">验真</button>
                        </template>
                    </el-table-column>
                </el-table>
                <ftp-kong v-if="liebiao.length === 0" wenben="暂无存证记录" tubiao="cunzheng" />
            </section>

            <el-dialog v-model="zhengjuKejian" title="Merkle 证明树" width="640px">
                <ftp-merkle-tree v-if="zhengju" :zhengju="zhengju" :event-id="zhengjuId" />
            </el-dialog>
        </div>`,
        setup: function () {
            const dangqianTab = ref('cunzheng');
            const biaodan = reactive({ danzhengMingcheng: '', danzhengHash: '', suyuanMa: '', beizhu: '' });
            const tijiaoZhong = ref(false);
            const jieguo = ref(null);
            const liebiao = ref([]);
            const guanjianzi = ref('');
            const yanzhengHash = ref('');
            const yanzhengZhong = ref(false);
            const yanzhengJieguo = ref(null);
            const tuozhuaiA = ref(false);
            const tuozhuaiB = ref(false);
            const wenjianA = ref(null);
            const wenjianB = ref(null);
            const wenjianMingA = ref('');
            const wenjianMingB = ref('');
            const zhengjuKejian = ref(false);
            const zhengju = ref(null);
            const zhengjuId = ref('');

            function jueseWenben(juese) {
                return API.JUESE_WENBEN[juese] || juese;
            }
            function duanShijian(zhi) {
                return API.duanShijian(zhi);
            }
            function xuanWenjian(which) {
                const el = which === 'A' ? wenjianA.value : wenjianB.value;
                if (el) el.click();
            }

            async function chuliWenjianA(file) {
                if (!file) return;
                wenjianMingA.value = file.name;
                biaodan.danzhengMingcheng = file.name;
                biaodan.danzhengHash = await API.wenjianHash(file);
                FTP.tishi('已计算文件 SHA-256');
            }

            async function chuliWenjianB(file) {
                if (!file) return;
                wenjianMingB.value = file.name;
                yanzhengHash.value = await API.wenjianHash(file);
                await yanzheng();
            }

            function xuanzeA(e) {
                chuliWenjianA(e.target.files && e.target.files[0]);
                e.target.value = '';
            }
            function xuanzeB(e) {
                chuliWenjianB(e.target.files && e.target.files[0]);
                e.target.value = '';
            }
            function fangruCunzheng(e) {
                tuozhuaiA.value = false;
                chuliWenjianA(e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]);
            }
            function fangruYanzheng(e) {
                tuozhuaiB.value = false;
                chuliWenjianB(e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]);
            }

            async function jiazai() {
                try {
                    const canshu = guanjianzi.value ? '?guanjianzi=' + encodeURIComponent(guanjianzi.value) : '';
                    const jieguoSp = await API.cunzheng(canshu);
                    liebiao.value = jieguoSp.liebiao || [];
                } catch (err) {
                    FTP.cuowu(err.message);
                }
            }

            async function tijiao() {
                if (!biaodan.danzhengMingcheng || !biaodan.danzhengHash) {
                    FTP.cuowu('请填写单据名称并计算文件哈希');
                    return;
                }
                if (!/^[a-f0-9]{64}$/i.test(biaodan.danzhengHash)) {
                    FTP.cuowu('文件哈希必须是 64 位十六进制 SHA-256');
                    return;
                }
                tijiaoZhong.value = true;
                try {
                    jieguo.value = await API.tijiaoCunzheng(biaodan);
                    FTP.tishi('存证成功，写入区块 #' + jieguo.value.kuai.index);
                    await jiazai();
                } catch (err) {
                    FTP.cuowu(err.message);
                } finally {
                    tijiaoZhong.value = false;
                }
            }

            async function yanzheng() {
                if (!/^[a-f0-9]{64}$/i.test((yanzhengHash.value || '').trim())) {
                    FTP.cuowu('请输入 64 位 SHA-256 哈希');
                    return;
                }
                yanzhengZhong.value = true;
                try {
                    yanzhengJieguo.value = await API.yanzhengCunzheng(yanzhengHash.value.trim().toLowerCase());
                } catch (err) {
                    FTP.cuowu(err.message);
                } finally {
                    yanzhengZhong.value = false;
                }
            }

            function kuaisuYanzheng(row) {
                dangqianTab.value = 'yanzheng';
                yanzhengHash.value = row.danzhengHash;
                wenjianMingB.value = row.danzhengMingcheng;
                yanzheng();
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }

            async function kanZhengju(xiang) {
                try {
                    const fanhui = await API.zhengju(xiang.suyuanMa || '-', xiang.shijianBianhao);
                    zhengju.value = fanhui.zhengju;
                    zhengjuId.value = xiang.shijianBianhao;
                    zhengjuKejian.value = true;
                } catch (err) {
                    FTP.cuowu(err.message);
                }
            }

            onMounted(jiazai);

            return {
                dangqianTab,
                biaodan,
                tijiaoZhong,
                jieguo,
                liebiao,
                guanjianzi,
                yanzhengHash,
                yanzhengZhong,
                yanzhengJieguo,
                tuozhuaiA,
                tuozhuaiB,
                wenjianA,
                wenjianB,
                wenjianMingA,
                wenjianMingB,
                zhengjuKejian,
                zhengju,
                zhengjuId,
                xuanWenjian,
                xuanzeA,
                xuanzeB,
                fangruCunzheng,
                fangruYanzheng,
                jiazai,
                tijiao,
                yanzheng,
                kuaisuYanzheng,
                kanZhengju,
                jueseWenben,
                duanShijian
            };
        }
    };
})();
