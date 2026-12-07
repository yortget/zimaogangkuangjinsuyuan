/**
 * 轻量标准 QR Code 编码器（ISO/IEC 18004 Byte Mode, ECC-M, V1-V10，零外部依赖）
 */
(function (global) {
    'use strict';

    // GF(256) 指数表与对数表（多项式 0x11d）
    const EXP = new Uint8Array(512);
    const LOG = new Uint8Array(256);
    (function () {
        let x = 1;
        for (let i = 0; i < 255; i++) {
            EXP[i] = x;
            LOG[x] = i;
            x <<= 1;
            if (x & 0x100) x ^= 0x11d;
        }
        for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
    })();

    function gfMul(a, b) {
        return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
    }

    function rsGenPoly(ecLen) {
        let poly = [1];
        for (let i = 0; i < ecLen; i++) {
            const next = new Array(poly.length + 1).fill(0);
            const root = EXP[i];
            for (let j = 0; j < poly.length; j++) {
                next[j] ^= poly[j];
                next[j + 1] ^= gfMul(poly[j], root);
            }
            poly = next;
        }
        return poly;
    }

    function rsEncode(data, ecLen) {
        const gen = rsGenPoly(ecLen);
        const rem = new Uint8Array(ecLen);
        for (let i = 0; i < data.length; i++) {
            const factor = data[i] ^ rem[0];
            for (let j = 0; j < ecLen - 1; j++) {
                rem[j] = rem[j + 1] ^ gfMul(gen[j + 1], factor);
            }
            rem[ecLen - 1] = gfMul(gen[ecLen], factor);
        }
        return rem;
    }

    // ECC Level M 版本表：[总数据码字, 每块EC数, 块分组 [[块数, 每块数据码字], ...], 定位图形坐标]
    const VERSIONS = [
        null,
        { cap: 16, ec: 10, blocks: [[1, 16]], align: [] },
        { cap: 28, ec: 16, blocks: [[1, 28]], align: [6, 18] },
        { cap: 44, ec: 26, blocks: [[1, 44]], align: [6, 22] },
        { cap: 64, ec: 18, blocks: [[2, 32]], align: [6, 26] },
        { cap: 86, ec: 24, blocks: [[2, 43]], align: [6, 30] },
        { cap: 108, ec: 16, blocks: [[4, 27]], align: [6, 34] },
        { cap: 124, ec: 18, blocks: [[4, 31]], align: [6, 22, 38] },
        { cap: 154, ec: 22, blocks: [[2, 38], [2, 39]], align: [6, 24, 42] },
        { cap: 182, ec: 22, blocks: [[3, 36], [2, 37]], align: [6, 26, 46] },
        { cap: 216, ec: 26, blocks: [[4, 43], [1, 44]], align: [6, 28, 50] }
    ];

    function utf8Bytes(str) {
        if (typeof TextEncoder !== 'undefined') {
            return Array.from(new TextEncoder().encode(str));
        }
        const out = [];
        for (let i = 0; i < str.length; i++) {
            const c = str.charCodeAt(i);
            if (c < 0x80) out.push(c);
            else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
            else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
        }
        return out;
    }

    function encodeData(text) {
        const bytes = utf8Bytes(String(text || ''));
        let ver = 1;
        while (ver < VERSIONS.length) {
            const countBits = ver <= 9 ? 8 : 16;
            const totalBits = 4 + countBits + bytes.length * 8;
            if (Math.ceil(totalBits / 8) <= VERSIONS[ver].cap) break;
            ver++;
        }
        if (ver >= VERSIONS.length) ver = VERSIONS.length - 1;
        const spec = VERSIONS[ver];
        const bits = [];
        const pushBits = (val, len) => {
            for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
        };
        pushBits(0b0100, 4); // Byte mode
        const maxBytes = spec.cap - (ver <= 9 ? 2 : 3);
        const clipped = bytes.slice(0, Math.max(1, maxBytes));
        pushBits(clipped.length, ver <= 9 ? 8 : 16);
        for (let i = 0; i < clipped.length; i++) pushBits(clipped[i], 8);
        const capBits = spec.cap * 8;
        for (let i = 0; i < 4 && bits.length < capBits; i++) bits.push(0);
        while (bits.length % 8 !== 0) bits.push(0);

        const codewords = [];
        for (let i = 0; i < bits.length; i += 8) {
            let b = 0;
            for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
            codewords.push(b);
        }
        const pad = [0xec, 0x11];
        let p = 0;
        while (codewords.length < spec.cap) {
            codewords.push(pad[p++ % 2]);
        }

        // 分块与 Reed-Solomon 纠错码交错
        const dataBlocks = [];
        const ecBlocks = [];
        let offset = 0;
        for (const [count, len] of spec.blocks) {
            for (let k = 0; k < count; k++) {
                const block = codewords.slice(offset, offset + len);
                offset += len;
                dataBlocks.push(block);
                ecBlocks.push(Array.from(rsEncode(block, spec.ec)));
            }
        }
        const finalBytes = [];
        const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
        for (let i = 0; i < maxDataLen; i++) {
            for (const b of dataBlocks) if (i < b.length) finalBytes.push(b[i]);
        }
        for (let i = 0; i < spec.ec; i++) {
            for (const b of ecBlocks) finalBytes.push(b[i]);
        }
        return { ver, spec, finalBytes };
    }

    function formatBits(mask) {
        // ECC-M = 00
        const data = (0b00 << 3) | mask;
        let rem = data << 10;
        const poly = 0x537;
        for (let i = 14; i >= 10; i--) {
            if ((rem >>> i) & 1) rem ^= poly << (i - 10);
        }
        return ((data << 10) | rem) ^ 0x5412;
    }

    function versionBits(ver) {
        let rem = ver << 12;
        const poly = 0x1f25;
        for (let i = 17; i >= 12; i--) {
            if ((rem >>> i) & 1) rem ^= poly << (i - 12);
        }
        return (ver << 12) | rem;
    }

    function buildMatrix(text) {
        const { ver, spec, finalBytes } = encodeData(text);
        const size = ver * 4 + 17;
        const mat = Array.from({ length: size }, () => new Int8Array(size));
        const func = Array.from({ length: size }, () => new Uint8Array(size));

        function setFunc(r, c, dark) {
            if (r < 0 || c < 0 || r >= size || c >= size) return;
            mat[r][c] = dark ? 1 : 0;
            func[r][c] = 1;
        }

        function drawFinder(r0, c0) {
            for (let dr = -1; dr <= 7; dr++) {
                for (let dc = -1; dc <= 7; dc++) {
                    const r = r0 + dr;
                    const c = c0 + dc;
                    if (r < 0 || c < 0 || r >= size || c >= size) continue;
                    const inside = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
                    const border = dr === 0 || dr === 6 || dc === 0 || dc === 6;
                    const center = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
                    setFunc(r, c, inside && (border || center));
                }
            }
        }

        drawFinder(0, 0);
        drawFinder(0, size - 7);
        drawFinder(size - 7, 0);

        // 校正图形
        const align = spec.align;
        for (let i = 0; i < align.length; i++) {
            for (let j = 0; j < align.length; j++) {
                const r = align[i];
                const c = align[j];
                if (func[r][c]) continue;
                for (let dr = -2; dr <= 2; dr++) {
                    for (let dc = -2; dc <= 2; dc++) {
                        setFunc(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
                    }
                }
            }
        }

        // 时序图形
        for (let i = 8; i < size - 8; i++) {
            setFunc(6, i, i % 2 === 0);
            setFunc(i, 6, i % 2 === 0);
        }

        // 保留格式信息区 + 暗模块
        for (let i = 0; i <= 8; i++) {
            if (i !== 6) {
                setFunc(8, i, false);
                setFunc(i, 8, false);
            }
        }
        for (let i = size - 8; i < size; i++) {
            setFunc(8, i, false);
            setFunc(i, 8, false);
        }
        setFunc(size - 8, 8, true);

        // 版本 >= 7 保留版本信息区
        if (ver >= 7) {
            const vb = versionBits(ver);
            for (let i = 0; i < 18; i++) {
                const dark = Boolean((vb >>> i) & 1);
                const a = Math.floor(i / 3);
                const b = size - 11 + (i % 3);
                setFunc(a, b, dark);
                setFunc(b, a, dark);
            }
        }

        // 填充数据位
        const bitStream = [];
        for (const b of finalBytes) {
            for (let i = 7; i >= 0; i--) bitStream.push((b >>> i) & 1);
        }
        let bitIdx = 0;
        let up = true;
        for (let col = size - 1; col >= 1; col -= 2) {
            if (col === 6) col--;
            for (let step = 0; step < size; step++) {
                const row = up ? size - 1 - step : step;
                for (let dx = 0; dx < 2; dx++) {
                    const c = col - dx;
                    if (!func[row][c]) {
                        mat[row][c] = bitIdx < bitStream.length ? bitStream[bitIdx++] : 0;
                    }
                }
            }
            up = !up;
        }

        // 应用掩码 0 ((r + c) % 2 === 0) 并选择 8 种中罚分最低的掩码
        const maskFns = [
            (r, c) => (r + c) % 2 === 0,
            (r) => r % 2 === 0,
            (r, c) => c % 3 === 0,
            (r, c) => (r + c) % 3 === 0,
            (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
            (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
            (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
            (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
        ];

        function applyFormat(grid, m) {
            const fb = formatBits(m);
            const coords1 = [
                [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
                [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
            ];
            for (let i = 0; i < 15; i++) {
                const dark = (fb >>> (14 - i)) & 1;
                grid[coords1[i][0]][coords1[i][1]] = dark;
                if (i < 7) grid[size - 1 - i][8] = dark;
                else grid[8][size - 15 + i] = dark;
            }
        }

        function penalty(grid) {
            let score = 0;
            for (let r = 0; r < size; r++) {
                let run = 1;
                for (let c = 1; c < size; c++) {
                    if (grid[r][c] === grid[r][c - 1]) run++;
                    else {
                        if (run >= 5) score += run - 2;
                        run = 1;
                    }
                }
                if (run >= 5) score += run - 2;
            }
            for (let c = 0; c < size; c++) {
                let run = 1;
                for (let r = 1; r < size; r++) {
                    if (grid[r][c] === grid[r - 1][c]) run++;
                    else {
                        if (run >= 5) score += run - 2;
                        run = 1;
                    }
                }
                if (run >= 5) score += run - 2;
            }
            for (let r = 0; r < size - 1; r++) {
                for (let c = 0; c < size - 1; c++) {
                    const v = grid[r][c];
                    if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) score += 3;
                }
            }
            return score;
        }

        let bestGrid = null;
        let bestScore = Infinity;
        for (let m = 0; m < 8; m++) {
            const g = mat.map((row) => row.slice());
            const fn = maskFns[m];
            for (let r = 0; r < size; r++) {
                for (let c = 0; c < size; c++) {
                    if (!func[r][c] && fn(r, c)) g[r][c] ^= 1;
                }
            }
            applyFormat(g, m);
            const sc = penalty(g);
            if (sc < bestScore) {
                bestScore = sc;
                bestGrid = g;
            }
        }

        return { size, grid: bestGrid };
    }

    function toSvg(text, options) {
        const opt = Object.assign({ quiet: 3, fg: '#0F2233', bg: '#FFFFFF' }, options || {});
        const { size, grid } = buildMatrix(text);
        const total = size + opt.quiet * 2;
        const paths = [];
        for (let r = 0; r < size; r++) {
            let c = 0;
            while (c < size) {
                if (grid[r][c]) {
                    const start = c;
                    while (c < size && grid[r][c]) c++;
                    paths.push(`M${start + opt.quiet},${r + opt.quiet}h${c - start}v1h-${c - start}z`);
                } else {
                    c++;
                }
            }
        }
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="${opt.bg}"/><path d="${paths.join('')}" fill="${opt.fg}"/></svg>`;
    }

    global.FTPQR = { buildMatrix, toSvg };
})(typeof window !== 'undefined' ? window : globalThis);
