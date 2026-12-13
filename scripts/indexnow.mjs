#!/usr/bin/env node
/**
 * IndexNow 批量推送 / IndexNow URL submission
 * ---------------------------------------------------------------------------
 * 一次 POST 最多 10,000 条 URL；Bing、Yandex、Seznam、Naver 共用 api.indexnow.org
 * 入口，Google 不参与（Google 只认 sitemap + 内链 + URL 检查里的单条请求）。
 *
 * 用法：
 *   pnpm seo:push --check          # 只验证线上 key 文件是否生效（不推送）
 *   pnpm seo:push --dry            # 打印计划：总 URL 数、分批、示例
 *   pnpm seo:push                  # 全量推送（首次上线用）
 *   pnpm seo:push --fresh          # 只推上次没推过的 URL（日常更新用）
 *   pnpm seo:push --limit=5000     # 限制条数，先小批量试水
 *   pnpm seo:push --only=news      # 只推某类：news | product | page
 *
 * 说明：
 *   · 推送记录写进 .seo/indexnow-log.json，--fresh 用它做去重
 *   · 不要每天全量重复推同一批 URL，搜索引擎会把它当噪音
 *   · 403 = key 文件没上线或内容不匹配；422 = URL 与 host 不符（多半是 SITE_URL 与环境不一致）
 */

import { existsSync, readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import siteConfig from '../site.config.mjs'

const ROOT = process.cwd()
const DIST = path.join(ROOT, 'dist')
const LOG_DIR = path.join(ROOT, '.seo')
const LOG_FILE = path.join(LOG_DIR, 'indexnow-log.json')
const BATCH = 10_000

const args = process.argv.slice(2)
const has = (flag) => args.includes(flag)
const value = (name) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`))
  return hit ? hit.split('=')[1] : ''
}

const DRY = has('--dry')
const CHECK = has('--check')
const FRESH = has('--fresh')
const LIMIT = Number(value('limit')) || 0
const ONLY = value('only')

const { indexNowKey: KEY, indexNowEndpoint: ENDPOINT } = siteConfig.indexing ?? {}
const ORIGIN = siteConfig.url.replace(/\/+$/, '')
const HOST = new URL(ORIGIN).host
const KEY_LOCATION = `${ORIGIN}/${KEY}.txt`

if (!KEY || !/^[0-9a-f]{8,128}$/i.test(KEY)) {
  console.error('site.config.mjs → indexing.indexNowKey 未配置。先执行：pnpm seo:key')
  process.exit(1)
}

/* ---------------------------------------------------------------- 收集 URL */

function readSitemaps() {
  if (!existsSync(DIST)) {
    console.error('未找到 dist/，先执行 pnpm build')
    process.exit(1)
  }
  const files = readdirSync(DIST).filter((f) => /^sitemap(-\d+)?\.xml$/.test(f))
  const urls = []
  for (const f of files) {
    const xml = readFileSync(path.join(DIST, f), 'utf8')
    for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) urls.push(m[1].replace(/&amp;/g, '&'))
  }
  return { files, urls }
}

const { files: sitemapFiles, urls: allUrls } = readSitemaps()

/** 按路径分类，便于 --only 精准推送 */
function classify(url) {
  const p = new URL(url).pathname
  if (p.includes('/news/')) return 'news'
  if (p.includes('/p/') || p.includes('/products/')) return 'product'
  return 'page'
}

let urls = allUrls
if (ONLY) urls = urls.filter((u) => classify(u) === ONLY)

/** --fresh：排除日志里已经成功推过的 URL */
function readLog() {
  try {
    return JSON.parse(readFileSync(LOG_FILE, 'utf8'))
  } catch {
    return { pushed: {} }
  }
}
const log = readLog()
if (FRESH) {
  const pushedAt = log.pushed ?? {}
  urls = urls.filter((u) => !pushedAt[u])
}

if (LIMIT > 0) urls = urls.slice(0, LIMIT)

const batches = []
for (let i = 0; i < urls.length; i += BATCH) batches.push(urls.slice(i, i + BATCH))

console.log('IndexNow 推送计划')
console.log('─'.repeat(60))
console.log(`  sitemap 分片   ${sitemapFiles.join(', ') || '(无)'}`)
console.log(`  站点 host      ${HOST}`)
console.log(`  keyLocation    ${KEY_LOCATION}`)
console.log(`  URL 总数       ${allUrls.length.toLocaleString()}`)
console.log(`  本次待推       ${urls.length.toLocaleString()}（${batches.length} 批）`)
if (ONLY) console.log(`  过滤条件       --only=${ONLY}`)
if (FRESH) console.log(`  去重           已推过 ${Object.keys(log.pushed ?? {}).length.toLocaleString()} 条，本次只推新增/变更`)
if (urls.length) console.log(`  示例           ${urls.slice(0, 3).join('\n                 ')}`)

if (!urls.length) {
  console.log('\n没有需要推送的 URL。')
  process.exit(0)
}

/* ---------------------------------------------------------------- 校验 key */

async function verifyKey() {
  process.stdout.write(`\n校验 keyLocation … `)
  try {
    const res = await fetch(KEY_LOCATION, { headers: { 'Cache-Control': 'no-cache' } })
    const text = (await res.text()).trim()
    if (res.ok && text === KEY) {
      console.log('通过')
      return true
    }
    console.log(`失败（HTTP ${res.status}，返回 ${JSON.stringify(text.slice(0, 40))}）`)
    console.log('\n线上还没有这个 key 文件，或内容不是 key 本身。先部署：')
    console.log('  git add public site.config.mjs && git commit -m "seo: IndexNow key" && git push')
    console.log(`  部署完成后访问 ${KEY_LOCATION} 应直接看到 ${KEY}`)
    return false
  } catch (err) {
    console.log(`请求失败：${err instanceof Error ? err.message : err}`)
    return false
  }
}

/* ---------------------------------------------------------------- 发送 */

async function sendBatch(batch, index) {
  const body = { host: HOST, key: KEY, keyLocation: KEY_LOCATION, urlList: batch }
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(body),
  })
  const hint = {
    200: '成功',
    202: '已受理（key 待校验）',
    400: '请求格式错误',
    403: 'key 校验失败：keyLocation 打不开或内容不匹配',
    422: 'URL 与 host 不符：检查 SITE_URL 是否与实际域名一致',
    429: '推送过于频繁，明天再试',
  }[res.status]
  console.log(`  第 ${index + 1}/${batches.length} 批  ${batch.length} 条 → HTTP ${res.status} ${hint ?? ''}`)
  return res.status
}

async function main() {
  if (CHECK) {
    const ok = await verifyKey()
    process.exit(ok ? 0 : 2)
  }
  if (DRY) {
    console.log('\n--dry：只显示计划，不发送。去掉 --dry 即真正推送。')
    return
  }

  if (!(await verifyKey())) process.exit(2)

  const statuses = []
  for (let i = 0; i < batches.length; i++) {
    statuses.push(await sendBatch(batches[i], i))
    if (i < batches.length - 1) await new Promise((r) => setTimeout(r, 1200)) // 温和一点
  }

  const ok = statuses.every((s) => s === 200 || s === 202)
  if (ok) {
    mkdirSync(LOG_DIR, { recursive: true })
    const prev = readLog()
    const pushedAt = { ...(prev.pushed ?? {}) }
    const now = new Date().toISOString()
    for (const u of urls) pushedAt[u] = now
    writeFileSync(
      LOG_FILE,
      JSON.stringify(
        { lastRun: now, lastCount: urls.length, totalPushed: Object.keys(pushedAt).length, pushed: pushedAt },
        null,
        2,
      ),
    )
    console.log(`\n完成：${urls.length.toLocaleString()} 条已提交（记录写入 .seo/indexnow-log.json）`)
    console.log('Bing / Yandex 通常 24–72 小时内体现；不必当天反复重推。')
  } else {
    console.log('\n有批次失败，未写去重日志。排查上面的状态码后重试同一批是安全的。')
    process.exit(1)
  }
}

await main()
