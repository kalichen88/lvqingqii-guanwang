# SEO 优化记录

> 面向 `https://isp6.com`（6 语言静态站，13,700+ 页面）。本文记录 2026-12-08 一轮
> 以「真实产物审计 → 针对性修复 → 重新构建验证」为流程的 SEO 优化，以及后续维护约定。

审计工具：`pnpm audit`（`scripts/seo-audit.mjs`，直接扫描 `dist/**/*.html`，
统计标题/描述重复、canonical 自指、hreflang、H1、图片 alt、结构化数据、内链数量与页面体积）。
加 `--json` 会把明细写入 `.seo/audit.json`。

---

## 一、优化前基线

| 指标 | 数值 |
| --- | --- |
| HTML 页面 | 13,692（HTML 共 1.57 GB，平均 118 KB/页） |
| 标题重复 | 18 组 / 72 页 |
| 描述重复 | 18 组 / 72 页 |
| 图片缺 alt | 36 个页面 |
| 单页 HTML > 400 KB | 30 页（最大 3,263 KB：`/products/construction/`） |
| 搜索页体积 | 763 KB（其中 592 KB 是内联的件号索引 JSON） |
| sitemap | 13,686 条 URL，**全部 lastmod 都是构建时间** |
| 中文件号详情页 | 约 2,500 个页面在站内没有任何入口（只在 sitemap 里） |
| 新闻结构化数据 | `Article.headline` 是多语言对象（类型错误，富媒体结果校验失败） |
| 新闻订阅 | 无 RSS |

已达标项（本轮未改）：canonical 全部自指、hreflang 六语言齐全 + x-default、
每页恰好一个 H1、每页都有 JSON-LD、内链数均 ≥ 8。

---

## 二、本轮改动

### 1. 中文件号详情页不再是「孤儿页」

`src/data/products.mjs` → `hasPageFor()` 之前只判 `lang === 'en'`，其余语言一律按
「有实物图」判定；但中文（默认语言）实际为 `product.hasPage`（有图**或**有规格）生成了
3,904 个详情页。结果：有规格、无实物图的约 2,500 个中文件号页既在大类清单里没有链接，
在相关推荐卡片里也不可点击 —— 只能靠 sitemap 被发现。

修复后 `hasPageFor` 与 `pageProductsFor()` 的生成规则严格对齐（zh/en 全量，其余语言按有图），
这些页面重新获得站内入口。

### 2. 大目录分页，单页体积下降 5 倍

`site.config.mjs` 新增 `catalogPageSize: 400`；`GroupPage.astro` 改为按页渲染，
第 2 页起走 `/products/<大类>/page/<n>/`（各语言同构）。

- 工程机械大类：3,263 KB → 628 KB / 页（共 7 页）
- 新增 54 个分页 URL，全部进 sitemap，带自指 canonical + `<link rel="prev|next">`
- 品类锚点会跳到「该品类所在的清单页」，翻页与品类导航都成为抓取通道
- 代表件号卡片只在第 1 页出现，避免多页重复内容

### 3. 件号查询索引外置

`/search/` 之前把 4,833 行索引内联进 HTML（592 KB）。现在构建时输出
`/finder-index.json`（`src/pages/finder-index.json.ts`），页面空闲时再 fetch：

- 搜索页 HTML：763 KB → 174 KB，`LCP` 不再被数据阻塞
- 索引独立缓存 1 天，6 种语言共用一份
- 中文站结果表里「类型」列改为显示中文（之前恒显示英文类型）

### 4. 六语言 SEO 文案补全（消除多语言重复标题）

`src/i18n/meta.mjs` 之前只有 `zh` / `en`，`zh-hant`/`ja`/`ru`/`ar` 全部回退到英语，
同一标题被 4 种语言共用。现补齐 12 类页面的标题与描述（首页、产品、件号查询、应用、
服务、品质、关于、联系、FAQ、新闻、站点地图、404），并把 6 篇新闻的标题与摘要
补上 `ja`/`ru`/`ar`。

结果：标题重复组 18 → 0，描述重复组 18 → 0。

### 5. sitemap 的 lastmod 改为真实内容日期

`astro.config.mjs` 之前用 `lastmod: new Date()`，每次部署 1.3 万条 URL 的日期一起跳，
搜索引擎会认为该字段不可信并整体忽略。现在按内容来源分别给值：

| URL 类型 | lastmod 来源 |
| --- | --- |
| `/p/*`、`/products/*` | `src/data/sync-report.json` 的目录同步日 |
| `/news/<slug>/` | 文章 `date` / `updated` |
| `/news/` | 最新文章日期 |
| 其余栏目页 | `site.config.mjs` → `contentUpdated`（人工维护的内容复核日） |

同时按类型写入 `changefreq` / `priority`（首页 1.0、产品 0.8、件号 0.7 …）。

### 6. 结构化数据修正

`articleJsonLd()` 之前把 `post.title`（`{ zh, en, … }` 对象）直接塞进 `headline`，
不符合 schema.org 的 Text 类型。现在按语言取值，`Article` 可正确通过校验；
作者字段也按语言取法定名称。

### 7. 图片 alt 全站补齐

`post.title[lang]` / `f.label[lang]` 这类「只有 zh/en 的多语言对象按下标取」导致
`ja`/`ru`/`ar` 页面的 alt 属性为空（Astro 会直接省略该属性）。改用 `pick(lang, …)`
回退链后，图片缺 alt 的页面 36 → 0。

### 8. 社交分享与订阅

- 新闻页输出 `og:type=article` + `article:published_time` / `article:modified_time`
- 全站输出 `og:image:alt`
- 新增 6 份 RSS：`/rss.xml`、`/en/rss.xml`、`/ja/rss.xml`、`/ru/rss.xml`、
  `/zh-hant/rss.xml`、`/ar/rss.xml`，并在 `<head>` 里声明
  `<link rel="alternate" type="application/rss+xml">`
- `public/_headers` 为 RSS 与 `/finder-index.json` 补缓存策略

---

## 三、优化后对比

| 指标 | 优化前 | 优化后 |
| --- | --- | --- |
| HTML 页面 | 13,692 | 13,746 |
| 标题重复组 | 18 组 / 72 页 | 0 |
| 描述重复组 | 18 组 / 72 页 | 0 |
| 图片缺 alt 页面 | 36 | 0 |
| 最大单页 HTML | 3,263 KB | 640 KB |
| 搜索页 HTML | 763 KB | 174 KB |
| 无站内入口的中文件号页 | ~2,500 | 0 |
| sitemap lastmod | 全部 = 构建时间 | 按内容分 4 类 |
| RSS | 无 | 6 份 |

---

## 四、维护约定

1. **改了页面文案 / 结构** → 更新 `site.config.mjs` 的 `contentUpdated`，否则 sitemap
   里静态页的 lastmod 不会前进。
2. **目录同步后** → `sync-report.json` 的 `syncedAt` 会自动成为件号页的 lastmod，无需手改。
3. **新增页面类型** → 在 `src/lib/seo.mjs` 里补对应的 JSON-LD 构造函数，并在
   `BaseLayout` 传入 `jsonLd`；新增语言时同步补 `src/i18n/meta.mjs` 的对应语言条目，
   否则会重新出现跨语言重复标题。
4. **上线前自查** → `pnpm build && pnpm audit`，重点看「标题/描述重复」「canonical 不一致」
   「图片缺 alt」三项是否为 0。
5. **单页体积** → 大于 400 KB 的页面会被审计列出；件号清单类页面通过
   `catalogPageSize` 调整每页条数。
