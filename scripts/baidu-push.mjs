#!/usr/bin/env node
/**
 * 百度主动推送 / Baidu URL submission
 * ---------------------------------------------------------------------------
 * 百度搜索资源平台 → 普通收录 → API 提交：
 *   POST http://data.zz.baidu.com/urls?site=<站点>&token=<token>
 *   body：每行一个 URL（text/plain），单次上限与每日配额由百度按站点权重下发，
 *   新站常见 10–100 条/天，返回体里的 remain 就是剩余配额。
 *
 * 用法：
 *   pnpm seo:baidu --dry             # 只看计划：会推哪些 URL、token 是否配好
 *   pnpm seo:baidu                   # 默认推 20 条（新站配额保守）
 *   pnpm seo:baidu --limit=50        # 按配额调整
 *   pnpm seo:baidu --only=news       # 只推新闻（内容更新最快的部分）
 *
 * 只推简体中文 URL：带 /en/ /ja/ /ru/ /ar/ /zh-hant/ 前缀的页面不进百度，
 * 一是百度对多语言版本收录价值低，二是白占配额。
 */

import { existsSync, readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import siteConfig from '../site.config.mjs'

const ROOT = process.cwd()
const DIST = path.join(ROOT, 'dist')
const LOG_DIR = path.join(ROOT, '.seo')
const LOG_FILE = path.join(LOG_DIR, 'baidu-log.json')

const args = process.argv.slice(2)
const has = (f) => args.includes(f)
const value = (name) => args.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? ''

const DRY = has('--dry')
const ONLY = value('only')
const LIMIT = Number(value('limit')) || 20

const ORIGIN = siteConfig.url.replace(/\/+$/, '')
const TOKEN = process.env.BAIDU_TOKEN || siteConfig.indexing?.baiduToken || ''

if (!TOKEN) {
  console.error('未配置百度 token。二选一：')
  console.error('  · site.config.mjs → indexing.baiduToken = "你的token"')
  console.error('  · 或临时：BAIDU_TOKEN=xxx pnpm seo:baidu')
  console.error('获取：百度搜索资源平台 → 普通收录 → API 提交')
  if (!DRY) process.exit(1)
}

/* ---------------------------------------------------------------- 收集 URL */

if (!existsSync(DIST)) {
  console.error('未找到 dist/，先执行 pnpm build')
  process.exit(1)
}

const files = readdirSync(DIST).filter((f) => /^sitemap(-\d+)?\.xml$/.test(f))
const all = []
for (const f of files) {
  const xml = readFileSync(path.join(DIST, f), 'utf8')
  for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) all.push(m[1].replace(/&amp;/g, '&'))
}

const LANG_PREFIX = /^\/(en|zh-hant|ja|ru|ar)(\/|$)/
let urls = all.filter((u) => !LANG_PREFIX.test(new URL(u).pathname))

if (ONLY === 'news') urls = urls.filter((u) => new URL(u).pathname.startsWith('/news/'))
if (ONLY === 'product') urls = urls.filter((u) => /^\/(p|products)\//.test(new URL(u).pathname))

/** 去重：日志里已推过的跳过（百度重复提交浪费配额） */
let log = {}
try {
  log = JSON.parse(readFileSync(LOG_FILE, 'utf8')).pushed ?? {}
} catch {
  log = {}
}
const fresh = urls.filter((u) => !log[u])
const useFresh = fresh.length >= LIMIT
const candidates = useFresh ? fresh : urls
const batch = candidates.slice(0, LIMIT)

console.log('百度主动推送计划')
console.log('─'.repeat(60))
console.log(`  站点        ${ORIGIN}`)
console.log(`  token       ${TOKEN ? TOKEN.slice(0, 6) + '…' + TOKEN.slice(-4) : '(未配置)'}`)
console.log(`  中文站 URL  ${urls.length.toLocaleString()} / 全站 ${all.length.toLocaleString()}`)
console.log(`  未推过      ${fresh.length.toLocaleString()}`)
console.log(`  本次推送    ${batch.length} 条${useFresh ? '（优先未推过的）' : '（已推过的重新排前）'}`)
if (batch.length) console.log(`  示例        ${batch.slice(0, 3).join('\n              ')}`)

if (DRY) {
  console.log('\n--dry：未发送。')
  process.exit(0)
}
if (!batch.length) {
  console.log('\n没有可推的 URL。')
  process.exit(0)
}

/* ---------------------------------------------------------------- 发送 */

const endpoint = `http://data.zz.baidu.com/urls?site=${encodeURIComponent(ORIGIN)}&token=${encodeURIComponent(TOKEN)}`
const res = await fetch(endpoint, {
  method: 'POST',
  headers: { 'Content-Type': 'text/plain' },
  body: batch.join('\n'),
})

const text = await res.text()
let json = null
try {
  json = JSON.parse(text)
} catch {
  /* 百度在 token 错误时返回纯文本 */
}

console.log(`\nHTTP ${res.status}`)
console.log(text.slice(0, 400))

if (json?.success) {
  mkdirSync(LOG_DIR, { recursive: true })
  const now = new Date().toISOString()
  for (const u of batch) log[u] = now
  writeFileSync(
    LOG_FILE,
    JSON.stringify({ lastRun: now, lastCount: json.success, remain: json.remain, pushed: log }, null, 2),
  )
  console.log(`\n成功 ${json.success} 条，今日剩余配额 ${json.remain ?? '未知'}`)
  console.log('百度收录通常 1–4 周可见；新站前几个月配额会很小，优先推新闻和重点品类页。')
} else {
  const msg = typeof json?.message === 'string' ? json.message : ''
  if (/over quota/i.test(msg) || /quota/i.test(msg)) {
    console.log('\n今日配额已用完（over quota）。')
    console.log('  · 百度的「API 提交」和「手动提交」共享每日配额，新站通常只有 10 条左右')
    console.log('  · 明天 0 点后自动恢复，届时再跑 pnpm seo:baidu --limit=10')
    console.log('  · 想在额度内多收录，优先推新闻页与品类首页，件号详情页交给 sitemap 自然抓取')
  } else if (/site init fail/i.test(msg)) {
    console.log('\n百度返回 site init fail：站点信息还在初始化，或 site 参数与平台记录不一致。')
    console.log('  · 刚验证通过的站点，等 5–30 分钟再试')
    console.log(`  · 确认 site 参数与平台完全一致：${ORIGIN}（当前脚本用的就是这个值）`)
  } else if (/not_same_site/i.test(msg)) {
    console.log('\n返回 not_same_site：提交的 URL 不属于该站点，检查是否混入了 www 或其他域名。')
  } else {
    console.log('\n推送未成功。常见原因：')
    console.log('  · token 错误或站点未验证       → 检查搜索资源平台的「API 提交」页')
    console.log('  · 超出当日配额                 → 返回 over quota，明天再推')
    console.log('  · 域名与搜索资源平台绑定不一致  → site 参数必须完全等于资源平台里的站点')
  }
  process.exit(1)
}
