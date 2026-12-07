/**
 * 登录页（极简瑞士印刷单据风格，零网格、零深蓝、零摄影图、零圆圈、零动画）
 */
(function () {
    const { ref, reactive, onMounted } = Vue;
    const API = window.API;
    const FTP = window.FTP;

    const ZHANGHAO = [
        { zhanghao: 'gys001', juese: '海外供应商', xingming: '王采购' },
        { zhanghao: 'wl001', juese: '保税物流', xingming: '李仓管' },
        { zhanghao: 'hg001', juese: '自贸港海关', xingming: '张关员' },
        { zhanghao: 'jg001', juese: '口岸监管平台', xingming: '赵审计' }
    ];

    const LIUCHENG = [
        { num: '01', name: '海外采购备案', role: '海外供应商' },
        { num: '02', name: '出口报关备案', role: '海外供应商' },
        { num: '03', name: '国际干线运输', role: '保税物流' },
        { num: '04', name: '保税仓入库', role: '保税物流' },
        { num: '05', name: '海关查验放行', role: '自贸港海关' },
        { num: '06', name: '国内提货交付', role: '保税物流' }
    ];

    window.YeDenglu = {
        template: `
        <div class="denglu-ye">
            <section class="denglu-zuo">
                <div class="denglu-pinpai">
                    <ftp-biaoshi :daxiao="28" />
                    <span>海南自贸港跨境商品溯源与存证平台</span>
                </div>

                <div class="denglu-main">
                    <h1>跨境商品全链路<br/>多方共治存证账本</h1>

                    <div class="denglu-manifest">
                        <div class="denglu-manifest-row" v-for="item in LIUCHENG" :key="item.num">
                            <span class="denglu-manifest-num">{{ item.num }}</span>
                            <span class="denglu-manifest-name">{{ item.name }}</span>
                            <span class="denglu-manifest-role">{{ item.role }}</span>
                        </div>
                    </div>
                </div>
            </section>

            <section class="denglu-you">
                <div class="denglu-ka">
                    <h2>登录业务系统</h2>

                    <el-form :model="biaodan" @submit.prevent>
                        <el-form-item>
                            <el-input v-model="biaodan.zhanghao" size="large" placeholder="成员账号" clearable>
                                <template #prefix><ftp-tubiao ming="shangpin" :daxiao="15" /></template>
                            </el-input>
                        </el-form-item>
                        <el-form-item>
                            <el-input v-model="biaodan.mima" size="large" type="password" show-password placeholder="登录密码" @keyup.enter="tijiao">
                                <template #prefix><ftp-tubiao ming="key" :daxiao="15" /></template>
                            </el-input>
                        </el-form-item>
                    </el-form>

                    <el-button type="primary" size="large" style="width:100%" :loading="jiazai" @click="tijiao">
                        进入系统
                    </el-button>

                    <div class="zhanghao-liebiao">
                        <button
                            v-for="xiang in ZHANGHAO"
                            :key="xiang.zhanghao"
                            type="button"
                            class="zhanghao-hang"
                            :class="{ active: biaodan.zhanghao === xiang.zhanghao }"
                            @click="tianru(xiang)"
                        >
                            <b>{{ xiang.juese }}</b>
                            <span><span class="mono">{{ xiang.zhanghao }}</span> · {{ xiang.xingming }}</span>
                        </button>
                    </div>

                    <div class="denglu-public-verify">
                        <div class="denglu-public-title">公开溯源验真</div>
                        <div class="hang" style="gap:8px">
                            <el-input v-model="gongkaiMa" placeholder="输入溯源码" clearable @keyup.enter="chaxunGongkai" />
                            <el-button @click="chaxunGongkai">验真</el-button>
                        </div>
                    </div>
                </div>
            </section>
        </div>`,
        setup: function () {
            const biaodan = reactive({ zhanghao: 'gys001', mima: '123456' });
            const gongkaiMa = ref('FTP-2026-0001');
            const jiazai = ref(false);

            function tianru(xiang) {
                biaodan.zhanghao = xiang.zhanghao;
                biaodan.mima = '123456';
            }

            async function tijiao() {
                if (!biaodan.zhanghao || !biaodan.mima) {
                    FTP.cuowu('请输入账号和密码');
                    return;
                }
                jiazai.value = true;
                try {
                    const jieguo = await API.denglu(biaodan.zhanghao.trim(), biaodan.mima);
                    localStorage.setItem('ftp_suyuan_lingpai', jieguo.lingpai);
                    FTP.shezhiYonghu(jieguo.yonghu);
                    await FTP.tongbuChengyuan();
                    FTP.tishi('欢迎回来，' + jieguo.yonghu.xingming);
                    window.location.hash = '#/gaishu';
                } catch (err) {
                    FTP.cuowu(err.message);
                } finally {
                    jiazai.value = false;
                }
            }

            function chaxunGongkai() {
                const ma = (gongkaiMa.value || '').trim();
                if (!ma) {
                    FTP.cuowu('请输入溯源码');
                    return;
                }
                window.location.hash = '#/yanzheng/' + encodeURIComponent(ma);
            }

            onMounted(() => {
                if (API.quLingpai() && API.quYonghu()) {
                    window.location.hash = '#/gaishu';
                }
            });

            return { biaodan, gongkaiMa, jiazai, ZHANGHAO, LIUCHENG, tianru, tijiao, chaxunGongkai };
        }
    };
})();
