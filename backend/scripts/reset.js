#!/usr/bin/env node
/**
 * 重置演示数据
 * ------------------------------------------------------------------
 * 清空业务库中的商品/事件/存证/日志与账号，保留链上数据；
 * 重启业务后端后会自动从链上重建索引。
 *
 * 若需要连同链上数据一起重置，请：
 *   1. 停止 4 个节点；
 *   2. 删除 contracts/data/chain-*.json；
 *   3. 重新启动节点与后端。
 *
 * 用法：npm run reset
 */
const { dakai, zhixing, chaxunYi } = require('../src/db/shujuku');

dakai();
for (const biao of ['shijian', 'cunzheng', 'shangpin', 'rizhi']) {
    zhixing(`DELETE FROM ${biao}`);
    console.log(`已清空 ${biao}`);
}
const yonghuShu = (chaxunYi('SELECT COUNT(*) AS shu FROM yonghu') || {}).shu;
console.log(`保留账号 ${yonghuShu} 个（如需连账号一起重置，请删除 backend/data/yewu.db 后重启后端）`);
console.log('提示：重启业务后端会自动从链上重建索引。');
