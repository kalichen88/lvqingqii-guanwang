#!/usr/bin/env node
/**
 * 图片 sitemap 生成器 / image-sitemap.xml
 * ---------------------------------------------------------------------------
 * Astro 的 @astrojs/sitemap 不输出 <image:image>，而站内有 1,400+ 张产品图。
 * 这个脚本在 `astro build` 之后扫描 dist/p/*（中文产品详情页），从页面自己的
 * Product JSON-LD 里取主图，生成独立的 dist/image-sitemap.xml。
 *
 * 只声明中文产品页的图片：同一张图在 6 个语言版本里重复出现没有意义，
 * 且会让 Google 认为存在重复图片。
 *
 * 用法：
 *   node scripts/gen-image-sitemap.mjs            # 生成
 *   node scripts/gen-image-sitemap.mjs --dry      # 只看统计，不写文件
 */

import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import siteConfig from '../site.config.mjs'

const DIST = path.join(process.cwd(), 'dist')
const P_DIR = path.join(DIST, 'p')
const OUT = path.join(DIST, 'image-sitemap.xml')
const ORIGIN = siteConfig.url.replace(/\/+$/, '')
const DRY = process.argv.includes('--dry')

const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')

/** 从页面 HTML 的 JSON-LD 里找出 Product.image */
function productImage(html) {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  for (const block of blocks) {
    const raw = block[1].trim()
    if (!raw.includes('"Product"')) continue
    let data
    try {
      data = JSON.parse(raw)
    } catch {
      continue
    }
    const queue = Array.isArray(data) ? [...data] : [data]
    while (queue.length) {
      const node = queue.shift()
      if (!node || typeof node !== 'object') continue
      if (node['@type'] === 'Product') {
        const img = node.image
        if (typeof img === 'string') return img
        if (Array.isArray(img) && typeof img[0] === 'string') return img[0]
        if (img && typeof img === 'object' && typeof img.url === 'string') return img.url
        if (Array.isArray(img) && img[0] && typeof img[0].url === 'string') return img[0].url
      }
      for (const v of Object.values(node)) if (v && typeof v === 'object') queue.push(v)
    }
  }
  return null
}

if (!existsSync(P_DIR)) {
  console.error('找不到 dist/p，请先 astro build')
  process.exit(1)
}

const dirs = readdirSync(P_DIR).filter((d) => {
  try {
    return statSync(path.join(P_DIR, d)).isDirectory()
  } catch {
    return false
  }
})

const entries = []
let scanned = 0
let noImage = 0
const seen = new Set()

for (const dir of dirs) {
  const file = path.join(P_DIR, dir, 'index.html')
  if (!existsSync(file)) continue
  scanned++
  let html
  try {
    html = readFileSync(file, 'utf8')
  } catch {
    continue
  }
  const img = productImage(html)
  if (!img) {
    noImage++
    continue
  }
  const abs = /^https?:\/\//i.test(img) ? img : ORIGIN + (img.startsWith('/') ? img : '/' + img)
  if (seen.has(abs)) continue
  seen.add(abs)
  entries.push({ page: `${ORIGIN}/p/${dir}/`, image: abs, title: decodeURIComponent(dir) })
}

if (!entries.length) {
  console.error(`扫描 ${scanned} 个产品页，没有找到任何图片，未生成`)
  process.exit(1)
}

const body = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
  '        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
  ...entries.map(
    (e) =>
      `  <url>\n    <loc>${esc(e.page)}</loc>\n    <image:image>\n      <image:loc>${esc(e.image)}</image:loc>\n      <image:title>${esc(e.title)}</image:title>\n    </image:image>\n  </url>`,
  ),
  '</urlset>',
  '',
].join('\n')

console.log(`扫描产品页 ${scanned} 个 · 有图 ${entries.length} 个 · 无图 ${noImage} 个`)
console.log(`示例：${entries[0].page}  →  ${entries[0].image}`)

if (DRY) {
  console.log('（--dry，未写文件）')
} else {
  writeFileSync(OUT, body, 'utf8')
  const kb = (Buffer.byteLength(body) / 1024).toFixed(0)
  console.log(`已写入 dist/image-sitemap.xml（${entries.length} 条，${kb} KB）`)
}
