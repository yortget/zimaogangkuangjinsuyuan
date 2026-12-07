/**
 * 商品管理台账（底线筛选栏 + 纯净排印列表 + 二维码弹窗）
 */
(function () {
    const { ref, reactive, onMounted, computed } = Vue;
    const API = window.API;
    const FTP = window.FTP;

    const YUSHE_MOBAN = [
        {
            biaoqian: '澳洲乳粉',
            shangpinMingcheng: '澳洲进口有机成人奶粉',
            guige: '900g/罐',
            yuanchandi: '澳大利亚·墨尔本',
            shuliang: 800,
            danwei: '罐',
            didian: '澳大利亚·墨尔本工厂',
            danzhengMingcheng: '澳洲原产地证明.pdf'
        },
        {
            biaoqian: '法国红酒',
            shangpinMingcheng: '波尔多左岸珍藏干红葡萄酒',
            guige: '750ml/瓶',
            yuanchandi: '法国·波尔多',
            shuliang: 360,
            danwei: '瓶',
            didian: '法国·波尔多酒庄',
            danzhengMingcheng: '酒庄原产地证.pdf'
        },
        {
            biaoqian: '挪威鱼油',
            shangpinMingcheng: '挪威深海浓缩鱼油胶囊',
            guige: '120粒/瓶',
            yuanchandi: '挪威·卑尔根',
            shuliang: 1500,
            danwei: '瓶',
            didian: '挪威·卑尔根海洋生物园',
            danzhengMingcheng: '挪威水产检疫证.pdf'
        }
    ];

    window.YeShangpin = {
        template: `
        <div>
            <div class="ka">
                <div class="ka-tou" style="justify-content:space-between;padding-top:10px;padding-bottom:0">
                    <div class="tab-strip">
                        <button
                            v-for="tab in zhuangtaiTabs"
                            :key="tab.value"
                            type="button"
                            class="tab-btn"
                            :class="{ active: zhuangtai === tab.value }"
                            @click="zhuangtai = tab.value"
                        >
                            <span>{{ tab.label }}</span>
                            <em>{{ tab.count }}</em>
                        </button>
                    </div>
                    <div class="hang" style="gap:8px;margin-bottom:8px">
                        <el-input
                            v-model="guanjianzi"
                            placeholder="搜索"
                            clearable
                            style="width:184px"
                            @keyup.enter="jiazaiLiebiao"
                        >
                            <template #prefix><ftp-tubiao ming="sousuo" :daxiao="14" /></template>
                        </el-input>
                        <el-button @click="jiazaiLiebiao" :loading="jiazai">刷新</el-button>
                        <el-button v-if="shiGongyingshang" type="primary" @click="dakaiXinjian">登记新商品</el-button>
                    </div>
                </div>

                <el-table :data="xianshiLiebiao" v-loading="jiazai" style="width:100%" @row-click="kanSuyuan">
                    <el-table-column label="溯源码" width="148">
                        <template #default="{ row }">
                            <span class="mono" style="font-weight:700;color:var(--brand)">{{ row.suyuanMa }}</span>
                        </template>
                    </el-table-column>
                    <el-table-column label="商品信息" min-width="240">
                        <template #default="{ row }">
                            <div style="font-weight:500;color:var(--ink-primary)">{{ row.shangpinMingcheng }}</div>
                            <div class="wenben-er">{{ row.guige }} · {{ row.yuanchandi }}</div>
                        </template>
                    </el-table-column>
                    <el-table-column label="数量" width="104">
                        <template #default="{ row }">
                            <span class="mono">{{ row.shuliang }}</span> {{ row.danwei }}
                        </template>
                    </el-table-column>
                    <el-table-column label="流转进度" width="150">
                        <template #default="{ row }">
                            <div style="display:flex;gap:3px;margin-bottom:5px">
                                <span
                                    v-for="n in 6"
                                    :key="n"
                                    style="height:4px;flex:1"
                                    :style="{ background: n <= row.jindu ? (row.jindu === 6 ? '#0f548c' : '#0f6cbd') : '#e0e0e0' }"
                                ></span>
                            </div>
                            <div class="wenben-er mono">{{ row.jindu }} / 6</div>
                        </template>
                    </el-table-column>
                    <el-table-column label="状态" width="110">
                        <template #default="{ row }"><ftp-zhuangtai :zhi="row.zhuangtai" /></template>
                    </el-table-column>
                    <el-table-column label="操作" width="160">
                        <template #default="{ row }">
                            <div style="display:flex;align-items:center;gap:14px;white-space:nowrap">
                                <button type="button" class="btn-link-inline" style="margin-left:0" @click.stop="kanSuyuan(row)">溯源</button>
                                <button type="button" class="btn-link-inline muted" style="margin-left:0" @click.stop="kanQr(row)">二维码</button>
                                <button
                                    v-if="row.xiayigeHuanjie && keyiShangLian(row.xiayigeHuanjie)"
                                    type="button"
                                    class="btn-link-inline"
                                    style="margin-left:0;color:var(--brand-dark)"
                                    @click.stop="quShangLian(row)"
                                >上链</button>
                            </div>
                        </template>
                    </el-table-column>
                </el-table>
                <ftp-kong v-if="!jiazai && xianshiLiebiao.length === 0" wenben="暂无匹配商品" tubiao="shangpin" />
            </div>

            <el-dialog v-model="qrKejian" :title="qrShangpin ? qrShangpin.suyuanMa : '溯源二维码'" width="360px" align-center>
                <div v-if="qrShangpin" style="display:flex;flex-direction:column;align-items:center;gap:12px;padding:8px 0">
                    <div style="font-weight:500;font-size:15px;color:var(--ink-primary)">{{ qrShangpin.shangpinMingcheng }}</div>
                    <ftp-qr :text="qrUrl" :size="184" :label="qrShangpin.suyuanMa" :downloadable="true" />
                    <div class="hang" style="margin-top:4px">
                        <el-button size="small" @click="fuzhiQrUrl">复制验真链接</el-button>
                        <el-button size="small" type="primary" @click="dakaiQrUrl">打开验真页</el-button>
                    </div>
                </div>
            </el-dialog>

            <el-dialog v-model="xinjianKejian" title="登记跨境商品" width="640px" destroy-on-close>
                <div class="hang" style="margin-bottom:16px;border-bottom:1px solid var(--edge-soft);padding-bottom:10px">
                    <span class="wenben-er">预设模板</span>
                    <button
                        v-for="m in YUSHE_MOBAN"
                        :key="m.biaoqian"
                        type="button"
                        class="btn-link-inline muted"
                        style="margin-left:6px"
                        @click="taoyongMoban(m)"
                    >{{ m.biaoqian }}</button>
                </div>

                <el-form :model="biaodan" label-width="92px" label-position="right">
                    <el-row :gutter="12">
                        <el-col :span="12">
                            <el-form-item label="商品名称" required>
                                <el-input v-model="biaodan.shangpinMingcheng" placeholder="商品全称" />
                            </el-form-item>
                        </el-col>
                        <el-col :span="12">
                            <el-form-item label="规格" required>
                                <el-input v-model="biaodan.guige" placeholder="如 900g/罐" />
                            </el-form-item>
                        </el-col>
                        <el-col :span="12">
                            <el-form-item label="生产批次" required>
                                <el-input v-model="biaodan.pici" placeholder="如 PC-20260301" />
                            </el-form-item>
                        </el-col>
                        <el-col :span="12">
                            <el-form-item label="原产地" required>
                                <el-input v-model="biaodan.yuanchandi" placeholder="国家·城市" />
                            </el-form-item>
                        </el-col>
                        <el-col :span="12">
                            <el-form-item label="数量" required>
                                <el-input-number v-model="biaodan.shuliang" :min="1" :max="999999" style="width:100%" />
                            </el-form-item>
                        </el-col>
                        <el-col :span="12">
                            <el-form-item label="单位" required>
                                <el-input v-model="biaodan.danwei" placeholder="罐 / 瓶 / 盒" />
                            </el-form-item>
                        </el-col>
                        <el-col :span="24">
                            <el-form-item label="采购地点" required>
                                <el-input v-model="biaodan.didian" placeholder="海外工厂或集散仓" />
                            </el-form-item>
                        </el-col>
                        <el-col :span="24">
                            <el-form-item label="原产地证">
                                <div style="display:flex;gap:8px;width:100%">
                                    <el-input v-model="biaodan.danzhengMingcheng" placeholder="原产地证明.pdf" />
                                    <el-upload :auto-upload="false" :show-file-list="false" :on-change="jisuanWenjian">
                                        <el-button>计算 SHA-256</el-button>
                                    </el-upload>
                                </div>
                                <div v-if="biaodan.danzhengHash" style="margin-top:6px">
                                    <ftp-hash :zhi="biaodan.danzhengHash" :chang="16" />
                                </div>
                            </el-form-item>
                        </el-col>
                        <el-col :span="24">
                            <el-form-item label="备注">
                                <el-input v-model="biaodan.beizhu" type="textarea" :rows="2" placeholder="可选" />
                            </el-form-item>
                        </el-col>
                    </el-row>
                </el-form>
                <template #footer>
                    <el-button @click="xinjianKejian = false">取消</el-button>
                    <el-button type="primary" :loading="tijiaoZhong" @click="tijiao">签名并上链</el-button>
                </template>
            </el-dialog>
        </div>`,
        setup: function () {
            const liebiao = ref([]);
            const guanjianzi = ref('');
            const zhuangtai = ref('');
            const jiazai = ref(false);
            const xinjianKejian = ref(false);
            const tijiaoZhong = ref(false);
            const qrKejian = ref(false);
            const qrShangpin = ref(null);

            const biaodan = reactive({
                shangpinMingcheng: '',
                guige: '',
                pici: '',
                yuanchandi: '',
                shuliang: 500,
                danwei: '罐',
                didian: '',
                danzhengMingcheng: '原产地证明.pdf',
                danzhengHash: '',
                beizhu: ''
            });

            const shiGongyingshang = computed(() => FTP.zhuangtai.yonghu && FTP.zhuangtai.yonghu.juese === 'gongyingshang');

            const zhuangtaiTabs = computed(() => {
                const all = liebiao.value;
                const keys = [
                    { value: '', label: '全部' },
                    { value: 'zaitu', label: '海外备案' },
                    { value: 'yibaoguan', label: '已报关' },
                    { value: 'yunshu', label: '国际运输' },
                    { value: 'baoshui', label: '保税仓储' },
                    { value: 'yifangxing', label: '海关放行' },
                    { value: 'yijiaofu', label: '已交付' }
                ];
                return keys.map((k) => ({
                    ...k,
                    count: k.value ? all.filter((x) => x.zhuangtai === k.value).length : all.length
                }));
            });

            const xianshiLiebiao = computed(() => {
                const kw = (guanjianzi.value || '').trim().toLowerCase();
                return liebiao.value.filter((x) => {
                    if (zhuangtai.value && x.zhuangtai !== zhuangtai.value) return false;
                    if (!kw) return true;
                    return (
                        String(x.suyuanMa || '').toLowerCase().includes(kw) ||
                        String(x.shangpinMingcheng || '').toLowerCase().includes(kw) ||
                        String(x.pici || '').toLowerCase().includes(kw) ||
                        String(x.yuanchandi || '').toLowerCase().includes(kw)
                    );
                });
            });

            const qrUrl = computed(() =>
                qrShangpin.value ? location.origin + location.pathname + '#/yanzheng/' + encodeURIComponent(qrShangpin.value.suyuanMa) : ''
            );

            function huanjieMing(daiMa) {
                const dingyi = (API.QUANBU_HUANJIE || []).find((x) => x.daiMa === daiMa);
                return dingyi ? dingyi.mingcheng : daiMa;
            }

            function keyiShangLian(huanjie) {
                const yonghu = FTP.zhuangtai.yonghu;
                if (!yonghu) return false;
                const dingyi = (API.QUANBU_HUANJIE || []).find((x) => x.daiMa === huanjie);
                return dingyi && dingyi.juese.indexOf(yonghu.juese) >= 0;
            }

            async function jiazaiLiebiao() {
                jiazai.value = true;
                try {
                    const jieguo = await API.shangpin('?xianzhi=200');
                    liebiao.value = jieguo.liebiao || [];
                } catch (err) {
                    FTP.cuowu(err.message);
                } finally {
                    jiazai.value = false;
                }
            }

            function taoyongMoban(m) {
                biaodan.shangpinMingcheng = m.shangpinMingcheng;
                biaodan.guige = m.guige;
                biaodan.pici = 'PC-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + String(Math.floor(10 + Math.random() * 89));
                biaodan.yuanchandi = m.yuanchandi;
                biaodan.shuliang = m.shuliang;
                biaodan.danwei = m.danwei;
                biaodan.didian = m.didian;
                biaodan.danzhengMingcheng = m.danzhengMingcheng;
                biaodan.danzhengHash = '';
                biaodan.beizhu = '';
            }

            function dakaiXinjian() {
                taoyongMoban(YUSHE_MOBAN[0]);
                xinjianKejian.value = true;
            }

            async function jisuanWenjian(wenjian) {
                const yuan = wenjian.raw;
                if (!yuan) return;
                try {
                    biaodan.danzhengHash = await API.wenjianHash(yuan);
                    biaodan.danzhengMingcheng = yuan.name;
                    FTP.tishi('已计算文件 SHA-256');
                } catch (err) {
                    FTP.cuowu('计算哈希失败');
                }
            }

            async function tijiao() {
                if (!biaodan.shangpinMingcheng || !biaodan.guige || !biaodan.pici || !biaodan.yuanchandi || !biaodan.didian) {
                    FTP.cuowu('请填写完整商品信息');
                    return;
                }
                tijiaoZhong.value = true;
                try {
                    const jieguo = await API.xinjianShangpin(biaodan);
                    FTP.tishi('备案成功，写入区块 #' + jieguo.kuai.index);
                    xinjianKejian.value = false;
                    await jiazaiLiebiao();
                    setTimeout(() => {
                        window.FTPRouter.push('/suyuan?ma=' + jieguo.shangpin.suyuanMa);
                    }, 450);
                } catch (err) {
                    FTP.cuowu(err.message);
                } finally {
                    tijiaoZhong.value = false;
                }
            }

            function kanSuyuan(hang) {
                window.FTPRouter.push('/suyuan?ma=' + hang.suyuanMa);
            }
            function quShangLian(hang) {
                window.FTPRouter.push('/shangliang?ma=' + hang.suyuanMa);
            }
            function kanQr(hang) {
                qrShangpin.value = hang;
                qrKejian.value = true;
            }
            function fuzhiQrUrl() {
                FTP.fuZhi(qrUrl.value);
            }
            function dakaiQrUrl() {
                window.open(qrUrl.value, '_blank');
            }

            onMounted(jiazaiLiebiao);

            return {
                YUSHE_MOBAN,
                liebiao,
                xianshiLiebiao,
                zhuangtaiTabs,
                guanjianzi,
                zhuangtai,
                jiazai,
                xinjianKejian,
                tijiaoZhong,
                qrKejian,
                qrShangpin,
                qrUrl,
                biaodan,
                shiGongyingshang,
                jiazaiLiebiao,
                taoyongMoban,
                dakaiXinjian,
                jisuanWenjian,
                tijiao,
                kanSuyuan,
                quShangLian,
                kanQr,
                fuzhiQrUrl,
                dakaiQrUrl,
                huanjieMing,
                keyiShangLian
            };
        }
    };
})();
