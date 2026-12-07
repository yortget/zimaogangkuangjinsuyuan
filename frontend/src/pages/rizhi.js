/**
 * 审计日志（底线筛选栏 + 纯排印结构化详情，无圆角标签盒）
 */
(function () {
    const { ref, computed, onMounted } = Vue;
    const API = window.API;
    const FTP = window.FTP;

    const JIAN_MING = {
        suyuanMa: '溯源码',
        kuai: '区块',
        huanjie: '环节',
        shijianBianhao: '事件号',
        danzhengMingcheng: '单据',
        danzhengHash: '哈希',
        node: '节点',
        juese: '节点',
        blockIndex: '区块',
        status: '状态码',
        blocked: '已拦截',
        valid: '校验'
    };

    window.YeRizhi = {
        template: `
        <div>
            <section class="ka">
                <div class="ka-tou" style="justify-content:space-between;padding-top:10px;padding-bottom:0">
                    <div class="tab-strip">
                        <button
                            v-for="tab in dongzuoTabs"
                            :key="tab.value"
                            type="button"
                            class="tab-btn"
                            :class="{ active: dongzuo === tab.value }"
                            @click="dongzuo = tab.value"
                        >
                            <span>{{ tab.label }}</span>
                            <em>{{ tab.count }}</em>
                        </button>
                    </div>
                    <div class="hang" style="gap:8px;margin-bottom:8px">
                        <el-input v-model="guanjianzi" placeholder="搜索" clearable style="width:184px">
                            <template #prefix><ftp-tubiao ming="sousuo" :daxiao="14" /></template>
                        </el-input>
                        <el-button @click="jiazaiRizhi" :loading="jiazai">刷新</el-button>
                    </div>
                </div>

                <el-table :data="guolvHou" v-loading="jiazai" style="width:100%">
                    <el-table-column label="时间" width="124">
                        <template #default="{ row }"><span class="mono">{{ duanShijian(row.shijian) }}</span></template>
                    </el-table-column>
                    <el-table-column prop="zhanghao" label="账号" width="84">
                        <template #default="{ row }"><span class="mono" style="font-weight:600">{{ row.zhanghao || '—' }}</span></template>
                    </el-table-column>
                    <el-table-column label="角色" width="108">
                        <template #default="{ row }">
                            <span v-if="row.juese" class="juese-wen">{{ jueseWenben(row.juese) }}</span>
                            <span v-else class="wenben-er">—</span>
                        </template>
                    </el-table-column>
                    <el-table-column label="操作" width="116">
                        <template #default="{ row }">
                            <span class="zhuangtai-wen" :class="dongzuoLei(row.dongzuo)">{{ row.dongzuo }}</span>
                        </template>
                    </el-table-column>
                    <el-table-column label="详情" min-width="240">
                        <template #default="{ row }">
                            <div class="log-kv" v-if="jiexiXiangqing(row.xiangqing).length">
                                <span v-for="(item, idx) in jiexiXiangqing(row.xiangqing)" :key="idx" class="log-pair">
                                    <b>{{ item.k }}</b>
                                    <span class="mono">{{ item.v }}</span>
                                </span>
                            </div>
                            <span v-else class="wenben-er">{{ row.xiangqing || '—' }}</span>
                        </template>
                    </el-table-column>
                    <el-table-column label="IP" width="102">
                        <template #default="{ row }"><span class="mono wenben-er">{{ row.ip ? String(row.ip).replace(/^::ffff:/, '') : '—' }}</span></template>
                    </el-table-column>
                </el-table>
                <ftp-kong v-if="!jiazai && guolvHou.length === 0" wenben="暂无日志记录" tubiao="rizhi" />
            </section>
        </div>`,
        setup: function () {
            const liebiao = ref([]);
            const guanjianzi = ref('');
            const dongzuo = ref('');
            const jiazai = ref(false);

            const dongzuoTabs = computed(() => {
                const counts = {};
                liebiao.value.forEach((x) => {
                    const k = x.dongzuo || '其它';
                    counts[k] = (counts[k] || 0) + 1;
                });
                const tabs = [{ value: '', label: '全部', count: liebiao.value.length }];
                Object.keys(counts)
                    .slice(0, 6)
                    .forEach((k) => tabs.push({ value: k, label: k, count: counts[k] }));
                return tabs;
            });

            const guolvHou = computed(() => {
                const kw = (guanjianzi.value || '').trim().toLowerCase();
                return liebiao.value.filter((x) => {
                    if (dongzuo.value && x.dongzuo !== dongzuo.value) return false;
                    if (!kw) return true;
                    return (
                        String(x.zhanghao || '').toLowerCase().includes(kw) ||
                        String(x.dongzuo || '').toLowerCase().includes(kw) ||
                        String(x.xiangqing || '').toLowerCase().includes(kw)
                    );
                });
            });

            function jueseWenben(juese) {
                return API.JUESE_WENBEN[juese] || juese;
            }
            function duanShijian(zhi) {
                return API.duanShijian(zhi);
            }
            function dongzuoLei(d) {
                if (!d) return 'muted';
                if (d.includes('篡改') || d.includes('失败')) return 'err';
                if (d.includes('伪造')) return 'warn';
                if (d.includes('同步')) return 'sky';
                if (d.includes('上链') || d.includes('备案') || d.includes('存证')) return 'ok';
                return 'blue';
            }

            function jiexiXiangqing(raw) {
                if (!raw) return [];
                try {
                    const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
                    if (Array.isArray(obj)) {
                        const ok = obj.filter((x) => x.chenggong).length;
                        return [{ k: '节点响应', v: `${ok}/${obj.length}` }];
                    }
                    if (obj && typeof obj === 'object') {
                        return Object.entries(obj)
                            .slice(0, 5)
                            .map(([k, v]) => {
                                let text = String(v);
                                if (k === 'kuai' || k === 'blockIndex') text = '#' + v;
                                else if (k === 'danzhengHash' && text.length > 16) text = text.slice(0, 12) + '…';
                                else if (typeof v === 'boolean') text = v ? '通过' : '异常';
                                return { k: JIAN_MING[k] || k, v: text };
                            });
                    }
                } catch (err) {
                    return [];
                }
                return [];
            }

            async function jiazaiRizhi() {
                jiazai.value = true;
                try {
                    const jieguo = await API.rizhi('?xianzhi=200');
                    liebiao.value = jieguo.liebiao || [];
                } catch (err) {
                    FTP.cuowu(err.message);
                } finally {
                    jiazai.value = false;
                }
            }

            onMounted(jiazaiRizhi);

            return {
                liebiao,
                guanjianzi,
                dongzuo,
                dongzuoTabs,
                jiazai,
                guolvHou,
                jiazaiRizhi,
                jueseWenben,
                dongzuoLei,
                jiexiXiangqing,
                duanShijian
            };
        }
    };
})();
