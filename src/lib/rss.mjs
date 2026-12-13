/**
 * 新闻 RSS / RSS 2.0 feed
 * ---------------------------------------------------------------------------
 * 每种语言一份：/rss.xml（简中）、/en/rss.xml、/ja/rss.xml …
 * 作用：
 *   · 给聚合器 / 行业站 / 客户订阅器一个稳定的更新入口（外链与品牌曝光）
 *   · 让搜索引擎更快发现新增文章（RSS 抓取比 sitemap 更快）
 */

import siteConfig from '../../site.config.mjs'
import { langMeta, localizePath, pick, tx, isCjk } from '../i18n/index.mjs'

const ORIGIN = siteConfig.url.replace(/\/+$/, '')

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

/** 文章日期按北京时间 09:00 发布，避免 RSS 客户端显示成前一天 */
const toRfc822 = (date) => new Date(`${date}T09:00:00+08:00`).toUTCString()

/**
 * 生成某语言的 RSS 2.0 文档
 * @param {string} lang
 * @param {Array<{slug:string,date:string,updated?:string,title:object,summary:object,category?:object}>} posts
 */
export function newsFeed(lang, posts) {
  const brand = isCjk(lang) ? siteConfig.brand.shortNameZh : siteConfig.brand.shortNameEn
  const feedUrl = ORIGIN + localizePath('/rss.xml', lang)
  const siteUrl = ORIGIN + localizePath('/news/', lang)
  const channelTitle = `${brand} — ${tx(lang, 'News & Guides', '新闻与选型指南')}`
  const channelDesc = tx(
    lang,
    'Selection guides, maintenance notes and buying advice for filtration products.',
    '滤清器选型指南、运维要点与采购经验。',
  )
  const sorted = [...posts].sort((a, b) => (a.date < b.date ? 1 : -1))
  const lastBuild = sorted[0] ? toRfc822(sorted[0].updated ?? sorted[0].date) : new Date().toUTCString()

  const items = sorted
    .map((post) => {
      const url = ORIGIN + localizePath(`/news/${post.slug}/`, lang)
      const title = pick(lang, post.title)
      const summary = pick(lang, post.summary)
      const category = post.category ? pick(lang, post.category) : ''
      return [
        '    <item>',
        `      <title>${esc(title)}</title>`,
        `      <link>${url}</link>`,
        `      <guid isPermaLink="true">${url}</guid>`,
        `      <pubDate>${toRfc822(post.date)}</pubDate>`,
        `      <description>${esc(summary)}</description>`,
        category ? `      <category>${esc(category)}</category>` : '',
        '    </item>',
      ]
        .filter(Boolean)
        .join('\n')
    })
    .join('\n')

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${esc(channelTitle)}</title>`,
    `    <link>${siteUrl}</link>`,
    `    <description>${esc(channelDesc)}</description>`,
    `    <language>${langMeta[lang]?.htmlLang ?? lang}</language>`,
    `    <lastBuildDate>${lastBuild}</lastBuildDate>`,
    `    <atom:link href="${feedUrl}" rel="self" type="application/rss+xml" />`,
    items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n')
}
