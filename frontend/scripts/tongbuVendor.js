#!/usr/bin/env node
/**
 * 从 node_modules 同步前端运行时依赖到 vendor/（仅升级依赖时需要执行）
 * 用法：node frontend/scripts/tongbuVendor.js
 */
const fs = require('fs');
const path = require('path');

const GEN = path.resolve(__dirname, '..');
const NM = path.join(GEN, 'node_modules');
const VENDOR = path.join(GEN, 'vendor');

const WENJIAN = [
    ['vue/dist/vue.global.prod.js', 'vue.global.prod.js'],
    ['vue-router/dist/vue-router.global.prod.js', 'vue-router.global.prod.js'],
    ['element-plus/dist/index.full.min.js', 'element-plus.min.js'],
    ['element-plus/dist/index.css', 'element-plus.css'],
    ['element-plus/dist/locale/zh-cn.min.js', 'element-plus-zh-cn.min.js'],
    ['echarts/dist/echarts.min.js', 'echarts.min.js']
];

if (!fs.existsSync(NM)) {
    console.log('未找到 node_modules，请先在 frontend 目录执行 npm install');
    process.exit(1);
}
fs.mkdirSync(VENDOR, { recursive: true });

for (const [lai, qu] of WENJIAN) {
    const yuan = path.join(NM, lai);
    if (!fs.existsSync(yuan)) {
        console.log('缺少依赖文件:', lai);
        continue;
    }
    fs.copyFileSync(yuan, path.join(VENDOR, qu));
    console.log('[ok]', qu, Math.round(fs.statSync(yuan).size / 1024) + 'KB');
}
console.log('已同步到', VENDOR);
