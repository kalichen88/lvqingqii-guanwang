#!/usr/bin/env node
/**
 * SEO 审计 / SEO audit（流式、低内存）
 * ---------------------------------------------------------------------------
 * 逐个读取 dist/**\/*.html，只保留聚合结果，不把整站 HTML 留在内存里。
 *
 * 用法：
 *   node scripts/seo-audit.mjs
 *   node scripts/seo-audit.mjs --json --top=30
 */

import { readdir, readFile, mkdir, writeFile, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const ROOT = process.cwd()
const DIST = path.join(ROOT, 'dist')
const args = new Set(process.argv.slice(2))
const TOP = Number([...args].find((a) => a.startsWith('--top='))?.split('=')[1] || 12)
const WRITE_JSON = args.has('--json')

if (!existsSync(DIST)) {
  console.error('未找到 dist/，先执行 pnpm build')
  process.exit(1)
}

async function walk(dir, out = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    // 搜索引擎验证文件（如 baidu_verify_xxx.html）是纯文本标记，不是页面，跳过
    if (entry.name.startsWith('baidu_verify')) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) await walk(full, out)
    else if (entry.name.endsWith('.html')) out.push(full)
  }
  return out
}

const unescape = (s) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")

const stripTags = (s) => unescape(s.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim()
const visualLen = (s) => {
  let n = 0
  for (const ch of s) n += /[\u3000-\u9fff\uf900-\ufaff]/.test(ch) ? 2 : 1
  return n
}

const countOf = (hay, needle) => {
  let n = 0
  let i = 0
  while ((i = hay.indexOf(needle, i)) !== -1) {
    n++
    i += needle.length
  }
  return n
}

// V8 的正则 match / trim / 无命中的 replace 可能返回引用原串的 SlicedString，
// 这些标题和描述要当 Map 的键长期保存，必须复制成独立的小字符串，
// 否则整页 HTML 会被一直引用（实测 13,750 页会在 2 GB 处 OOM）。
const detach = (s) => (s ? Buffer.from(s, 'utf8').toString('utf8') : '')

const ORIGIN = 'https://isp6.com'

function analyze(file, html) {
  const rel = '/' + path.relative(DIST, file).replace(/\\/g, '/').replace(/index\.html$/, '').replace(/\.html$/, '')
  const urlPath = rel === '/' ? '/' : rel.endsWith('/') ? rel : rel + '/'

  const title = detach(stripTags(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? ''))
  const desc = detach(unescape(html.match(/<meta[^>]+name="description"[^>]*content="([^"]*)"/i)?.[1] ?? ''))
  const canonical = detach(html.match(/<link[^>]+rel="canonical"[^>]*href="([^"]+)"/i)?.[1] ?? '')
  const robots = detach(html.match(/<meta[^>]+name="robots"[^>]*content="([^"]*)"/i)?.[1] ?? '')
  const noindex = robots.includes('noindex')

  let h1 = 0
  let i = 0
  while ((i = html.indexOf('<h1', i)) !== -1) {
    h1++
    i += 3
  }

  let hreflang = 0
  i = 0
  while ((i = html.indexOf('rel="alternate"', i)) !== -1) {
    if (html.slice(i, i + 420).includes('hreflang=')) hreflang++
    i += 14
  }

  const imgs = countOf(html, '<img')
  let imgNoAlt = 0
  i = 0
  while ((i = html.indexOf('<img', i)) !== -1) {
    const tag = html.slice(i, html.indexOf('>', i) + 1)
    if (!/\salt=/.test(tag)) imgNoAlt++
    i += 4
  }

  const ldTypes = []
  const ldRe = /<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi
  let m
  while ((m = ldRe.exec(html))) {
    try {
      const v = JSON.parse(m[1])
      for (const o of Array.isArray(v) ? v : [v]) if (o?.['@type']) ldTypes.push(detach(String(o['@type'])))
    } catch {
      ldTypes.push('INVALID_JSON')
    }
  }

  const links = new Set()
  i = 0
  while ((i = html.indexOf('href="/', i)) !== -1) {
    let j = i + 6
    let s = ''
    while (j < html.length && j - i < 160) {
      const ch = html[j]
      if (ch === '"') break
      s += ch
      j++
    }
    links.add(s)
    i = j
  }

  return {
    file: path.relative(DIST, file).replace(/\\/g, '/'),
    urlPath,
    title,
    desc,
    canonical,
    noindex,
    h1,
    hreflang,
    imgs,
    imgNoAlt,
    ldTypes,
    internalLinks: links.size,
    bytes: Buffer.byteLength(html, 'utf8'),
  }
}

const files = await walk(DIST)

const titleMap = new Map() // title -> { count, sample }
const descMap = new Map()
const issues = {
  missingTitle: [],
  titleTooLong: [],
  titleTooShort: [],
  missingDesc: [],
  descTooLong: [],
  descTooShort: [],
  noHreflang: [],
  badH1: [],
  imgsNoAlt: [],
  noLd: [],
  invalidLd: [],
  thin: [],
  heavy: [],
  canonicalMismatch: [],
}

const pageTypes = {}
const ldCount = {}
let noindexPages = 0
let totalBytes = 0
let count = 0

for (const file of files) {
  const html = await readFile(file, 'utf8')
  const p = analyze(file, html)
  count++
  if (count % 1000 === 0) console.error(`[mem] ${count} 页  heap=${Math.round(process.memoryUsage().heapUsed / 1048576)}MB`)
  totalBytes += p.bytes

  const key =
    p.urlPath === '/'
      ? 'home'
      : p.urlPath.includes('/p/')
        ? 'product'
        : p.urlPath.includes('/products/')
          ? 'product-index'
          : p.urlPath.includes('/applications/')
            ? 'application'
            : p.urlPath.includes('/news/')
              ? 'news'
              : p.urlPath.includes('/search/')
                ? 'search'
                : 'static'
  pageTypes[key] = (pageTypes[key] ?? 0) + 1
  if (p.noindex) noindexPages++
  for (const t of p.ldTypes) ldCount[t] = (ldCount[t] ?? 0) + 1

  if (p.title) {
    const e = titleMap.get(p.title) ?? { count: 0, sample: p.file }
    e.count++
    titleMap.set(p.title, e)
  }
  if (p.desc) {
    const e = descMap.get(p.desc) ?? { count: 0, sample: p.file }
    e.count++
    descMap.set(p.desc, e)
  }

  if (!p.title) issues.missingTitle.push(p.file)
  if (visualLen(p.title) > 120) issues.titleTooLong.push(`${visualLen(p.title)}  ${p.file}`)
  if (p.title && visualLen(p.title) < 12) issues.titleTooShort.push(`${visualLen(p.title)}  ${p.file}`)
  if (!p.desc) issues.missingDesc.push(p.file)
  if (visualLen(p.desc) > 320) issues.descTooLong.push(`${visualLen(p.desc)}  ${p.file}`)
  if (p.desc && visualLen(p.desc) < 40) issues.descTooShort.push(`${visualLen(p.desc)}  ${p.file}`)
  if (p.hreflang === 0 && !p.noindex) issues.noHreflang.push(p.file)
  if (p.h1 !== 1) issues.badH1.push(`${p.h1}  ${p.file}`)
  if (p.imgNoAlt) issues.imgsNoAlt.push(`${p.imgNoAlt}/${p.imgs}  ${p.file}`)
  if (p.ldTypes.length === 0) issues.noLd.push(p.file)
  if (p.ldTypes.includes('INVALID_JSON')) issues.invalidLd.push(p.file)
  if (p.internalLinks < 8) issues.thin.push(`${p.internalLinks}  ${p.file}`)
  if (p.bytes > 400 * 1024) issues.heavy.push(`${Math.round(p.bytes / 1024)}KB  ${p.file}`)
  if (!p.noindex && p.canonical !== ORIGIN + p.urlPath)
    issues.canonicalMismatch.push(`${p.file}\n      got ${p.canonical}\n      exp ${ORIGIN + p.urlPath}`)
}

const dupTitle = [...titleMap.entries()].filter(([, v]) => v.count > 1).sort((a, b) => b[1].count - a[1].count)
const dupDesc = [...descMap.entries()].filter(([, v]) => v.count > 1).sort((a, b) => b[1].count - a[1].count)

const line = (k, v) => console.log(`  ${String(k).padEnd(24)} ${v}`)
const list = (name, arr) => {
  if (!arr.length) return
  console.log(`\n■ ${name} (${arr.length})`)
  for (const x of arr.slice(0, TOP)) console.log('   ' + x)
}

console.log('SEO 审计 / dist 产物')
console.log('='.repeat(64))
line('HTML 页面', count)
line('HTML 总体积', `${(totalBytes / 1024 / 1024).toFixed(1)} MB（均 ${Math.round(totalBytes / count / 1024)} KB）`)
line('页面类型', JSON.stringify(pageTypes))
line('noindex 页', noindexPages)
line('标题缺失', issues.missingTitle.length)
line('标题过长', issues.titleTooLong.length)
line('标题过短', issues.titleTooShort.length)
line('标题重复组', `${dupTitle.length} 组 / ${dupTitle.reduce((n, [, v]) => n + v.count, 0)} 页`)
line('描述缺失', issues.missingDesc.length)
line('描述过长', issues.descTooLong.length)
line('描述过短', issues.descTooShort.length)
line('描述重复组', `${dupDesc.length} 组 / ${dupDesc.reduce((n, [, v]) => n + v.count, 0)} 页`)
line('canonical 不一致', issues.canonicalMismatch.length)
line('缺 hreflang', issues.noHreflang.length)
line('H1 不为 1', issues.badH1.length)
line('图片缺 alt 页', issues.imgsNoAlt.length)
line('缺结构化数据', issues.noLd.length)
line('JSON-LD 解析失败', issues.invalidLd.length)
line('内链 < 8', issues.thin.length)
line('HTML > 400KB', issues.heavy.length)

list('标题重复 TOP', dupTitle.map(([t, v]) => `×${v.count}  ${t.slice(0, 70)}   e.g. ${v.sample}`))
list('描述重复 TOP', dupDesc.map(([d, v]) => `×${v.count}  ${d.slice(0, 64)}   e.g. ${v.sample}`))
list('canonical 不一致', issues.canonicalMismatch)
list('H1 不为 1', issues.badH1)
list('图片缺 alt', issues.imgsNoAlt)
list('缺结构化数据', issues.noLd)
list('内链 < 8', issues.thin)
list('HTML > 400KB', issues.heavy)
list('描述过短', issues.descTooShort)

console.log('\n结构化数据类型')
for (const [t, n] of Object.entries(ldCount).sort((a, b) => b[1] - a[1])) line(t, n)

if (WRITE_JSON) {
  await mkdir(path.join(ROOT, '.seo'), { recursive: true })
  await writeFile(
    path.join(ROOT, '.seo', 'audit.json'),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        pages: count,
        totalHtmlMB: +(totalBytes / 1024 / 1024).toFixed(1),
        pageTypes,
        noindexPages,
        ldCount,
        dupTitle: dupTitle.slice(0, 200),
        dupDesc: dupDesc.slice(0, 200),
        issues,
      },
      null,
      2,
    ),
  )
  console.log('\n明细已写入 .seo/audit.json')
}
