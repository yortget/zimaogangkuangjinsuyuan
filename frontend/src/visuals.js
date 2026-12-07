/**
 * 定制可视化组件库：Merkle 证明树 / 4节点 P2P 拓扑 / 矩形公证印记 / 溯源二维码 / 数值滚动
 */
(function (global) {
    const { ref, computed, watch } = Vue;
    const FTP = global.FTP;

    // 数值滚动
    const Count = {
        props: { value: { type: [Number, String], default: 0 } },
        template: `<span class="num-tabular">{{ xianshi }}</span>`,
        setup: function (props) {
            const xianshi = ref(Number(props.value) || 0);
            let frameId = null;

            function animateTo(target) {
                if (frameId) cancelAnimationFrame(frameId);
                const end = Number(target);
                if (!Number.isFinite(end)) {
                    xianshi.value = target;
                    return;
                }
                const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                if (reduced) {
                    xianshi.value = end;
                    return;
                }
                const start = Number(xianshi.value) || 0;
                if (start === end) return;
                const duration = 360;
                const t0 = performance.now();
                function step(now) {
                    const p = Math.min(1, (now - t0) / duration);
                    const eased = 1 - Math.pow(1 - p, 3);
                    xianshi.value = Math.round(start + (end - start) * eased);
                    if (p < 1) frameId = requestAnimationFrame(step);
                    else xianshi.value = end;
                }
                frameId = requestAnimationFrame(step);
            }

            watch(() => props.value, (val) => animateTo(val), { immediate: true });
            return { xianshi };
        }
    };

    // 标准离线 QR Code
    const Qr = {
        props: {
            text: { type: String, required: true },
            size: { type: Number, default: 112 },
            label: { type: String, default: '' },
            downloadable: { type: Boolean, default: false }
        },
        template: `
        <div class="qr-box">
            <div class="qr-frame" :style="{ width: size + 'px', height: size + 'px' }" v-html="svgHtml"></div>
            <div v-if="label" class="qr-label">{{ label }}</div>
            <button v-if="downloadable" type="button" class="qr-dl" @click="xiazai">保存二维码</button>
        </div>`,
        setup: function (props) {
            const svgHtml = computed(() => {
                if (!props.text || !global.FTPQR) return '';
                return global.FTPQR.toSvg(props.text, { quiet: 2, fg: '#141414', bg: '#FFFFFF' });
            });

            function xiazai() {
                if (!svgHtml.value) return;
                const blob = new Blob([svgHtml.value], { type: 'image/svg+xml;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = (props.label || 'suyuan-qr') + '.svg';
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
            }

            return { svgHtml, xiazai };
        }
    };

    // 矩形公证印记（替代圆圈套字印章）
    const Seal = {
        props: {
            valid: { type: Boolean, default: true },
            closed: { type: Boolean, default: false }
        },
        template: `
        <div class="verify-stamp" :class="valid ? 'ok' : 'err'">
            <div class="verify-stamp-main">{{ valid ? (closed ? '全链闭环' : '核验通过') : '校验异常' }}</div>
            <div class="verify-stamp-sub">{{ valid ? 'VERIFIED' : 'INVALID' }}</div>
        </div>`
    };

    // Merkle 证明树（极简白纸黑线）
    const MerkleTree = {
        props: {
            zhengju: { type: Object, required: true },
            eventId: { type: String, default: '' }
        },
        template: `
        <div class="merkle-viz" v-if="zhengju">
            <div class="merkle-status">
                <span class="zhuangtai-wen" :class="zhengju.keyaozheng ? 'ok' : 'err'">
                    {{ zhengju.keyaozheng ? 'Merkle 路径复验通过' : 'Merkle 证明校验失败' }}
                </span>
                <span class="merkle-meta">路径深度 {{ steps.length }} 层</span>
            </div>

            <div class="merkle-flow">
                <div class="merkle-tier">
                    <div class="merkle-node root">
                        <span class="node-role">区块头 Merkle 根</span>
                        <ftp-hash :zhi="zhengju.merkleGen" :chang="14" />
                    </div>
                </div>

                <template v-if="steps.length > 0">
                    <div v-for="(bu, idx) in reversedSteps" :key="idx" class="merkle-tier" :style="{ '--stagger': idx }">
                        <div class="merkle-connector">
                            <span class="conn-line"></span>
                            <span class="conn-op">SHA-256</span>
                        </div>
                        <div class="merkle-pair">
                            <div class="merkle-node" :class="bu.weizhi === 'left' ? 'sibling' : 'path'">
                                <span class="node-role">{{ bu.weizhi === 'left' ? '左兄弟节点' : (idx === reversedSteps.length - 1 ? '目标交易叶子' : '中间汇聚哈希') }}</span>
                                <ftp-hash v-if="bu.weizhi === 'left'" :zhi="bu.zhi" :chang="10" />
                                <ftp-hash v-else-if="idx === reversedSteps.length - 1" :zhi="zhengju.yeziHash" :chang="10" />
                                <span v-else class="merkle-computed">H(第 {{ reversedSteps.length - idx }} 层)</span>
                            </div>
                            <div class="merkle-node" :class="bu.weizhi === 'right' ? 'sibling' : 'path'">
                                <span class="node-role">{{ bu.weizhi === 'right' ? '右兄弟节点' : (idx === reversedSteps.length - 1 ? '目标交易叶子' : '中间汇聚哈希') }}</span>
                                <ftp-hash v-if="bu.weizhi === 'right'" :zhi="bu.zhi" :chang="10" />
                                <ftp-hash v-else-if="idx === reversedSteps.length - 1" :zhi="zhengju.yeziHash" :chang="10" />
                                <span v-else class="merkle-computed">H(第 {{ reversedSteps.length - idx }} 层)</span>
                            </div>
                        </div>
                    </div>
                </template>

                <template v-else>
                    <div class="merkle-tier">
                        <div class="merkle-connector">
                            <span class="conn-line"></span>
                            <span class="conn-op">单笔交易直映根哈希</span>
                        </div>
                        <div class="merkle-node leaf-only">
                            <span class="node-role">目标交易叶子哈希</span>
                            <ftp-hash :zhi="zhengju.yeziHash" :chang="14" />
                        </div>
                    </div>
                </template>
            </div>

            <div class="merkle-foot" v-if="eventId">
                <span>事件编号</span>
                <ftp-hash :zhi="eventId" :chang="18" />
            </div>
        </div>`,
        setup: function (props) {
            const steps = computed(() => (props.zhengju && props.zhengju.zhengju) || []);
            const reversedSteps = computed(() => steps.value.slice().reverse());
            return { steps, reversedSteps };
        }
    };

    // 4 节点 P2P 全互联拓扑（纯白画布，无点阵网格，中心改为矩形状态铭牌）
    const Topology = {
        props: {
            jiedian: { type: Array, default: () => [] },
            selected: { type: String, default: '' },
            consistent: { type: Boolean, default: true }
        },
        emits: ['select'],
        template: `
        <div class="topo-wrap">
            <svg viewBox="0 0 640 264" class="topo-svg" role="img" aria-label="四节点联盟链 P2P 全互联拓扑图">
                <defs>
                    <filter id="topoCardShadow" x="-12%" y="-18%" width="124%" height="145%">
                        <feDropShadow dx="0" dy="1" stdDeviation="1.5" flood-color="#0f172a" flood-opacity="0.06" />
                        <feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#0f172a" flood-opacity="0.05" />
                    </filter>
                </defs>
                <rect x="0" y="0" width="640" height="264" fill="#FFFFFF" />

                <g v-for="(edge, idx) in edges" :key="idx">
                    <line
                        :x1="edge.x1" :y1="edge.y1" :x2="edge.x2" :y2="edge.y2"
                        class="topo-edge-base"
                        :class="{ broken: !edge.active, alert: edge.alert }"
                    />
                    <line
                        v-if="edge.active"
                        :x1="edge.x1" :y1="edge.y1" :x2="edge.x2" :y2="edge.y2"
                        class="topo-edge-flow"
                        :class="{ alert: edge.alert }"
                        :style="{ animationDelay: (idx * -0.45) + 's' }"
                    />
                </g>

                <g transform="translate(320, 132)" filter="url(#topoCardShadow)">
                    <rect x="-48" y="-20" width="96" height="40" rx="0" class="topo-hub-box" :class="{ alert: !consistent }" />
                    <text y="-2" text-anchor="middle" class="topo-hub-main">{{ consistent ? '共识一致' : '检测到异常' }}</text>
                    <text y="12" text-anchor="middle" class="topo-hub-sub">TCP · P2P</text>
                </g>

                <g
                    v-for="node in positionedNodes"
                    :key="node.juese"
                    :transform="'translate(' + node.x + ',' + node.y + ')'"
                    class="topo-node"
                    filter="url(#topoCardShadow)"
                    :class="{
                        offline: !node.zaixian,
                        tampered: node.zaixian && node.valid === false,
                        selected: selected === node.juese
                    }"
                    @click="$emit('select', node.juese)"
                >
                    <rect x="-92" y="-34" width="184" height="68" rx="0" class="topo-node-box" />
                    <rect x="-92" y="-34" width="3" height="68" rx="0" class="topo-accent" />
                    <text x="-78" y="-8" class="topo-name">{{ node.mingcheng }}</text>
                    <text x="80" y="-8" text-anchor="end" class="topo-port">:{{ node.p2pDuankou }}</text>
                    <text x="-78" y="11" class="topo-meta">
                        高度 #{{ node.zaixian ? (node.gaodu ?? 0) : '—' }} · 邻居 {{ node.zaixian ? (node.peerCount ?? 0) : 0 }}
                    </text>
                    <text x="80" y="11" text-anchor="end" class="topo-state">
                        {{ !node.zaixian ? '离线' : (node.valid === false ? '账本异常' : (node.yanchi !== undefined ? node.yanchi + 'ms' : '在线')) }}
                    </text>
                    <text x="-78" y="25" class="topo-hash">{{ node.latestHash ? node.latestHash.slice(0, 16) + '…' : '未同步' }}</text>
                </g>
            </svg>
        </div>`,
        setup: function (props) {
            const COORDS = {
                gongyingshang: { x: 122, y: 58 },
                wuliu: { x: 518, y: 58 },
                haiguan: { x: 518, y: 206 },
                jianguan: { x: 122, y: 206 }
            };
            const FALLBACK = [
                { x: 122, y: 58 },
                { x: 518, y: 58 },
                { x: 518, y: 206 },
                { x: 122, y: 206 }
            ];

            const positionedNodes = computed(() =>
                (props.jiedian || []).map((n, i) => Object.assign({}, n, COORDS[n.juese] || FALLBACK[i % 4]))
            );

            const edges = computed(() => {
                const list = positionedNodes.value;
                const out = [];
                for (let i = 0; i < list.length; i++) {
                    for (let j = i + 1; j < list.length; j++) {
                        const a = list[i];
                        const b = list[j];
                        out.push({
                            x1: a.x,
                            y1: a.y,
                            x2: b.x,
                            y2: b.y,
                            active: Boolean(a.zaixian && b.zaixian),
                            alert: Boolean(a.valid === false || b.valid === false)
                        });
                    }
                }
                return out;
            });

            return { positionedNodes, edges };
        }
    };

    FTP.zujian.Count = Count;
    FTP.zujian.Qr = Qr;
    FTP.zujian.Seal = Seal;
    FTP.zujian.MerkleTree = MerkleTree;
    FTP.zujian.Topology = Topology;
})(window);
