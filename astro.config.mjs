// @ts-check
import { defineConfig } from 'astro/config'
import sitemap from '@astrojs/sitemap'
import { readFileSync } from 'node:fs'
import zhHant from './scripts/integrations/zh-hant.mjs'
import tailwindcss from '@tailwindcss/vite'
import siteConfig from './site.config.mjs'
import { news } from './src/data/content.mjs'

/**
 * sitemap 的 lastmod 必须反映「内容真实变化的日期」，而不是构建时间。
 * 之前用 new Date()，每次部署 13,000+ 条 URL 的 lastmod 全部一起变，
 * 搜索引擎会判定该字段不可信并整体忽略，等于白送一个抓取优先级信号。
 */
const SYNC_DATE = (() => {
  try {
    const raw = readFileSync(new URL('./src/data/sync-report.json', import.meta.url), 'utf8')
    return JSON.parse(raw).syncedAt?.slice(0, 10)
  } catch {
    return undefined
  }
})()
const CONTENT_DATE = siteConfig.contentUpdated
const NEWS_DATE = news.reduce((d, n) => (n.date > d ? n.date : d), '')
const NEWS_BY_SLUG = new Map(news.map((n) => [n.slug, n.updated ?? n.date]))

/** 从 sitemap 的绝对地址里取出语言前缀与路径 */
function splitUrl(rawUrl) {
  const path = new URL(rawUrl).pathname
  const m = /^\/(en|zh-hant|ja|ru|ar)(\/.*)?$/.exec(path)
  return { path, pathNoLang: m ? m[2] || '/' : path }
}

function lastmodFor(rawUrl) {
  const { pathNoLang } = splitUrl(rawUrl)

  if (pathNoLang.startsWith('/p/')) return SYNC_DATE
  if (pathNoLang.startsWith('/products/')) return SYNC_DATE

  if (pathNoLang === '/news/') return NEWS_DATE || CONTENT_DATE
  if (pathNoLang.startsWith('/news/')) {
    const slug = pathNoLang.replace(/^\/news\//, '').replace(/\/$/, '')
    return NEWS_BY_SLUG.get(slug) ?? CONTENT_DATE
  }

  // 首页 / 栏目页 / 件号查询：以内容复核日为准
  return CONTENT_DATE
}

function priorityFor(rawUrl) {
  const { pathNoLang } = splitUrl(rawUrl)
  if (pathNoLang === '/') return 1.0
  if (pathNoLang.startsWith('/p/')) return 0.7
  if (pathNoLang.startsWith('/products/')) return 0.8
  if (pathNoLang.startsWith('/applications/')) return 0.7
  if (pathNoLang.startsWith('/news/')) return 0.6
  if (pathNoLang === '/search/') return 0.8
  return 0.5
}

function changefreqFor(rawUrl) {
  const { pathNoLang } = splitUrl(rawUrl)
  if (pathNoLang.startsWith('/p/') || pathNoLang.startsWith('/products/')) return 'weekly'
  if (pathNoLang.startsWith('/news/')) return 'monthly'
  return 'monthly'
}

// https://astro.build/config
export default defineConfig({
  /** 纯静态输出 —— 直接上传 dist/ 到腾讯云 EdgeOne 即可 */
  output: 'static',

  /** 站点根地址，用于生成 canonical / sitemap / JSON-LD（改 site.config.mjs 即可） */
  site: siteConfig.url,

  /** 统一带尾斜杠，保证 canonical 与 sitemap 一致，避免重复收录 */
  trailingSlash: 'always',

  build: {
    /** 目录式输出：/about/index.html */
    format: 'directory',
    /** 内联小体积 CSS，减少首屏请求 */
    inlineStylesheets: 'auto',
  },

  /** 预取站内链接，站内跳转近乎瞬时 */
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'viewport',
  },

  compressHTML: true,

  integrations: [
    zhHant(),
    sitemap({
      i18n: {
        defaultLocale: 'zh',
        locales: {
          zh: 'zh-CN',
          en: 'en',
          'zh-hant': 'zh-Hant',
          ja: 'ja',
          ru: 'ru',
          ar: 'ar',
        },
      },
      filter: (page) => !page.includes('/404') && !page.includes('/thanks'),
      serialize: (item) => ({
        url: item.url,
        lastmod: lastmodFor(item.url),
        changefreq: changefreqFor(item.url),
        priority: priorityFor(item.url),
        /**
         * 必须透传 item.links —— 这是 @astrojs/sitemap 生成的 xhtml:link 多语言
         * 交替声明（zh / en / zh-hant / ja / ru / ar + x-default）。
         * 只返回 url/lastmod/changefreq/priority 会把它整段丢掉，sitemap 里就只剩
         * 单语言 URL（曾因此从 7.4 MB 掉到 2.1 MB）。
         */
        links: item.links,
      }),
    }),
  ],

  vite: {
    plugins: [tailwindcss()],
    resolve: {
      /** 路径别名：新文件建议用 @/ 引用，避免相对路径层级数错 */
      alias: {
        '@': new URL('./src', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
        '@config': new URL('./site.config.mjs', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
      },
    },
    build: {
      /** 大站点下减少 chunk 抖动 */
      cssCodeSplit: true,
    },
  },

  devToolbar: { enabled: false },
})
