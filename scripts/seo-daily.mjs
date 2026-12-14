#!/usr/bin/env node
/**
 * 每日 SEO 例行检查 / daily SEO digest
 * ---------------------------------------------------------------------------
 * 一条命令看清「今天该做什么」：线上是否健康、百度还有没有额度、
 * 哪些动作必须人工去后台点。不消耗任何提交配额。
 *
 * 用法：pnpm seo:daily
 */

import { readFileSync, existsSync } from 'node:fs'
import process from 'node:process'
import siteConfig from '../site.config.mjs'

const ORIGIN = siteConfig.url.replace(/\/+$/, '')
const KEY = siteConfig.indexing?.indexNowKey
const results = []
const add = (ok, name, detail) => results.push({ ok, name, detail })

async function get(url, timeout = 20000) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeout)
  try {
    const res = await fetch(url, { signal: ctrl.signal })
    const text = await res.text()
    return { status: res.status, text }
  } finally {
    clearTimeout(timer)
  }
}

console.log(`每日检查 · ${ORIGIN} · ${new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}\n${'─'.repeat(60)}`)

/* 线上健康 */
try {
  const r = await get(`${ORIGIN}/robots.txt`)
  const hasIndex = r.text.includes('sitemap-index.xml')
  const hasImage = r.text.includes('image-sitemap.xml')
  add(r.status === 200 && hasIndex && hasImage, 'robots.txt', `HTTP ${r.status} · index ${hasIndex ? '✓' : '✗'} · image ${hasImage ? '✓' : '✗'}`)
} catch (e) {
  add(false, 'robots.txt', e.message)
}

for (const [label, p] of [
  ['sitemap-index', '/sitemap-index.xml'],
  ['image-sitemap', '/image-sitemap.xml'],
  ['rss', '/rss.xml'],
]) {
  try {
    const r = await get(`${ORIGIN}${p}`, 40000)
    const size = r.text.length > 1024 ? `${(r.text.length / 1024).toFixed(0)} KB` : `${r.text.length} 字节`
    add(r.status === 200 && r.text.length > 100, label, `HTTP ${r.status} · ${size}`)
  } catch (e) {
    add(false, label, e.message)
  }
}

if (KEY) {
  try {
    const r = await get(`${ORIGIN}/${KEY}.txt`)
    add(r.status === 200 && r.text.trim() === KEY, 'IndexNow key', `HTTP ${r.status}`)
  } catch (e) {
    add(false, 'IndexNow key', e.message)
  }
}

/* 本地推送记录 */
const readLog = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null)
const indexnow = readLog('.seo/indexnow-log.json')
const baidu = readLog('.seo/baidu-log.json')

console.log('')
for (const r of results) {
  console.log(`${r.ok ? '✅' : '❌'} ${r.name.padEnd(16)} ${r.detail}`)
}

console.log(`\n${'─'.repeat(60)}`)
console.log('提交状态')
console.log(`  IndexNow  已推 ${indexnow ? Object.keys(indexnow.pushed ?? {}).length.toLocaleString() : 0} 条  ${indexnow?.lastRun ? '（' + indexnow.lastRun.slice(0, 10) + '）' : ''}`)
console.log(
  `  百度      已推 ${baidu ? Object.keys(baidu.pushed ?? {}).length.toLocaleString() : 0} 条  上次剩余额度 ${
    baidu?.remain ?? '未知'
  }`,
)

console.log('\n今天建议')
const failed = results.filter((r) => !r.ok)
if (failed.length) {
  console.log('  ❗ 先修线上问题：' + failed.map((f) => f.name).join('、'))
} else {
  console.log('  · 线上健康，无需处理')
}
console.log('  · 百度额度：跑 pnpm seo:baidu --limit=10 试一次（over quota 就明天再说）')
console.log('  · 有新增内容：pnpm build && pnpm push 后跑 pnpm seo:push --fresh')
console.log('  · 人工项：百度后台 sitemap 提交 / Bing Site Scan / GSC 网址检查（额度或网络恢复时再做）')

if (failed.length) process.exit(1)
