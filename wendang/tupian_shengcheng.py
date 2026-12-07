#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
报告配图生成脚本（架构图 / 拓扑图 / 区块结构 / 状态机 / 时序图 / ER 图）
输出到 wendang/tupian/*.png

注意：本脚本需要 matplotlib 与中文字体（Windows 自带 Microsoft YaHei）。
     如未安装：pip install matplotlib，然后执行 python wendang/tupian_shengcheng.py
     当前项目未强制依赖它，仅在需要写报告/文档时使用。
"""
import os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch, Rectangle, Circle
from matplotlib.lines import Line2D

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(BASE, "tupian")
os.makedirs(OUT, exist_ok=True)

# 中文字体
plt.rcParams["font.sans-serif"] = ["Microsoft YaHei", "SimHei", "DengXian"]
plt.rcParams["axes.unicode_minus"] = False

NAVY = "#0A2540"
NAVY2 = "#12355B"
NAVY3 = "#1B4372"
CYAN = "#1FB6C1"
CYAN_L = "#E4F7F5"
GOLD = "#C9A227"
GOLD_L = "#FAF3DD"
GREEN = "#2F9E6E"
GREY = "#6B7C93"
LINE = "#D6E2EE"
BG = "#F4F7FB"


def xinxi(p):
    """新建画布"""
    fig, ax = plt.subplots(figsize=(12.8, 7.2), dpi=200)
    ax.set_xlim(0, 128)
    ax.set_ylim(0, 72)
    ax.axis("off")
    fig.patch.set_facecolor("white")
    return fig, ax


def kuang(ax, x, y, w, h, wenzi, zihao=10, tianchong="white", biankuang=NAVY3,
          wenzise=NAVY, banjing=1.6, cuxi=1.1, kuandu="normal", duohang=False):
    p = FancyBboxPatch((x, y), w, h,
                       boxstyle="round,pad=0.3,rounding_size=%.2f" % banjing,
                       linewidth=cuxi, edgecolor=biankuang, facecolor=tianchong, zorder=3)
    ax.add_patch(p)
    ax.text(x + w / 2, y + h / 2, wenzi, ha="center", va="center", fontsize=zihao,
            color=wenzise, zorder=4, fontweight=kuandu, linespacing=1.7)
    return p


def jiantou(ax, x1, y1, x2, y2, yanse=GREY, lianxing="-", cuxi=1.2, qishou=False, zhongdian="->", yangshi="-|>"):
    a = FancyArrowPatch((x1, y1), (x2, y2), arrowstyle=yangshi, mutation_scale=11,
                        linewidth=cuxi, color=yanse, linestyle=lianxing,
                        connectionstyle="arc3,rad=0", zorder=2,
                        shrinkA=2 if qishou else 4, shrinkB=4)
    ax.add_patch(a)


def biaoti(ax, wenzi, x=2, y=69.5):
    ax.text(x, y, wenzi, fontsize=15, fontweight="bold", color=NAVY, va="top")


# ----------------------------------------------------------------- 图1 总体架构
def jiegou_tu():
    fig, ax = xinxi()

    # 前端层
    kuang(ax, 2, 55, 124, 13, "", tianchong="#FFFFFF", biankuang=LINE, kuandu="normal")
    ax.text(5, 65.2, "① 前端展示层　Vue3 SPA（Vue Router + Element Plus + ECharts，零构建）", fontsize=10.5,
            color=NAVY2, fontweight="bold")
    ye = ["登录鉴权", "数据概览", "商品登记", "环节上链", "溯源查询", "存证中心", "区块浏览", "联盟节点", "审计日志"]
    for i, y in enumerate(ye):
        kuang(ax, 5 + i * 13.6, 56.4, 12.2, 6.4, y, zihao=9, tianchong=CYAN_L, biankuang=CYAN, wenzise=NAVY2)

    # 后端层
    kuang(ax, 2, 33, 124, 17, "", tianchong="#FBFDFF", biankuang=LINE)
    ax.text(5, 47.6, "② 业务后端　Node.js + Express（RESTful API / 签名上链 / 业务索引）", fontsize=10.5,
            color=NAVY2, fontweight="bold")
    mod = ["认证与权限", "商品管理", "环节流转", "溯源重建", "存证验真", "链端客户端", "审计日志"]
    for i, y in enumerate(mod):
        kuang(ax, 5 + i * 13.4, 39.6, 12.0, 5.6, y, zihao=9, tianchong="#EDF3FA", biankuang="#A9C0D6", wenzise=NAVY2)
    kuang(ax, 5, 34.6, 45, 3.4, "SQLite 业务库（商品主数据 + 链上索引 + 审计日志）", zihao=8.5,
          tianchong="#F2F6FB", biankuang=LINE, wenzise=GREY)
    kuang(ax, 52, 34.6, 38, 3.4, "Ed25519 私钥签名（复用链端口径）", zihao=8.5,
          tianchong=GOLD_L, biankuang="#E4D08A", wenzise="#8A6D12")
    kuang(ax, 92, 34.6, 32, 3.4, "审计与权限中间件", zihao=8.5,
          tianchong="#F2F6FB", biankuang=LINE, wenzise=GREY)

    # 链层
    kuang(ax, 2, 9, 124, 19, "", tianchong="#F7FBFD", biankuang=LINE)
    ax.text(5, 26.4, "③ 联盟链层　自研许可链（4 节点 · TCP P2P · PoW + 最长链 · 规则合约）", fontsize=10.5,
            color=NAVY2, fontweight="bold")
    jiedian = [("海外供应商", "3001 / 2727", "gongyingshang"),
               ("保税物流", "3002 / 2728", "wuliu"),
               ("自贸港海关", "3003 / 2729", "haiguan"),
               ("口岸监管平台", "3004 / 2730", "jianguan")]
    for i, (ming, duankou, juese) in enumerate(jiedian):
        x = 6 + i * 30.5
        kuang(ax, x, 15.2, 26, 8.4, "", tianchong="white", biankuang=NAVY3)
        ax.text(x + 13, 21.4, ming, ha="center", fontsize=10, color=NAVY, fontweight="bold")
        ax.text(x + 13, 18.6, "API " + duankou, ha="center", fontsize=8, color=GREY)
        ax.text(x + 13, 16.6, juese, ha="center", fontsize=7.5, color=CYAN)
    for i in range(4):
        for j in range(i + 1, 4):
            x1 = 6 + i * 30.5 + 13
            x2 = 6 + j * 30.5 + 13
            ax.plot([x1, x2], [15.0, 15.0], color="#9DB9CE", lw=0.9, ls="--", zorder=1)
    ax.text(64, 12.2, "P2P 全互联：区块广播 · 交易扩散 · 交易池同步 · 最长链分叉收敛",
            ha="center", fontsize=8.5, color=GREY)
    for i, _ in enumerate(jiedian):
        x = 6 + i * 30.5
        kuang(ax, x, 10.2, 26, 3.2, "账本 chain-{2727..2730}.json", zihao=7.5,
              tianchong="#EEF4F8", biankuang=LINE, wenzise=GREY)

    # 连接箭头
    jiantou(ax, 64, 55, 64, 51, yanse=NAVY3, cuxi=1.6)
    jiantou(ax, 64, 33, 64, 29, yanse=NAVY3, cuxi=1.6)
    ax.text(65.5, 52.6, "HTTP / JSON（Bearer 令牌）", fontsize=8.5, color=GREY)
    ax.text(65.5, 30.4, "HTTP /mineBlock、/blocks、/sync", fontsize=8.5, color=GREY)

    # 右侧说明
    kuang(ax, 104, 42.5, 21, 11, "安全边界\n\n前端不接触私钥\n签名全部在后端/链端完成\n链端二次验签与规则校验",
          zihao=8, tianchong="#FFFDF5", biankuang="#E4D08A", wenzise="#8A6D12")

    fig.savefig(os.path.join(OUT, "fig1-jiegou.png"), bbox_inches="tight", facecolor="white")
    plt.close(fig)


# ----------------------------------------------------------------- 图2 区块结构
def qukuai_tu():
    fig, ax = plt.subplots(figsize=(12.4, 7.4), dpi=200)
    ax.set_xlim(0, 124)
    ax.set_ylim(0, 74)
    ax.axis("off")
    fig.patch.set_facecolor("white")

    biaoti(ax, "区块数据结构与 Merkle 树", 2, 72.5)

    # 区块头
    kuang(ax, 4, 44, 54, 24, "", tianchong="#F8FBFE", biankuang=NAVY3, banjing=1.4)
    ax.text(31, 65.4, "区块头 Block Header", ha="center", fontsize=11, color=NAVY, fontweight="bold")
    tou = [
        ("banben", "版本号 1"),
        ("index", "区块高度（创世为 0）"),
        ("previousHash", "前一区块哈希（64 位 hex）"),
        ("merkleGen", "本块交易 Merkle 根"),
        ("timestamp", "出块时间戳（毫秒）"),
        ("nandu / nonce", "难度 3 / 工作量证明计数"),
        ("chukuaijuese", "出块节点角色"),
        ("jiaoyiShu", "交易数量"),
        ("hash", "SHA-256(区块头规范化 JSON)"),
    ]
    for i, (a, b) in enumerate(tou):
        y = 63.2 - i * 2.35
        ax.text(7, y, a, fontsize=7.6, color=CYAN, family="monospace")
        ax.text(24, y, b, fontsize=8, color="#33455F")

    # 区块体
    kuang(ax, 4, 8, 54, 33, "", tianchong="#FFFFFF", biankuang=LINE, banjing=1.4)
    ax.text(31, 39.4, "区块体 Block Body（最多 50 笔交易）", ha="center", fontsize=10.5, color=NAVY, fontweight="bold")
    jiaoyi = [
        "交易① 溯源码 / 商品 / 环节 / 主体 / 地点 / 单据哈希 / 时间",
        "交易② Ed25519 公钥 + 签名（签名对象=固定字段规范化 JSON 摘要）",
        "交易③ 交易类型 suyuan_huanjie | wenjian_cunzheng",
    ]
    for i, t in enumerate(jiaoyi):
        kuang(ax, 7, 31.5 - i * 7.4, 48, 5.4, t, zihao=7.8, tianchong="#F5F9FD", biankuang=LINE, wenzise="#33455F")
    ax.text(31, 10.2, "区块哈希 = SHA-256( banben|index|previousHash|merkleGen|timestamp|nandu|nonce|chukuaijuese|jiaoyiShu )",
            ha="center", fontsize=7.4, color=GREY, family="monospace")

    # Merkle 树
    biaoti(ax, "Merkle 树（交易 -> 叶子 -> 根）", 64, 69.6)
    yezi = ["H(T1)", "H(T2)", "H(T3)", "H(T4)"]
    for i, y in enumerate(yezi):
        kuang(ax, 66 + i * 14.5, 15, 12, 5, y, zihao=8, tianchong=CYAN_L, biankuang=CYAN, wenzise=NAVY2)
    for i in range(0, 4, 2):
        kuang(ax, 69 + i * 14.5, 27, 14, 5, "H(%s|%s)" % (i + 1, i + 2), zihao=7.4,
              tianchong="#EAF2F9", biankuang="#A9C0D6", wenzise=NAVY2)
    kuang(ax, 76, 39, 22, 6, "Merkle 根 merkleGen", zihao=8.4, tianchong=GOLD_L, biankuang="#E4D08A", wenzise="#8A6D12")
    for i in range(4):
        jiantou(ax, 72 + i * 14.5, 20, 76 + (i // 2) * 14.5 + 7, 27, yanse="#9DB9CE")
    for i in range(2):
        jiantou(ax, 76 + i * 14.5, 32, 87, 39, yanse="#9DB9CE")
    ax.text(87, 12, "奇数个叶子时复制末位补齐\n任意一笔交易被改动 → 根哈希变化 → 全链校验失败",
            ha="center", fontsize=7.6, color=GREY, linespacing=1.6)
    kuang(ax, 64, 47, 58, 18,
          "为什么这样设计？\n\n"
          "· 区块头只锁定根哈希，区块体可拆包传输，便于轻量验证；\n"
          "· 前端区块浏览器可展示某笔交易的 O(log n) 条证明路径；\n"
          "· 交易以规范化 JSON 求哈希，避免不同进程键序不同导致哈希不一致。",
          zihao=7.8, tianchong="#FFFDF5", biankuang="#E4D08A", wenzise="#6B5A18")

    fig.savefig(os.path.join(OUT, "fig2-qukuai.png"), bbox_inches="tight", facecolor="white")
    plt.close(fig)


# ----------------------------------------------------------------- 图3 状态机
def liucheng_tu():
    fig, ax = plt.subplots(figsize=(13.2, 5.4), dpi=200)
    ax.set_xlim(0, 132)
    ax.set_ylim(0, 54)
    ax.axis("off")
    fig.patch.set_facecolor("white")
    biaoti(ax, "六环节状态机与写入权限（规则合约在链端强制执行）", 2, 52.5)

    huanjie = [
        ("海外采购备案", "供应商", "商品名称/批次/产地\n数量/单位"),
        ("出口报关备案", "供应商", "报关单名称\n单据哈希"),
        ("国际干线运输", "物流", "冷链温度\n运输单据"),
        ("保税仓入库", "物流", "仓库位\n温度"),
        ("海关查验放行", "海关", "放行编号\n放行通知单"),
        ("国内提货交付", "物流", "收货人\n签收单"),
    ]
    yanse = {"供应商": ("#EAF2F9", "#12355B"), "物流": ("#E4F7F5", "#0C7C83"), "海关": ("#FAF3DD", "#8A6D12")}
    for i, (ming, juese, ziduan) in enumerate(huanjie):
        x = 5 + i * 20.6
        tian, bian = yanse[juese]
        kuang(ax, x, 24, 18, 13, "", tianchong=tian, biankuang=bian, banjing=1.2)
        ax.text(x + 9, 34.6, "环节 %d" % (i + 1), ha="center", fontsize=7.4, color=bian)
        ax.text(x + 9, 31.4, ming, ha="center", fontsize=9.6, color=NAVY, fontweight="bold")
        ax.text(x + 9, 27.8, ziduan, ha="center", fontsize=6.8, color="#33455F", linespacing=1.5)
        ax.text(x + 9, 21.4, juese, ha="center", fontsize=8, color=bian, fontweight="bold")
        if i < len(huanjie) - 1:
            jiantou(ax, x + 18, 30.5, x + 20.6, 30.5, yanse=NAVY3, cuxi=1.3)

    ax.text(66, 13.5, "规则约束：环节必须按 1→6 顺序推进（禁止跳级/回退）· 同一溯源码商品关键信息不可更改（防掉包）\n"
                      "业务时间必须单调递增 · 只有白名单角色可写入对应环节 · 监管节点只读与存证",
            ha="center", fontsize=8.6, color=GREY, linespacing=1.8)
    ax.text(66, 6.5, "闭环后：商品状态 = 已交付，溯源页展示 6 个环节完整时间轴与签名校验结果",
            ha="center", fontsize=8.6, color=CYAN)

    fig.savefig(os.path.join(OUT, "fig3-liucheng.png"), bbox_inches="tight", facecolor="white")
    plt.close(fig)


# ----------------------------------------------------------------- 图4 时序
def shixu_tu():
    fig, ax = plt.subplots(figsize=(13.0, 8.6), dpi=200)
    ax.set_xlim(0, 130)
    ax.set_ylim(0, 86)
    ax.axis("off")
    fig.patch.set_facecolor("white")
    biaoti(ax, "一次环节上链的完整时序（以后端提交为例）", 2, 84)

    daodao = [("业务前端", 14), ("业务后端", 42), ("受理节点", 72), ("其余3个节点", 102)]
    for ming, x in daodao:
        kuang(ax, x - 11, 72, 22, 6, ming, zihao=9.4, tianchong="#F2F7FB", biankuang="#A9C0D6", wenzise=NAVY2)
        ax.plot([x, x], [8, 72], color="#C9D8E6", lw=0.9, ls=(0, (4, 4)), zorder=1)

    bu = [
        (14, 42, 66, "① 提交环节表单（Bearer 令牌）"),
        (42, 42, 61, "② 角色权限预检 + 商品一致性校验"),
        (42, 42, 56, "③ 组装事件，读取私钥做 Ed25519 签名"),
        (42, 72, 50, "④ POST /mineBlock 提交已签名交易"),
        (72, 72, 45, "⑤ 链端复验签名 + 公钥白名单 + 规则合约"),
        (72, 72, 40, "⑥ 交易入池（mempool）"),
        (72, 102, 36, "⑦ 广播交易（P2P 一跳转发）"),
        (72, 72, 31, "⑧ 打包交易 → 计算 Merkle 根 → PoW 挖矿"),
        (72, 72, 26, "⑨ 落盘账本 chain-2727.json（原子写入）"),
        (72, 102, 22, "⑩ 广播最新区块，邻居校验后追加"),
        (72, 42, 17, "⑪ 返回区块高度 / 哈希 / 交易数"),
        (42, 14, 12, "⑫ 写业务库索引并返回上链凭证"),
    ]
    for x1, x2, y, wenzi in bu:
        if x1 == x2:
            ax.plot([x1 - 1, x1 + 1], [y, y], color=NAVY3, lw=1.4)
            ax.text(x1 + 2.4, y, wenzi, fontsize=8.4, color="#33455F", va="center")
        else:
            jiantou(ax, x1, y, x2, y, yanse=NAVY3, cuxi=1.2)
            ax.text((x1 + x2) / 2, y + 1.4, wenzi, fontsize=8.4, color="#33455F", ha="center")

    kuang(ax, 4, 2, 122, 5, "失败即回滚：链端拒绝（400/403）时后端不写业务库；P2P 分叉由最长链规则收敛，被替换交易自动回池",
          zihao=8.2, tianchong="#FFFDF5", biankuang="#E4D08A", wenzise="#6B5A18")

    fig.savefig(os.path.join(OUT, "fig4-shixu.png"), bbox_inches="tight", facecolor="white")
    plt.close(fig)


# ----------------------------------------------------------------- 图5 ER
def er_tu():
    fig, ax = plt.subplots(figsize=(12.6, 7.6), dpi=200)
    ax.set_xlim(0, 126)
    ax.set_ylim(0, 76)
    ax.axis("off")
    fig.patch.set_facecolor("white")
    biaoti(ax, "业务数据库表结构（SQLite，链上数据为唯一可信源）", 2, 74.5)

    biao = [
        (4, 50, 36, "yonghu 用户", "id · zhanghao · mimaZhaiyao\nxingming · juese · qiyeId"),
        (45, 50, 36, "qiye 企业", "id · mingcheng · juese\nxinyongDaima · lianxiRen · dianhua"),
        (86, 50, 36, "shangpin 商品", "suyuanMa(PK) · shangpinMingcheng\nguige · pici · yuanchandi · shuliang\njindu · zhuangtai · xiayigeHuanjie"),
        (4, 30, 36, "shijian 链上事件索引", "shijianBianhao(PK) · suyuanMa\nhuanjie · caozuoJuese · shijianchuo\nkuaiIndex · kuaiHash · jiaoyiJson"),
        (45, 30, 36, "cunzheng 单据存证", "shijianBianhao(PK) · danzhengMingcheng\ndanzhengHash · suyuanMa\nkuaiIndex · shijianchuo"),
        (86, 30, 36, "rizhi 审计日志", "id · shijian · zhanghao · juese\ndongzuo · xiangqing · ip"),
    ]
    for x, y, w, ming, ziduan in biao:
        kuang(ax, x, y, w, 12, "", tianchong="white", biankuang=NAVY3)
        ax.add_patch(Rectangle((x, y + 8.6), w, 3.4, facecolor="#EAF2F9", edgecolor="none", zorder=4))
        ax.text(x + 2, y + 10.3, ming, fontsize=9, color=NAVY, fontweight="bold", va="center", zorder=5)
        ax.text(x + 2, y + 5, ziduan, fontsize=7.2, color="#33455F", va="center", family="monospace", zorder=5)

    jiantou(ax, 22, 50, 22, 42, yanse="#9DB9CE", yangshi="-|>")
    jiantou(ax, 40, 56, 86, 56, yanse="#9DB9CE", yangshi="<|-|>")
    jiantou(ax, 104, 50, 104, 42, yanse="#9DB9CE", yangshi="-|>")
    jiantou(ax, 63, 30, 63, 22, yanse="#9DB9CE", yangshi="<|-|>")

    kuang(ax, 4, 12, 118, 8,
          "链上账本 chain-2727.json / 2728 / 2729 / 2730（每节点一份完整副本）\n"
          "区块数组：区块头 + 交易数组；服务启动时扫描全部区块重建 shijian / cunzheng 索引，数据库丢失可自愈",
          zihao=8.2, tianchong=CYAN_L, biankuang=CYAN, wenzise="#0C6E75")
    jiantou(ax, 63, 20, 63, 20, yanse=CYAN)

    fig.savefig(os.path.join(OUT, "fig5-shujuku.png"), bbox_inches="tight", facecolor="white")
    plt.close(fig)


if __name__ == "__main__":
    jiegou_tu()
    qukuai_tu()
    liucheng_tu()
    shixu_tu()
    er_tu()
    print("已生成：", ", ".join(sorted(os.listdir(OUT))))
