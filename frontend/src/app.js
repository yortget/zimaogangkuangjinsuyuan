/**
 * 应用入口：路由、角色守卫、极简白瓷布局外壳、全局检索与快捷切换角色
 */
(function () {
    const { createApp, computed, onMounted, onBeforeUnmount, ref } = Vue;
    const { createRouter, createWebHashHistory, useRoute, useRouter } = VueRouter;
    const FTP = window.FTP;
    const API = window.API;

    API.QUANBU_HUANJIE = [];

    const KUAIJIE_JUESE = [
        { zhanghao: 'gys001', juese: 'gongyingshang', mingcheng: '海外供应商', xingming: '王采购' },
        { zhanghao: 'wl001', juese: 'wuliu', mingcheng: '保税物流', xingming: '李仓管' },
        { zhanghao: 'hg001', juese: 'haiguan', mingcheng: '自贸港海关', xingming: '张关员' },
        { zhanghao: 'jg001', juese: 'jianguan', mingcheng: '口岸监管平台', xingming: '赵审计' }
    ];

    const buju = {
        name: 'Buju',
        template: `
        <div class="buju">
            <div class="zhuti">
                <header class="dingbu">
                    <div class="dingbu-nei">
                        <a class="dingbu-pinpai" href="#/gaishu" aria-label="自贸港溯源存证 首页">
                            <ftp-biaoshi :daxiao="26" />
                            <span>自贸港溯源存证</span>
                        </a>

                        <nav class="dingbu-daohang" aria-label="主导航">
                            <router-link v-for="xiang in yewuDaohang" :key="xiang.lujing" :to="xiang.lujing" class="daohang-xiang" active-class="youxiao">
                                <span :data-wen="xiang.mingcheng">{{ xiang.mingcheng }}</span>
                            </router-link>
                            <div class="daohang-fenjie" aria-hidden="true"></div>
                            <router-link v-for="xiang in lianDaohang" :key="xiang.lujing" :to="xiang.lujing" class="daohang-xiang" active-class="youxiao">
                                <span :data-wen="xiang.mingcheng">{{ xiang.mingcheng }}</span>
                            </router-link>
                        </nav>

                        <div class="dingbu-you">
                            <div v-if="!shiShouye" class="dingbu-sousuo">
                                <ftp-tubiao ming="sousuo" :daxiao="14" class="sousuo-ico" />
                                <input
                                    ref="sousuoInput"
                                    v-model="kuaisou"
                                    type="text"
                                    placeholder="溯源码或区块高度"
                                    @keyup.enter="zhixingKuaisou"
                                />
                            </div>

                            <el-dropdown trigger="click" @command="chuliMingling">
                                <div class="yonghu-kuai" role="button" tabindex="0">
                                    <div class="touxiang">{{ touxiangWenben }}</div>
                                    <div class="xinxi">
                                        <b>{{ yonghu ? yonghu.xingming : '未登录' }}</b>
                                        <span>{{ yonghu ? yonghu.jueseMingcheng : '' }}</span>
                                    </div>
                                </div>
                                <template #dropdown>
                                    <el-dropdown-menu>
                                        <el-dropdown-item disabled>
                                            <span style="font-size:12px;color:var(--ink-muted)">{{ yonghu ? yonghu.qiyeMingcheng : '' }}</span>
                                        </el-dropdown-item>
                                        <el-dropdown-item command="jiedian">
                                            <span class="role-switch-item">
                                                <span class="menu-zhuangtai" :class="{ yichang: !quanbuJiankang }">{{ zhuangtaiWenben }}</span>
                                                <em class="mono">巡检</em>
                                            </span>
                                        </el-dropdown-item>
                                        <el-dropdown-item
                                            v-for="r in KUAIJIE_JUESE"
                                            :key="r.zhanghao"
                                            :command="'qiehuan:' + r.zhanghao"
                                            :disabled="yonghu && yonghu.zhanghao === r.zhanghao"
                                            :divided="r.zhanghao === 'gys001'"
                                        >
                                            <span class="role-switch-item">
                                                <span>切换 · {{ r.mingcheng }}</span>
                                                <em class="mono">{{ r.zhanghao }}</em>
                                            </span>
                                        </el-dropdown-item>
                                        <el-dropdown-item command="tuichu" divided>退出登录</el-dropdown-item>
                                    </el-dropdown-menu>
                                </template>
                            </el-dropdown>
                        </div>
                    </div>
                </header>

                <main class="neirong" :class="{ 'neirong-shouye': shiShouye }">
                    <div v-if="!shiShouye" class="ye-tou ye-biaoti-dai">
                        <h2>{{ dangqianMingcheng }}</h2>
                    </div>
                    <router-view v-slot="{ Component, route }">
                        <transition name="ye-qie" mode="out-in">
                            <component :is="Component" :key="route.path" />
                        </transition>
                    </router-view>
                </main>
            </div>
        </div>`,
        setup: function () {
            const route = useRoute();
            const router = useRouter();
            const zhuangtai = FTP.zhuangtai;
            const yonghu = computed(() => zhuangtai.yonghu);
            const kuaisou = ref('');
            const sousuoInput = ref(null);
            let lunxunTimer = null;

            const zaixianQuanbu = computed(
                () => zhuangtai.jiedianZaixian >= zhuangtai.jiedianZongshu && zhuangtai.jiedianZongshu > 0
            );

            const miniNodes = computed(() => {
                if (zhuangtai.jiedianZhaiyao && zhuangtai.jiedianZhaiyao.length) {
                    return zhuangtai.jiedianZhaiyao;
                }
                return [
                    { juese: 'gongyingshang', mingcheng: '海外供应商', zaixian: zaixianQuanbu.value, valid: true },
                    { juese: 'wuliu', mingcheng: '保税物流', zaixian: zaixianQuanbu.value, valid: true },
                    { juese: 'haiguan', mingcheng: '自贸港海关', zaixian: zaixianQuanbu.value, valid: true },
                    { juese: 'jianguan', mingcheng: '口岸监管', zaixian: zaixianQuanbu.value, valid: true }
                ];
            });

            const quanbuYouxiao = computed(() => miniNodes.value.every((n) => n.valid !== false));
            const quanbuJiankang = computed(() => zaixianQuanbu.value && zhuangtai.qukuaiYizhi && quanbuYouxiao.value);

            const zhuangtaiWenben = computed(() => {
                if (!zaixianQuanbu.value) return `${zhuangtai.jiedianZaixian}/${zhuangtai.jiedianZongshu} 节点在线`;
                if (!quanbuYouxiao.value) return '检测到节点异常';
                if (!zhuangtai.qukuaiYizhi) return '账本不一致';
                return `${zhuangtai.jiedianZaixian}/${zhuangtai.jiedianZongshu} 在线 · #${zhuangtai.gongshiGaodu || 0}`;
            });

            const shiShouye = computed(() => route.path === '/gaishu');
            const dangqianMingcheng = computed(() => (route.meta && route.meta.title) || '数据概览');
            const touxiangWenben = computed(() => (yonghu.value && yonghu.value.xingming ? yonghu.value.xingming.slice(-2) : '—'));

            const yewuDaohang = computed(() => {
                const quanbu = [
                    { lujing: '/gaishu', mingcheng: '数据概览', tubiao: 'gaishu' },
                    { lujing: '/shangpin', mingcheng: '商品管理', tubiao: 'shangpin' },
                    { lujing: '/shangliang', mingcheng: '环节上链', tubiao: 'shangliang' },
                    { lujing: '/suyuan', mingcheng: '溯源查询', tubiao: 'suyuan' },
                    { lujing: '/cunzheng', mingcheng: '存证中心', tubiao: 'cunzheng' }
                ];
                if (yonghu.value && yonghu.value.juese === 'jianguan') {
                    return quanbu.filter((xiang) => xiang.lujing !== '/shangliang');
                }
                return quanbu;
            });

            const lianDaohang = computed(() => {
                const quanbu = [
                    { lujing: '/qukuai', mingcheng: '区块浏览器', tubiao: 'qukuai' },
                    { lujing: '/jiedian', mingcheng: '联盟节点', tubiao: 'jiedian' }
                ];
                if (yonghu.value && ['jianguan', 'haiguan'].indexOf(yonghu.value.juese) >= 0) {
                    quanbu.push({ lujing: '/rizhi', mingcheng: '审计日志', tubiao: 'rizhi' });
                }
                return quanbu;
            });

            function zhixingKuaisou() {
                const zhi = (kuaisou.value || '').trim();
                if (!zhi) return;
                if (/^#?\d+$/.test(zhi)) {
                    router.push('/qukuai?index=' + encodeURIComponent(zhi.replace(/^#/, '')));
                } else {
                    router.push('/suyuan?ma=' + encodeURIComponent(zhi.toUpperCase()));
                }
                kuaisou.value = '';
                if (sousuoInput.value) sousuoInput.value.blur();
            }

            function anjianChuli(e) {
                if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                    e.preventDefault();
                    const heroInput = document.getElementById('shouye-sousuo');
                    if (heroInput) {
                        heroInput.focus();
                    } else if (sousuoInput.value) {
                        sousuoInput.value.focus();
                    }
                }
            }

            async function chuliMingling(mingling) {
                if (mingling === 'jiedian') {
                    router.push('/jiedian');
                    return;
                }
                if (mingling === 'tuichu') {
                    FTP.qingchu();
                    router.push('/denglu');
                    return;
                }
                if (mingling && mingling.startsWith('qiehuan:')) {
                    const zhanghao = mingling.slice('qiehuan:'.length);
                    try {
                        const jieguo = await API.denglu(zhanghao, '123456');
                        localStorage.setItem('ftp_suyuan_lingpai', jieguo.lingpai);
                        FTP.shezhiYonghu(jieguo.yonghu);
                        await FTP.tongbuChengyuan();
                        FTP.tishi(`已切换至 ${jieguo.yonghu.jueseMingcheng}（${jieguo.yonghu.xingming}）`);
                        if (route.path === '/rizhi' && ['jianguan', 'haiguan'].indexOf(jieguo.yonghu.juese) < 0) {
                            router.push('/gaishu');
                        } else if (route.path === '/shangliang' && jieguo.yonghu.juese === 'jianguan') {
                            router.push('/gaishu');
                        } else {
                            const prev = route.fullPath;
                            router.replace('/gaishu').then(() => {
                                if (prev !== '/gaishu') router.replace(prev);
                            });
                        }
                    } catch (err) {
                        FTP.cuowu(err.message);
                    }
                }
            }

            onMounted(() => {
                FTP.shuaxinJiedian();
                FTP.tongbuChengyuan();
                lunxunTimer = setInterval(FTP.shuaxinJiedian, 15000);
                window.addEventListener('keydown', anjianChuli);
            });

            onBeforeUnmount(() => {
                if (lunxunTimer) clearInterval(lunxunTimer);
                window.removeEventListener('keydown', anjianChuli);
            });

            return {
                KUAIJIE_JUESE,
                zhuangtai,
                yonghu,
                zaixianQuanbu,
                quanbuJiankang,
                miniNodes,
                zhuangtaiWenben,
                shiShouye,
                dangqianMingcheng,
                touxiangWenben,
                yewuDaohang,
                lianDaohang,
                kuaisou,
                sousuoInput,
                zhixingKuaisou,
                chuliMingling
            };
        }
    };

    const luyou = [
        { path: '/denglu', component: window.YeDenglu, meta: { gongkai: true, title: '登录' } },
        { path: '/yanzheng/:suyuanMa', component: window.YeYanzheng, meta: { gongkai: true, title: '公开验真' } },
        {
            path: '/',
            component: buju,
            children: [
                { path: '', redirect: '/gaishu' },
                { path: 'gaishu', component: window.YeGaishu, meta: { title: '数据概览' } },
                { path: 'shangpin', component: window.YeShangpin, meta: { title: '商品管理' } },
                { path: 'shangliang', component: window.YeShangliang, meta: { title: '环节上链', disallow: ['jianguan'] } },
                { path: 'suyuan', component: window.YeSuyuan, meta: { title: '溯源查询' } },
                { path: 'cunzheng', component: window.YeCunzheng, meta: { title: '存证中心' } },
                { path: 'qukuai', component: window.YeQukuai, meta: { title: '区块浏览器' } },
                { path: 'jiedian', component: window.YeJiedian, meta: { title: '联盟节点' } },
                { path: 'rizhi', component: window.YeRizhi, meta: { title: '审计日志', roles: ['jianguan', 'haiguan'] } }
            ]
        }
    ];

    const router = createRouter({ history: createWebHashHistory(), routes: luyou });

    router.beforeEach((dao, cong, xiayibu) => {
        const xuyaoDenglu = !dao.meta || !dao.meta.gongkai;
        const youLingpai = Boolean(API.quLingpai());
        if (xuyaoDenglu && !youLingpai) {
            xiayibu('/denglu');
            return;
        }
        if (dao.path === '/denglu' && youLingpai) {
            xiayibu('/gaishu');
            return;
        }
        const yonghu = FTP.zhuangtai.yonghu || API.quYonghu();
        if (yonghu && dao.meta) {
            if (Array.isArray(dao.meta.roles) && dao.meta.roles.indexOf(yonghu.juese) < 0) {
                FTP.tishi('当前角色无权访问该模块', 'warning');
                xiayibu('/gaishu');
                return;
            }
            if (Array.isArray(dao.meta.disallow) && dao.meta.disallow.indexOf(yonghu.juese) >= 0) {
                FTP.tishi('监管角色仅支持只读监管与存证', 'warning');
                xiayibu('/gaishu');
                return;
            }
        }
        xiayibu();
    });

    const app = createApp({ template: '<router-view />' });
    app.use(ElementPlus, { locale: window.ElementPlusLocaleZhCn });
    app.use(router);

    Object.keys(FTP.zujian).forEach((ming) => {
        const biaoqian = 'ftp-' + ming.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
        app.component(biaoqian, FTP.zujian[ming]);
    });

    async function zhunbeiBingGuazai() {
        try {
            const jieguo = await API.huanjieZidian();
            API.QUANBU_HUANJIE = jieguo.liebiao || [];
            FTP.zhuangtai.huanjie = API.QUANBU_HUANJIE;
        } catch (err) {
            API.QUANBU_HUANJIE = [];
        }
        app.mount('#app');
    }

    zhunbeiBingGuazai();
    window.FTPRouter = router;
})();
