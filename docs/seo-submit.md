# 收录提交操作手册

> 适用站点：`https://isp6.com`（6 语言静态站，13,744 条 URL，Cloudflare 承载）
> 配套脚本：`pnpm seo:key` / `pnpm seo:verify` / `pnpm seo:status` / `pnpm seo:push` / `pnpm seo:baidu`
> 前提：`pnpm build` 产物里的 `dist/sitemap-index.xml` 与 `dist/<key>.txt` 已部署上线。

---

## 三引擎速查（先看这张表）

| 步骤 | Google | Bing | 百度 |
| --- | --- | --- | --- |
| 入口 | `search.google.com/search-console` | `bing.com/webmasters` | `ziyuan.baidu.com` |
| 添加站点 | 添加资源 → **网址前缀** `https://isp6.com` | **从 GSC 导入**（推荐，免验证） | 站点管理 → 添加 `https://isp6.com` |
| 验证方式 | HTML 标记 → `pnpm seo:verify --google=<content>` | 导入时自动继承 GSC 验证 | HTML 标签 → `pnpm seo:verify --baidu=<code>` |
| 提交 sitemap | 索引 → 站点地图 → `sitemap-index.xml` | 站点地图 → 同上 | 普通收录 → sitemap → 同上 |
| 批量提交 | ❌ 无（仅 URL 检查，单条） | ✅ IndexNow（**已推 13,744 条**） | ✅ API 主动推送（配额制） |
| 配额 | 手动请求约 10 条/天 | 10,000 条/次 | 新站常见 10–100 条/天 |
| 命令 | — | `pnpm seo:push`（已执行） | `pnpm seo:baidu --limit=20` |
| 见效周期 | 3 天–3 周 | 24–72 小时 | 1–4 周（香港节点更慢） |

**只有 3 个动作必须人工点**：GSC 添加资源、Bing 导入、百度添加站点。其余都已在仓库里脚本化。

---

## 实况记录（2026-12-13 / 14，已实际执行）

| 项目 | Google | Bing | 百度 |
| --- | --- | --- | --- |
| 站点属性 | `sc-domain:isp6.com`（早已通过 Cloudflare 域名提供商验证） | 从 GSC 导入，**免验证** | `https://isp6.com/`，HTML 标签验证通过 |
| 验证材料 | — | — | `<meta name="baidu-site-verification" content="codeva-EPIq6TAG18">` + `public/baidu_verify_codeva-EPIq6TAG18.html` |
| sitemap | 已提交 `sitemap-index.xml` → **成功** | 已提交 `sitemap-index.xml` → **Processing** | 待提交，且**只能提交 `sitemap-0.xml`**（百度不接受索引型） |
| 批量提交 | 无接口 | IndexNow 已推 13,744 条 | API 推送：今日 10 条用尽（`remain: 0`） |
| token | — | — | `indexing.baiduToken = 'Alo7HLBTWGGVv7bj'` |

### 百度三个坑（实测）

1. **配额极小**：新站 API 提交上限 10 条/天，`remain` 归零后当天不能再推；sitemap 提交共用同一配额。
2. **不接受索引型 sitemap**：`sitemap-index.xml` 会被拒；要提交 `https://isp6.com/sitemap-0.xml`（13,744 条 / 7.49 MB，仍在 50,000 条、10 MB 限制内）。
3. **跨境可达性**：百度蜘蛛从国内访问 Cloudflare（实测落到 AMS 节点，首页约 4–8 秒）经常超时，报「百度服务器无法连接到网站」。验证失败时**直接重试**，本身通一次就过——本次第 2 次重试即通过。长期要提升百度收录，需要给站点加国内可达节点（CDN 或备案后的国内主机），否则百度抓取频次会一直被压得很低。

### 每日节奏（百度）

```powershell
pnpm seo:baidu --limit=10      # 用满当日配额；脚本会跳过已推过的 URL
```

收录量上来后配额会增长（几十 → 几百条/天）。sitemap 建议在配额恢复后单独提交一次 `sitemap-0.xml`。

---

## 第二轮补强（2026-12-14 凌晨）

| 动作 | 结果 |
| --- | --- |
| 百度**抓取诊断**（模拟 Baiduspider 抓首页） | **抓取成功**，01:21，PC UA。证明百度蜘蛛当前能拿到首页，之前的「无法连接」是瞬时波动 |
| **图片 sitemap** | 新增 `scripts/gen-image-sitemap.mjs`，从产品页 JSON-LD 提取主图 → `dist/image-sitemap.xml`，**1,405 条 / 284 KB**，已上线 |
| robots.txt | 追加 `Sitemap: /image-sitemap.xml`，Google / 百度会自行发现，无需手工提交 |
| Bing 提交图片 sitemap | `image-sitemap.xml` → **Submitted / Processing**（与 `sitemap-index.xml` 并列） |
| Bing **Site Scan** | 已启动 `isp6-seo-2026-12-14`，范围 Website，配额 1,000 页，状态 **Processing**（约 1 小时内出报告） |
| Google | 网络当前不可达（20 s 超时），`image-sitemap` 靠 robots 自动发现，GSC 手工提交可等网络恢复后再补 |

### 结构性信号盘点（无需再改）

首页 `Organization + WebSite + SearchAction + FAQPage`、品类页 `CollectionPage + ItemList + BreadcrumbList`、
产品页 `Product + Brand + PropertyValue + Offer + BreadcrumbList`、新闻 `Article + BreadcrumbList`、FAQ 页 `FAQPage` —— 全部就位。

### 还差的（都受外部条件限制）

## 第三轮：Bing Site Scan 报告与修复（2026-12-14）

第一轮扫描 `isp6-seo-2026-12-14` 跑完 1,000 页，报告 4 类问题，全部已修并上线：

| 问题 | 数量 | 根因 | 修复 |
| --- | --- | --- | --- |
| Blocked by robots.txt | 17 | 产品页「获取报价」内链带 `?part=xxx`，被 `Disallow: /*?` 挡住（有意为之，但浪费抓取预算） | 保留规则（防重复内容），该提示属预期行为 |
| Http 400-499 errors | 1 | `/cdn-cgi/l/email-protection` —— Cloudflare 邮箱混淆端点，爬虫直接 GET 返回 4xx | robots.txt 加 `Disallow: /cdn-cgi/` |
| Alt attribute for images is missing | 15 | 新闻页「相关文章」封面 `<img alt="">` 写成了空值 | `NewsPostPage.astro` 改用文章标题作 alt |
| Title too long | 4 | `/en/` 83 字符、`/ru/products/genset/` 76、`/ar/news/*` 71 与 82 | 首页标题去掉库存卖点（83→53）；品类页加长度保护，超 52 就省略「— N артикулов」（76→60）；两条阿拉伯语标题精简（71→45、82→59） |

**验证**（构建产物 + 线上双查）：`alt=""` 归零、4 条标题分别为 53/60/45/59、`robots.txt` 含 `Disallow: /cdn-cgi/`。

**第二轮扫描**（`isp6-after-fix-20261214`，500 页）因 Bing Site Scan 配额耗尽（`Quota left: 0 pages`）未能启动，等配额恢复后再跑一次即可确认 Errors 归零。

### 百度当前状态（2026-12-14 复查）

- API 返回 `{"error":400,"message":"over quota"}` —— 当日额度为 0，不是 token 或站点问题
- 页面显示「今日提交上限：0 条」「存量文件余额：1 条」：URL 提交额度与 sitemap 额度独立，sitemap 那 1 条留着额度恢复后用
- **推测**：新站初始额度用完后，百度要等站点有收录才会继续放量；备案主体可提额（`isp6.com` 无备案）
- 脚本已改进：现在能区分 `over quota` / `site init fail` / `not_same_site` 并给出对应建议

### 待办清单

| 事项 | 卡在哪 | 什么时候能做 |
| --- | --- | --- |
| 百度提交 `sitemap-0.xml` | 存量额度与当日额度都为 0 | 额度恢复后提交一次 |
| 百度 API 推送 | `over quota` | 每天试 `pnpm seo:baidu --limit=10`，成功就用满 |
| Bing 第二轮扫描 | 扫描配额 0 页 | 配额恢复后跑 500 页确认清零 |
| GSC「请求编入索引」 | `search.google.com` 持续超时 | 网络恢复时按 1.5 节清单点 |
| 收录量观察 | 新站爬取周期 | 3–7 天后看三家数据看板 |

---

## 第四轮：站内深化 + 内容扩充（2026-12-15）

### 百度
- 12-15 配额恢复：`{"remain":9,"success":1}` → 当日 10 条全部用掉（7 个品类页 + `/en/` + `/faq/` + `/news/`）
- sitemap 提交仍被禁用：页面「今日提交上限：0 条」，`textarea#urls` 与 `button#btn-submit` 都是 `disabled`（存量余额 1 条 ≠ 可提交）
- 用 computer-autopilot（Playwright）与 Windows-MCP 都确认过，是平台侧限制，不是操作问题

### 站内修复

| 项 | 根因 | 修复 |
| --- | --- | --- |
| 审计脚本 OOM | `seo-audit.mjs` 里的 title/desc 是 V8 SlicedString，长期持有整页 HTML（2 GB 崩） | 加 `detach()`（Buffer 复制短字符串）→ 内存从 1.1 GB@5,000 页降到 **20 MB 稳定** |
| 审计误报 | `baidu_verify_*.html` 不是页面 | walk 时跳过 |
| 2 条俄语标题 121/123 字符 | 规格文本超长 + 品牌后缀 | 加视觉长度预算（≤120，含 `| GEQING`），超长依次去规格、去后缀 → 80 字符 |
| Bing「Blocked by robots.txt」17 条 | 询价链接 `/contact/?part=xxx` 与 `Disallow: /*?` 冲突 | 件号移入 fragment `/contact/#quote?part=xxx`，全站 `?part=` 归零；InquiryForm 同时读 search 与 hash |

### 新内容
- 新文章 `match-filter-part-number`（旧滤芯怎样配到正确件号？四步核对法）：6 语言标题/摘要，zh+en 正文，日期 2026-12-15
- 构建后 13,756 页；sitemap 收录 6 条新 URL + hreflang 链接；RSS 已带

### 审计结果（修后，含新文章）
- 13,756 页：标题缺失/过长/重复 0，描述缺失/过长/重复 0，canonical 不一致 0，缺 hreflang 0，H1 异常 0，缺 alt 0，缺结构化数据 0，JSON-LD 解析失败 0，内链 <8 0
- 仅剩 66 个 >400 KB 的品类列表页（en/ar 文字长，属正常）
- 审计内存稳定在 17–95 MB

---

## 第五轮：GSC 请求编入索引（2026-12-15，开系统代理后）

系统代理（Clash Verge 127.0.0.1:7897）打开后 `search.google.com` 才可达（直连仍超时）。用 computer-autopilot 的 Playwright 连接带登录态的 `.deploy-profile` 浏览器操作 GSC。

### URL 检查结果（29 条优先 URL）

| 状态 | 数量 | 说明 |
| --- | --- | --- |
| 网址已收录到 Google | 6 | 六种语言的首页全部已收录 |
| 已发现 - 尚未编入索引 | 11 | 品类页 / 列表页 / 部分文章 |
| Google 无法识别此网址 | 12 | 部分品类页、旧文章、新文章（尚未抓取） |

### 请求编入索引配额

- 当日成功 **10 条**（配额上限 10 条/天）：
  `/products/`、`/products/construction/`、`/products/truck/`、`/products/compressor/`、`/products/hydraulic/`、`/products/industrial/`、`/products/separator/`、`/news/`、`/search/`、`/news/genuine-filter-checks/`
- 第 11 条起弹窗：**「超出了配额 —— 抱歉！我们无法处理这项请求，因为您今天已经超出了每日配额。请明天再尝试提交此网址。」**
- **操作注意**：点「请求编入索引」后 Google 先跑「测试实际网址」（1–2 分钟），然后才出现「已请求编入索引」的绿色弹窗；等不到这个弹窗就切到下一个网址 = 没提交成功

### 明天要补的 13 条

```
https://isp6.com/products/genset/
https://isp6.com/products/purifier/
https://isp6.com/news/air-filter-change-interval/
https://isp6.com/news/hydraulic-filter-micron-rating/
https://isp6.com/news/china-vi-truck-fuel-filter/
https://isp6.com/news/compressor-separator-pressure-drop/
https://isp6.com/news/filter-stock-planning-fleet/
https://isp6.com/news/match-filter-part-number/
https://isp6.com/en/news/match-filter-part-number/
https://isp6.com/ja/news/match-filter-part-number/
https://isp6.com/ru/news/match-filter-part-number/
https://isp6.com/ar/news/match-filter-part-number/
https://isp6.com/zh-hant/news/match-filter-part-number/
```

### GSC 站点地图

- `image-sitemap.xml`：**已成功提交**（2026-12-15 读取成功，1,405 张图）
- `sitemap-index.xml`：成功（2026-12-14 读取，13,748 个网页）
- 填 `image-sitemap.xml` 这类短路径会报「站点地图地址无效」，必须填完整 URL
- 自动化脚本在 `.seo/gsc-request.cjs`（gitignored，依赖 autopilot 浏览器状态与系统代理）

---

先跑一次体检，7 项全绿再去点：

```powershell
pnpm seo:status
```

当前结果（2026-12-13 实测）：`7/7 通过` —— robots、sitemap 13,744 条 + 62,456 条 hreflang、
IndexNow key、RSS、首页 head、6 条关键路径、结构化数据全部正常。

---

## 0. 再分清两件事

| | 提交（submission） | 收录（indexing） |
| --- | --- | --- |
| 解决什么 | 让爬虫**知道**这些 URL 存在 | 让 URL 真正进入索引库 |
| 谁决定 | 你（提交动作） | 搜索引擎（抓取 + 质量判断） |
| 手段 | sitemap、IndexNow、百度 API | 内容质量、内链、外链、站点权重 |

提交只加速「发现」，不改变「排名」。13,740 条 URL 靠人工逐条提词条是无意义的：
一次 sitemap 提交 + 一次 IndexNow 全量推送就覆盖全站，之后只推**变化**的页面。

---

## 1. 一次性动作（按顺序执行）

### 1.1 验证站点所有权

在 `site.config.mjs` 的 `verification` 里填值，重新 `pnpm build` 后即可输出对应 meta：

```js
verification: {
  google: 'GSC 提供的 HTML 标记 content 值',
  bing: 'Bing Webmaster 的 msvalidate.01 值',
  baidu: '百度站点验证 code 值',
},
```

- Google Search Console：`https://search.google.com/search-console` → 添加资源 → **网域**（DNS TXT，推荐）或 **网址前缀**（HTML 标记）
- Bing Webmaster：`https://www.bing.com/webmasters` → 可从 GSC 直接导入，省一次验证
- 百度搜索资源平台：`https://ziyuan.baidu.com` → 用户中心 → 站点管理
- Yandex Webmaster：`https://webmaster.yandex.com` → 添加站点（有 `/ru/` 版本，值得做）

### 1.2 提交 sitemap

| 引擎 | 提交地址 | 提交内容 |
| --- | --- | --- |
| Google | GSC → 索引 → 站点地图 | `sitemap-index.xml` |
| Bing | Webmaster → 站点地图 | `https://isp6.com/sitemap-index.xml` |
| Yandex | Webmaster → 索引 → 站点地图 | 同上 |
| 百度 | 搜索资源平台 → 普通收录 → sitemap | 同上 |

sitemap 里已包含六语言 `xhtml:link` 交替声明与按内容分级的 `lastmod`，
提交一次即可，后续增量由 `lastmod` 驱动，不需要反复重交。

### 1.3 IndexNow（Bing / Yandex 一次覆盖）

```bash
pnpm seo:key                 # 生成 key → public/<key>.txt + 回填 site.config.mjs
git add public site.config.mjs && git commit -m "seo: IndexNow key" && git push
# 等部署完成，确认 key 可访问：
curl -s https://isp6.com/<key>.txt

pnpm seo:push --check        # 校验 keyLocation
pnpm seo:push:dry            # 看计划：13,740 条 → 2 批
pnpm seo:push                # 真正推送（每批 ≤10,000 条）
```

日常更新只推变化页：

```bash
pnpm build && pnpm seo:push --fresh      # 只推上次没推过的
pnpm seo:push --only=news                # 只推新闻
```

推送记录在 `.seo/indexnow-log.json`（已 gitignore），用于 `--fresh` 去重。

### 1.4 百度主动推送（配额制）

```bash
# site.config.mjs → indexing.baiduToken 填 token，或临时用环境变量
BAIDU_TOKEN=xxxx pnpm seo:baidu --dry
BAIDU_TOKEN=xxxx pnpm seo:baidu --limit=20
```

- 只推简体中文 URL（脚本会自动排除 `/en/ /ja/ /ru/ /ar/ /zh-hant/`）
- 新站配额常见 10–100 条/天，返回体里的 `remain` 是当日剩余
- 优先级：新闻 > 大类和首页 > 件号页
- 百度抓取香港节点偏慢，`sitemap` 提交比 API 推送更省配额

### 1.5 Google 单条请求（只给重点页）

GSC → URL 检查 → 输入 → 请求编入索引。每次约 10 条量级，按下面的顺序用，
一天推不完就分两天（先语言首页，再品类，再文章）：

```
https://isp6.com/
https://isp6.com/en/
https://isp6.com/ja/
https://isp6.com/ru/
https://isp6.com/ar/
https://isp6.com/zh-hant/
https://isp6.com/products/
https://isp6.com/products/construction/
https://isp6.com/products/truck/
https://isp6.com/products/compressor/
https://isp6.com/news/
https://isp6.com/search/
```

之后补品类与文章：

```
https://isp6.com/products/hydraulic/
https://isp6.com/products/industrial/
https://isp6.com/products/separator/
https://isp6.com/products/genset/
https://isp6.com/products/purifier/
https://isp6.com/news/genuine-filter-checks/
https://isp6.com/news/air-filter-change-interval/
https://isp6.com/news/hydraulic-filter-micron-rating/
https://isp6.com/news/china-vi-truck-fuel-filter/
https://isp6.com/news/compressor-separator-pressure-drop/
https://isp6.com/news/filter-stock-planning-fleet/
```

件号详情页（13,432 个）不要走这条路，交给 sitemap + 内链 + IndexNow。

---

## 2. 域名迁移补充

如果 `pages.dev` 或老域名**已有收录**，仅做 301 不够：

1. 老域名与新域名都验证到**同一个 GSC 账号**下
2. 老域名资源里使用 **设置 → 地址更改**，指向 `https://isp6.com`
3. 确认 301 已生效（当前仓库只做了 `www` → 裸域 301，历史域名需在 EdgeOne/Cloudflare 规则里补）
4. 老站 sitemap 保留 3 个月，别立刻下线

---

## 3. 提交后怎么验证

| 检查项 | 方式 | 合理预期 |
| --- | --- | --- |
| sitemap 是否被读取 | GSC → 站点地图状态；Bing → Sitemap 页面 | 24 小时内「成功」 |
| 已收录页数 | GSC → 索引 → 网页；`site:isp6.com` | 首周百级，1–3 个月爬到千级 |
| IndexNow 是否生效 | Bing Webmaster → URL 提交 → IndexNow 日志 | 24–72 小时出现抓取 |
| 多语言是否正确分组 | GSC → 网页 → 「备用网页（有适当的规范标记）」 | 六语言互为 alternate，不互相竞争 |
| 抓取是否报错 | EdgeOne 访问日志按 UA 过滤 `Googlebot` / `bingbot` / `Baiduspider` | 无 5xx、无大量 404 |
| 结构化数据 | GSC → 增强功能（Article / FAQ / 面包屑） | 无「无效项」 |

---

## 4. 不要做的事

- **不要买「快速收录 / 包收录」**：站群刷索引短期有效，长期拖累整站质量评估，且无法撤回。
- **不要每天全量重推 IndexNow**：同一批 URL 反复推会被当噪音，用 `--fresh`。
- **不要给 1.3 万件号页逐条请求索引**：浪费配额，且这些页面靠内链就能被抓。
- **不要在 `indexingEnabled: false` 时提交**：此时全站输出 `noindex`，提交等于自相矛盾。
- **不要忽略 `/404` 与 `/search/` 的参数页**：`robots.txt` 已 `Disallow: /*?`，不要再给带参数的搜索结果页做外链。

---

## 5. 日常节奏

| 频率 | 动作 |
| --- | --- |
| 每次目录同步后（`pnpm sync`） | `pnpm build && pnpm seo:push --fresh --only=product` |
| 发新文章后 | `pnpm build && pnpm seo:push --only=news` + 百度推 6 条 |
| 每周 | 看 GSC 覆盖率与「已发现但未编入索引」数量的变化趋势 |
| 每月 | `pnpm audit`，确认重复标题 / alt / canonical 仍为 0 |
