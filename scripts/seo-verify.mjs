#!/usr/bin/env node
/**
 * 站长验证写入器 / Search engine ownership verification
 * ---------------------------------------------------------------------------
 * Google Search Console、Bing Webmaster、百度搜索资源平台都提供「HTML 标签」
 * 与「验证文件」两种方式。本脚本把这两类动作变成一条命令：
 *
 *   pnpm seo:verify --google=<meta content> --bing=<meta content> --baidu=<code>
 *   pnpm seo:verify --google-file=path\to\googleXXXX.html      # GSC 下载的文件
 *   pnpm seo:verify --bing-file=path\to\BingSiteAuth.xml
 *   pnpm seo:verify --baidu-file=<code>                        # 生成 baidu_verify_<code>.html
 *
 * 写入后需要 `pnpm build` 并部署，验证才会通过。
 */

import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const ROOT = process.cwd()
const PUBLIC = path.join(ROOT, 'public')
const CONFIG = path.join(ROOT, 'site.config.mjs')

const args = process.argv.slice(2)
const get = (name) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : ''
}
const has = (name) => args.some((a) => a === `--${name}` || a.startsWith(`--${name}=`))

const google = get('google')
const bing = get('bing')
const baidu = get('baidu')
const googleFile = get('google-file')
const bingFile = get('bing-file')
const baiduFile = get('baidu-file')

if (!google && !bing && !baidu && !googleFile && !bingFile && !baiduFile) {
  console.log(`站长验证写入器

用法：
  pnpm seo:verify --google=<GSC 的 HTML 标记 content 值>
  pnpm seo:verify --bing=<Bing 的 msvalidate.01 值>
  pnpm seo:verify --baidu=<百度验证 code>
  pnpm seo:verify --google-file=public/google<hash>.html   # 把 GSC 下载的文件放进 public/
  pnpm seo:verify --baidu-file=<code>                      # 生成 public/baidu_verify_<code>.html

三个平台在哪里取值：
  Google  : search.google.com/search-console → 添加资源 → 网址前缀 → HTML 标记
  Bing    : bing.com/webmasters → 添加站点 → 从 GSC 导入（可跳过验证）
  百度    : ziyuan.baidu.com → 站点管理 → 添加站点 → HTML 标签（或文件验证）

写入后执行 pnpm build && git push，等部署完成再用 pnpm seo:status 复查。
`)
  process.exit(0)
}

const changes = []
const errors = []

/* ---------------------------------------------------------------- meta 值 */

if (google || bing || baidu) {
  let cfg = readFileSync(CONFIG, 'utf8')
  const before = cfg

  const fill = (field, value) => {
    if (!value) return
    const re = new RegExp(`(${field}:\\s*)'[^']*'`)
    if (!re.test(cfg)) {
      errors.push(`site.config.mjs 里找不到 ${field} 字段`)
      return
    }
    cfg = cfg.replace(re, `$1'${value.replace(/'/g, "\\'")}'`)
    changes.push(`verification.${field} = ${value.slice(0, 12)}…`)
  }

  fill('google', google)
  fill('bing', bing)
  fill('baidu', baidu)

  if (cfg !== before) writeFileSync(CONFIG, cfg, 'utf8')
}

/* ---------------------------------------------------------------- 验证文件 */

function placeFile(src, note) {
  if (!existsSync(src)) {
    errors.push(`${note}：找不到文件 ${src}`)
    return
  }
  const name = path.basename(src)
  copyFileSync(src, path.join(PUBLIC, name))
  changes.push(`public/${name}（来自 ${src}）`)
}

if (googleFile) placeFile(path.resolve(ROOT, googleFile), 'Google HTML 文件')
if (bingFile) placeFile(path.resolve(ROOT, bingFile), 'Bing BingSiteAuth.xml')

if (baiduFile) {
  const code = baiduFile.trim()
  if (!/^[A-Za-z0-9_-]{4,64}$/.test(code)) {
    errors.push(`百度验证 code 格式不对：${code}`)
  } else {
    const file = path.join(PUBLIC, `baidu_verify_${code}.html`)
    writeFileSync(file, code, 'utf8')
    changes.push(`public/baidu_verify_${code}.html`)
  }
}

/* ---------------------------------------------------------------- 输出 */

if (changes.length) {
  console.log('已写入：')
  for (const c of changes) console.log('  · ' + c)
  console.log('\n下一步：pnpm build  →  git add -A && git commit -m "seo: 站长验证" && git push')
  console.log('部署完成后运行 pnpm seo:status 复查，再回各平台点「验证」。')
}
if (errors.length) {
  console.error('\n有 ' + errors.length + ' 个问题：')
  for (const e of errors) console.error('  ✗ ' + e)
  process.exit(1)
}
if (!changes.length && !errors.length) {
  console.log('没有可写入的内容（参数为空或未识别）。')
}
