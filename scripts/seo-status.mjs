#!/usr/bin/env node
/**
 * 提交前体检 / Pre-submission status check
 * ---------------------------------------------------------------------------
 * 在 Google / Bing / 百度点「提交」之前，先确认线上真的能让爬虫抓到东西。
 * 逐项检查并给出 ✅/❌，任何一项失败都会让提交白费。
 *
 * 用法：
 *   pnpm seo:status             # 检查线上站点
 *   pnpm seo:status --url=https://预览域名   # 检查预览/预发环境
 */

import process from 'node:process'
import siteConfig from '../site.config.mjs'

const args = process.argv.slice(2)
const ORIGIN = (args.find((a) => a.startsWith('--url='))?.slice(6) || siteConfig.url).replace(/\/+$/, '')
const KEY = siteConfig.indexing?.indexNowKey

const results = []
const add = (ok, name, detail) => results.push({ ok, name, detail })

async function get(url, { timeout = 20000 } = {}) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeout)
  try {
    const res = await fetch(url, { signal: ctrl.signal, redirect: 'follow' })
    const text = await res.text()
    return { status: res.status, text, headers: res.headers }
  } finally {
    clearTimeout(timer)
  }
}

console.log(`提交前体检：${ORIGIN}\n${'─'.repeat(64)}`)

/* 1. robots.txt */
try {
  const r = await get(`${ORIGIN}/robots.txt`)
  const ok = r.status === 200 && /User-agent:\s*\*/i.test(r.text) && /Allow:\s*\//i.test(r.text) && !/^Disallow:\s*\/\s*$/m.test(r.text)
  const sitemapLine = /Sitemap:\s*(\S+)/i.exec(r.text)?.[1] ?? '(缺)'
  add(ok, 'robots.txt 允许抓取', `HTTP ${r.status} · Sitemap ${sitemapLine}`)
} catch (e) {
  add(false, 'robots.txt 允许抓取', String(e.message))
}

/* 2. sitemap */
let sitemapUrl = `${ORIGIN}/sitemap-index.xml`
try {
  const idx = await get(sitemapUrl)
  let locs = 0
  let xhtml = 0
  let shards = 0
  if (idx.status === 200) {
    const files = [...idx.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
    shards = files.length || 1
    const targets = files.length ? files : [sitemapUrl]
    for (const f of targets.slice(0, 5)) {
      const sm = await get(f, { timeout: 40000 })
      if (sm.status === 200) {
        locs += (sm.text.match(/<loc>/g) || []).length
        xhtml += (sm.text.match(/xhtml:link/g) || []).length
      }
    }
  }
  add(
    idx.status === 200 && locs > 0,
    'sitemap 可访问且有 URL',
    `HTTP ${idx.status} · ${shards} 个分片 · ${locs.toLocaleString()} 条 · hreflang ${xhtml.toLocaleString()} 条`,
  )
} catch (e) {
  add(false, 'sitemap 可访问且有 URL', String(e.message))
}

/* 3. IndexNow key */
if (KEY) {
  try {
    const r = await get(`${ORIGIN}/${KEY}.txt`)
    const body = r.text.trim()
    add(r.status === 200 && body === KEY, 'IndexNow key 文件', `HTTP ${r.status} · ${body === KEY ? '内容匹配' : '内容不匹配'}`)
  } catch (e) {
    add(false, 'IndexNow key 文件', String(e.message))
  }
} else {
  add(false, 'IndexNow key 文件', 'site.config.mjs 未配置 indexNowKey（先跑 pnpm seo:key）')
}

/* 4. RSS */
try {
  const r = await get(`${ORIGIN}/rss.xml`)
  add(r.status === 200 && r.text.includes('<rss'), 'RSS 可访问', `HTTP ${r.status}`)
} catch (e) {
  add(false, 'RSS 可访问', String(e.message))
}

/* 5. 首页 head */
try {
  const r = await get(`${ORIGIN}/`)
  const t = r.text
  const title = /<title>([^<]*)<\/title>/.exec(t)?.[1] ?? ''
  const desc = /name="description"\s+content="([^"]*)"/.exec(t)?.[1] ?? ''
  const canonical = /rel="canonical"\s+href="([^"]+)"/.exec(t)?.[1] ?? ''
  const hreflang = (t.match(/hreflang="/g) || []).length
  const robots = /name="robots"\s+content="([^"]*)"/.exec(t)?.[1] ?? ''
  const ok = r.status === 200 && title && desc && canonical === `${ORIGIN}/` && hreflang >= 6 && !/noindex/.test(robots)
  add(ok, '首页标题/描述/canonical/hreflang', `${title.slice(0, 26)}… · hreflang ${hreflang} 个 · robots ${robots.slice(0, 18)}`)
} catch (e) {
  add(false, '首页标题/描述/canonical/hreflang', String(e.message))
}

/* 6. 抽查关键页可达性 */
const probes = ['/en/', '/products/', '/products/construction/', '/news/', '/search/', '/finder-index.json']
let bad = 0
const details = []
for (const p of probes) {
  try {
    const r = await get(`${ORIGIN}${p}`, { timeout: 20000 })
    if (r.status !== 200) bad++
    details.push(`${p} ${r.status}`)
  } catch {
    bad++
    details.push(`${p} ERR`)
  }
}
add(bad === 0, '关键路径全部 200', details.join(' · '))

/* 7. 结构化数据存在性 */
try {
  const r = await get(`${ORIGIN}/`)
  const types = [...r.text.matchAll(/"@type":"([^"]+)"/g)].map((m) => m[1])
  const uniq = [...new Set(types)]
  add(uniq.includes('Organization') && uniq.includes('WebSite'), '结构化数据', uniq.slice(0, 6).join(', '))
} catch (e) {
  add(false, '结构化数据', String(e.message))
}

/* 输出 */
console.log('')
for (const r of results) {
  console.log(`${r.ok ? '✅' : '❌'} ${r.name}`)
  console.log(`   ${r.detail}`)
}
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} 通过`)
if (failed.length) {
  console.log('\n先修下面这些再提交，否则三大引擎抓到的都是残缺状态：')
  for (const f of failed) console.log('  · ' + f.name)
  process.exit(1)
}
console.log('\n可以提交了：GSC / Bing / 百度 的 sitemap 与验证入口见 docs/seo-submit.md')
