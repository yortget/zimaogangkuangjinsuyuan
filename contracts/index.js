#!/usr/bin/env node
/**
 * 区块链端统一入口（兼容课堂版 `node ./index.js --juese ...` 的启动方式）
 */
const { zhuxing } = require('./chain/index.js');

zhuxing();
