# MC整合包发布雷达 · Bilibili Toy

一个专为 **Bilibili Toy（B站 Toy）** 打造的《我的世界》整合包**发布视频**精准查询工具。通过双层发布识别引擎过滤掉实况、百日生存、多包盘点、安装/报错教程及单模组展示，只收录真正的 MC 整合包发布/公测/开源/大版本更新视频。

## 核心架构

- **前端（B站 Toy 静态包）**：Vite + React + TypeScript + Tailwind CSS v4，UI 基于 Stitch 设计的「明亮清爽 B站社区风」，深度接入 `window.toy` SDK：
  - `toy.navigate`：点击直达 B站视频页 / UP主空间（零违规外链）
  - `toy.getCloudStorage` / `setCloudStorage`：跨端「我的想玩」收藏夹（未登录/本地预览自动降级 `localStorage`）
  - `toy.onContainerChange`：B站 App 安全区（`safeArea`）实时适配
  - `toy.share` & `toy.getQrCode`：站内分享与专属二维码（支持 `#/detail/<bvid>` 精准直达某款整合包）
- **数据抓取与零后端同步**：
  - Python 爬虫（`crawler/`）基于 B站搜索 API（含 WBI 签名与 `buvid3` 初始化）+ `/x/web-interface/view/detail` 拉取完整简介与标签，经双层发布过滤引擎筛选后生成 `data/modpacks.json` 与内置兜底快照 `public/data/modpacks.json`。
  - 利用 B站 Toy CSP 原生放行 `fastly.jsdelivr.net` / `gcore.jsdelivr.net` / `cdn.jsdelivr.net` 的特性，配合 GitHub Actions 每小时定时抓取与自动刷新 CDN 缓存，实现**零外部域名审批的云端实时更新**。

## 本地开发与常用命令

```bash
# 1. 安装前端依赖
npm install

# 2. 启动本地预览
npm run dev

# 3. 运行爬虫单元测试
npm run test:crawler

# 4. 本地运行一次真实 B站抓取（更新 data/modpacks.json 与 public/data/modpacks.json）
npm run crawl

# 5. 构建并打包通过合规审计的 B站 Toy 上传包（输出 release/mc-modpack-finder-toy.zip）
npm run package:toy
```

## 启用 GitHub Actions 全自动更新（jsDelivr CDN）

1. 在 GitHub 新建一个**公开（Public）仓库**，将本项目推送上去：
   ```bash
   git remote add origin https://github.com/<你的用户名>/<仓库名>.git
   git branch -M main
   git push -u origin main
   ```
2. 修改 `src/config/dataSource.ts` 中的 `GITHUB_REPO` 为 `"<你的用户名>/<仓库名>"`，重新提交并执行 `npm run package:toy`。
3. （可选）在 GitHub 仓库 `Settings -> Secrets and variables -> Actions` 中配置：
   - `LLM_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL`：开启第二层灰区 LLM 复核与元数据精提（不配置时默认纯规则引擎运行，零成本）。
   - `BILIBILI_COOKIE`：可选配置 B站 Cookie，进一步提升高并发抓取稳定性。

## 上传上线 Bilibili Toy

1. 运行 `npm run package:toy`，确认终端输出 `Bilibili Toy compliance audit PASSED!`。
2. 登录 B站创作者中心 → Toy 平台发布后台，上传 `release/mc-modpack-finder-toy.zip`。
3. 无需申请「外部服务访问」白名单（`cdn.jsdelivr.net` 为平台内置放行 CDN，B站视频封面域为平台原生放行域）。
