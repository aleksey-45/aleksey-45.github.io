# RoFtaCD's Blog

个人博客，只有黑白灰。

- 主页：三维横向 8 字山樱花环（64 朵五瓣花）+ 项目列表 + 个人介绍
- 博客：Markdown 文章、标签筛选、文章页（KaTeX 公式、代码块、表格）、上一篇 / 下一篇
- 归档：早期静态探索页面放在 `public/archive/`

## 开发

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # 输出到 dist/，同时复制 404.html 供 GitHub Pages SPA 回退
npm run preview
```

## 写文章

在 `src/content/posts/` 新建 `YYYY-MM-DD-slug.md`：

```md
---
title: 标题
description: 列表摘要
date: 2026-12-28
tags: [生成, 几何]
---

正文（Markdown，支持 `$公式$` 与代码块）。
```

构建时自动收集、按日期倒序、生成 slug（去掉日期前缀）。

## 结构

- `src/components/WreathScene.tsx` — 花环场景（3D 投影、朝向约束、速度曲线、深度排序）
- `src/data/projects.ts` — 主页项目条目
- `src/pages/` — Home / Blog / Post（TSX）
- `public/archive/` — 归档的 concept.html 与早期 index.html

## 部署

推送到 `main` 后由 `.github/workflows/deploy.yml` 构建并发布到 GitHub Pages。仓库需在 Settings → Pages 中选择 GitHub Actions 作为 Source。
