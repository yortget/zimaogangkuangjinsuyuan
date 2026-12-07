/**
 * 环节上链（极简工作队列 + 线轨进度 + 动态签署台）
 */
(function () {
    const { ref, reactive, computed, onMounted } = Vue;
    const API = window.API;
    const FTP = window.FTP;

    const ZIDUAN_DINGYI = {
        haiwai_caiji: [
            { jian: 'danzhengMingcheng', biaoti: '原产地证明', leixing: 'text', zhanwei: '原产地证明.pdf' },
            { jian: 'danzhengHash', biaoti: '单据 SHA-256', leixing: 'hash' }
        ],
        chuchang_beian: [
            { jian: 'danzhengMingcheng', biaoti: '出口报关单', leixing: 'text', zhanwei: '出口报关单.pdf', bixu: true },
            { jian: 'danzhengHash', biaoti: '单据 SHA-256', leixing: 'hash', bixu: true }
        ],
        guoji_wuliu: [{ jian: 'wendu', biaoti: '冷链温度 (℃)', leixing: 'number', zhanwei: '4.2', bixu: true }],
        baoshui_ruku: [
            { jian: 'kuwei', biaoti: '保税仓库位', leixing: 'text', zhanwei: 'A-01-03', bixu: true },
            { jian: 'wendu', biaoti: '仓内温度 (℃)', leixing: 'number', zhanwei: '4.0' }
        ],
        haiguan_fangxing: [
            { jian: 'fangxingHao', biaoti: '海关放行号', leixing: 'text', zhanwei: 'HG-FX-2026-0001', bixu: true },
            { jian: 'danzhengMingcheng', biaoti: '放行通知单', leixing: 'text', zhanwei: '海关放行通知单.pdf', bixu: true },
            { jian: 'danzhengHash', biaoti: '单据 SHA-256', leixing: 'hash', bixu: true }
        ],
        guonei_tihuo: [{ jian: 'shouhuoren', biaoti: '收货方 / 门店', leixing: 'text', zhanwei: '海口综保直营店', bixu: true }]
    };

    const DIDIAN_MOREN = {
        haiwai_caiji: '澳大利亚·墨尔本工厂',
        chuchang_beian: '墨尔本港报关中心',
        guoji_wuliu: '南海国际航线（海运冷藏柜）',
        baoshui_ruku: '海口综合保税区 保税仓 A 区',
        haiguan_fangxing: '海口综合保税区 查验场',
        guonei_tihuo: '海口综保直营店'
    };

    window.YeShangliang = {
        template: `
        <div>
            <div class="wangge" style="grid-template-columns:310px 1fr;align-items:start">
                <div class="ka">
                    <div class="ka-tou" style="padding-top:8px;padding-bottom:0;justify-content:space-between">
                        <h3>商品队列</h3>
                        <div class="tab-strip" style="gap:14px">
                            <button type="button" class="tab-btn" :class="{ active: !zhiKanWo }" @click="zhiKanWo = false">全部</button>
                            <button type="button" class="tab-btn" :class="{ active: zhiKanWo }" @click="zhiKanWo = true">待我签署</button>
                        </div>
                    </div>
                    <div style="max-height:660px;overflow:auto">
                        <div
                            v-for="xiang in guolvLiebiao"
                            :key="xiang.suyuanMa"
                            class="queue-item"
                            :class="{ active: dangqian && dangqian.suyuanMa === xiang.suyuanMa }"
                            @click="xuanze(xiang)"
                        >
                            <div class="hang" style="justify-content:space-between">
                                <b class="mono" style="font-size:12.5px">{{ xiang.suyuanMa }}</b>
                                <ftp-zhuangtai :zhi="xiang.zhuangtai" />
                            </div>
                            <div style="font-size:13.5px;font-weight:500;color:var(--ink-primary);margin-top:4px">{{ xiang.shangpinMingcheng }}</div>
                            <div class="wenben-er" style="margin-top:3px">
                                {{ xiang.xiayigeHuanjieMingcheng ? '待签 · ' + xiang.xiayigeHuanjieMingcheng : '已闭环' }}
                            </div>
                            <div class="queue-progress"><i :style="{ width: Math.round((xiang.jindu / 6) * 100) + '%' }"></i></div>
                        </div>
                        <ftp-kong v-if="guolvLiebiao.length === 0" :wenben="zhiKanWo ? '当前无待本角色签署的商品' : '暂无商品'" tubiao="shangpin" />
                    </div>
                </div>

                <div class="wangge" style="grid-template-columns:1fr">
                    <div class="ka" v-if="dangqian">
                        <div class="ka-tou">
                            <h3>{{ dangqian.shangpinMingcheng }}</h3>
                            <span class="mono" style="font-size:13px;color:var(--brand);font-weight:700">{{ dangqian.suyuanMa }}</span>
                            <span class="fuzhu">{{ dangqian.yuanchandi }} · <span class="mono">{{ dangqian.shuliang }}</span> {{ dangqian.danwei }}</span>
                            <el-button size="small" @click="jiazaiLiebiao">刷新</el-button>
                        </div>

                        <div class="stage-track" style="border-bottom:1px solid var(--edge-soft)">
                            <div
                                v-for="(h, i) in quanbuHuanjie"
                                :key="h.daiMa"
                                class="stage-step"
                                :class="{ done: i < dangqian.jindu, current: i === dangqian.jindu }"
                            >
                                <div class="stage-bar"></div>
                                <div class="stage-step-head">
                                    <span class="stage-step-num">0{{ i + 1 }}</span>
                                    <span class="stage-step-name">{{ h.mingcheng }}</span>
                                </div>
                            </div>
                        </div>

                        <div class="ka-ti">
                            <div v-if="!xiayige" class="kong-zhuangtai" style="padding:28px 16px">
                                <div style="font-weight:600;color:var(--ink-primary)">全流程 6 环节已闭环</div>
                                <div class="kong-caozuo">
                                    <el-button type="primary" @click="$router.push('/suyuan?ma=' + dangqian.suyuanMa)">查看溯源凭证</el-button>
                                </div>
                            </div>

                            <template v-else>
                                <div v-if="!woKeyi" class="audit-result" style="margin-bottom:16px">
                                    <span class="zhuangtai-wen warn">待「{{ xiayige.juese.map(j => jueseWenben(j)).join(' / ') }}」签署「{{ xiayige.mingcheng }}」</span>
                                </div>

                                <el-form label-width="118px" :disabled="!woKeyi" style="max-width:640px">
                                    <el-form-item label="当前环节">
                                        <b style="color:var(--brand)">{{ xiayige.mingcheng }}</b>
                                    </el-form-item>
                                    <el-form-item label="操作地点" required>
                                        <el-input v-model="biaodan.didian" :placeholder="xiayigeMoren" />
                                    </el-form-item>
                                    <el-form-item v-for="ziduan in dangqianZiduan" :key="ziduan.jian" :label="ziduan.biaoti" :required="ziduan.bixu">
                                        <el-input-number v-if="ziduan.leixing === 'number'" v-model="biaodan[ziduan.jian]" :precision="1" :step="0.5" style="width:200px" />
                                        <div v-else-if="ziduan.leixing === 'hash'" style="display:flex;gap:8px;width:100%">
                                            <el-input v-model="biaodan[ziduan.jian]" placeholder="SHA-256 哈希" />
                                            <el-upload :auto-upload="false" :show-file-list="false" :on-change="jisuanWenjian">
                                                <el-button>上传算哈希</el-button>
                                            </el-upload>
                                        </div>
                                        <el-input v-else v-model="biaodan[ziduan.jian]" :placeholder="ziduan.zhanwei" />
                                    </el-form-item>
                                    <el-form-item label="备注">
                                        <el-input v-model="biaodan.beizhu" type="textarea" :rows="2" placeholder="可选" />
                                    </el-form-item>
                                    <el-form-item>
                                        <el-button type="primary" :loading="tijiaoZhong" :disabled="!woKeyi" @click="tijiao">
                                            Ed25519 签名并上链
                                        </el-button>
                                    </el-form-item>
                                </el-form>

                                <div v-if="jieguo" class="audit-result ok" style="margin-top:14px">
                                    <div class="hang" style="justify-content:space-between;margin-bottom:6px">
                                        <span class="zhuangtai-wen ok">上链成功 · 区块 #{{ jieguo.index }}</span>
                                        <span class="mono wenben-er">{{ shijian(jieguo.shijianchuo) }}</span>
                                    </div>
                                    <div class="hang" style="flex-wrap:wrap;gap:14px">
                                        <span>区块 <ftp-hash :zhi="jieguo.hash" :chang="12" /></span>
                                        <span>事件 <ftp-hash :zhi="jieguo.shijianBianhao" :chang="12" /></span>
                                        <button type="button" class="btn-link-inline" @click="kanZhengju">Merkle 证明</button>
                                    </div>
                                </div>
                            </template>
                        </div>
                    </div>

                    <div class="ka">
                        <div class="ka-tou">
                            <h3>最近上链事件</h3>
                            <span class="fuzhu">{{ zuijin.length }} 笔</span>
                        </div>
                        <el-table :data="zuijin" style="width:100%" @row-click="(r) => $router.push('/suyuan?ma=' + r.suyuanMa)">
                            <el-table-column label="区块" width="70">
                                <template #default="{ row }"><span class="mono" style="font-weight:700">#{{ row.kuaiIndex }}</span></template>
                            </el-table-column>
                            <el-table-column label="溯源码" width="138">
                                <template #default="{ row }"><span class="mono">{{ row.suyuanMa }}</span></template>
                            </el-table-column>
                            <el-table-column label="环节" width="122">
                                <template #default="{ row }">{{ row.huanjieMingcheng || row.huanjie }}</template>
                            </el-table-column>
                            <el-table-column label="签署方" width="108">
                                <template #default="{ row }"><span class="juese-wen">{{ jueseWenben(row.caozuoJuese) }}</span></template>
                            </el-table-column>
                            <el-table-column prop="didian" label="地点" min-width="140" show-overflow-tooltip />
                            <el-table-column label="时间" width="130">
                                <template #default="{ row }"><span class="mono">{{ duanShijian(row.shijianchuo) }}</span></template>
                            </el-table-column>
                        </el-table>
                    </div>
                </div>
            </div>

            <el-dialog v-model="zhengjuKejian" title="Merkle 证明" width="620px">
                <ftp-merkle-tree v-if="zhengju" :zhengju="zhengju" :event-id="jieguo ? jieguo.shijianBianhao : ''" />
            </el-dialog>
        </div>`,
        setup: function () {
            const yonghu = computed(() => FTP.zhuangtai.yonghu || {});
            const liebiao = ref([]);
            const zhiKanWo = ref(false);
            const dangqian = ref(null);
            const zuijin = ref([]);
            const tijiaoZhong = ref(false);
            const jieguo = ref(null);
            const zhengjuKejian = ref(false);
            const zhengju = ref(null);
            const biaodan = reactive({
                didian: '',
                beizhu: '',
                danzhengMingcheng: '',
                danzhengHash: '',
                wendu: 4.2,
                kuwei: '',
                fangxingHao: '',
                shouhuoren: ''
            });

            const quanbuHuanjie = computed(() => API.QUANBU_HUANJIE || []);
            const guolvLiebiao = computed(() => {
                if (!zhiKanWo.value) return liebiao.value;
                const juese = yonghu.value.juese;
                return liebiao.value.filter((x) => {
                    if (!x.xiayigeHuanjie) return false;
                    const d = (API.QUANBU_HUANJIE || []).find((h) => h.daiMa === x.xiayigeHuanjie);
                    return d && d.juese.indexOf(juese) >= 0;
                });
            });

            const xiayige = computed(() => {
                if (!dangqian.value || dangqian.value.jindu >= 6) return null;
                const daiMa = dangqian.value.xiayigeHuanjie;
                return (API.QUANBU_HUANJIE || []).find((x) => x.daiMa === daiMa) || null;
            });
            const xiayigeMoren = computed(() => (xiayige.value ? DIDIAN_MOREN[xiayige.value.daiMa] || '' : ''));
            const dangqianZiduan = computed(() => (xiayige.value ? ZIDUAN_DINGYI[xiayige.value.daiMa] || [] : []));
            const woKeyi = computed(() => {
                if (!xiayige.value || !yonghu.value.juese) return false;
                return xiayige.value.juese.indexOf(yonghu.value.juese) >= 0;
            });

            function jueseWenben(juese) {
                return API.JUESE_WENBEN[juese] || juese;
            }
            function shijian(zhi) {
                return API.shijian(zhi);
            }
            function duanShijian(zhi) {
                return API.duanShijian(zhi);
            }

            function xuanze(xiang, baoliuJieguo) {
                dangqian.value = xiang;
                biaodan.didian = DIDIAN_MOREN[xiang.xiayigeHuanjie] || '';
                biaodan.danzhengMingcheng = xiang.xiayigeHuanjie === 'haiguan_fangxing' ? '海关放行通知单.pdf' : '出口报关单.pdf';
                biaodan.danzhengHash = '';
                biaodan.beizhu = '';
                if (!baoliuJieguo) jieguo.value = null;
            }

            async function jiazaiLiebiao(baoliuJieguo) {
                try {
                    const jieguoSp = await API.shangpin('?xianzhi=100');
                    liebiao.value = jieguoSp.liebiao || [];
                    const canshu = new URLSearchParams(location.hash.split('?')[1] || '');
                    const moren = canshu.get('ma');
                    const shangciMa = dangqian.value ? dangqian.value.suyuanMa : null;
                    const mubiao =
                        (baoliuJieguo && liebiao.value.find((x) => x.suyuanMa === shangciMa)) ||
                        liebiao.value.find((x) => x.suyuanMa === moren) ||
                        liebiao.value[0];
                    if (mubiao) xuanze(mubiao, baoliuJieguo);
                    const sj = await API.shijianLiebiao('?xianzhi=10');
                    zuijin.value = sj.liebiao || [];
                } catch (err) {
                    FTP.cuowu(err.message);
                }
            }

            async function jisuanWenjian(wenjian) {
                const yuan = wenjian.raw;
                if (!yuan) return;
                biaodan.danzhengHash = await API.wenjianHash(yuan);
                biaodan.danzhengMingcheng = yuan.name;
                FTP.tishi('已计算文件 SHA-256');
            }

            async function tijiao() {
                if (!xiayige.value || !dangqian.value) return;
                if (!biaodan.didian) {
                    FTP.cuowu('请填写操作地点');
                    return;
                }
                const shuzi = {};
                for (const xiang of dangqianZiduan.value) {
                    if (['wendu', 'kuwei', 'fangxingHao', 'shouhuoren'].indexOf(xiang.jian) >= 0) {
                        if (biaodan[xiang.jian] !== '' && biaodan[xiang.jian] !== null) {
                            shuzi[xiang.jian] = xiang.leixing === 'number' ? Number(biaodan[xiang.jian]) : biaodan[xiang.jian];
                        }
                    }
                    if (xiang.bixu && (biaodan[xiang.jian] === '' || biaodan[xiang.jian] === null || biaodan[xiang.jian] === undefined)) {
                        FTP.cuowu('请填写 ' + xiang.biaoti);
                        return;
                    }
                }
                tijiaoZhong.value = true;
                try {
                    const fanhui = await API.tijiaoHuanjie({
                        suyuanMa: dangqian.value.suyuanMa,
                        huanjie: xiayige.value.daiMa,
                        didian: biaodan.didian,
                        danzhengMingcheng: biaodan.danzhengMingcheng,
                        danzhengHash: biaodan.danzhengHash,
                        beizhu: biaodan.beizhu,
                        shuzi
                    });
                    jieguo.value = Object.assign({}, fanhui.kuai, { shijianBianhao: fanhui.shijianBianhao });
                    FTP.tishi('上链成功，区块 #' + fanhui.kuai.index);
                    await jiazaiLiebiao(true);
                } catch (err) {
                    FTP.cuowu(err.message);
                } finally {
                    tijiaoZhong.value = false;
                }
            }

            async function kanZhengju() {
                if (!jieguo.value || !dangqian.value) return;
                try {
                    const fanhui = await API.zhengju(dangqian.value.suyuanMa, jieguo.value.shijianBianhao);
                    zhengju.value = fanhui.zhengju;
                    zhengjuKejian.value = true;
                } catch (err) {
                    FTP.cuowu(err.message);
                }
            }

            onMounted(jiazaiLiebiao);

            return {
                yonghu,
                liebiao,
                zhiKanWo,
                guolvLiebiao,
                dangqian,
                zuijin,
                tijiaoZhong,
                jieguo,
                zhengjuKejian,
                zhengju,
                biaodan,
                quanbuHuanjie,
                xiayige,
                xiayigeMoren,
                dangqianZiduan,
                woKeyi,
                jiazaiLiebiao,
                jisuanWenjian,
                tijiao,
                kanZhengju,
                xuanze,
                jueseWenben,
                shijian,
                duanShijian
            };
        }
    };
})();
