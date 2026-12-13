#!/usr/bin/env node
/**
 * 生成 IndexNow key / Generate IndexNow key
 * ---------------------------------------------------------------------------
 * IndexNow 要求：站点根目录能访问 https://<域名>/<key>.txt，文件内容就是 key。
 * 本脚本做三件事：
 *   1. 生成（或沿用 INDEXNOW_KEY 环境变量）一个 32 位十六进制 key
 *   2. 写入 public/<key>.txt（构建时会复制到 dist 根目录）
 *   3. 回填 site.config.mjs → indexing.indexNowKey，并删掉旧的 key 文件
 *
 * 用法：
 *   pnpm seo:key                      # 生成新 key
 *   INDEXNOW_KEY=abcd1234 pnpm seo:key  # 指定 key（迁移或换绑 CDN 时用）
 *
 * 注意：key 不是密钥，是公开校验串；泄露无风险，但换 key 后必须重新部署。
 */

import { randomBytes } from 'node:crypto'
import { readFileSync, writeFileSync, readdirSync, unlinkSync, existsSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const ROOT = process.cwd()
const PUBLIC = path.join(ROOT, 'public')
const CONFIG = path.join(ROOT, 'site.config.mjs')

/** 旧 key 文件特征：public 根目录下 32 位十六进制 + .txt */
const OLD_KEY_FILE = /^[0-9a-f]{32}\.txt$/

const key = String(process.env.INDEXNOW_KEY || randomBytes(16).toString('hex')).toLowerCase()

if (!/^[0-9a-f]{8,128}$/.test(key)) {
  console.error(`key 必须是 8–128 位十六进制字符，当前值：${key}`)
  process.exit(1)
}

/* 1. 清理旧 key 文件 */
const removed = []
for (const name of readdirSync(PUBLIC)) {
  if (OLD_KEY_FILE.test(name)) {
    unlinkSync(path.join(PUBLIC, name))
    removed.push(name)
  }
}

/* 2. 写新 key 文件 */
const keyFile = path.join(PUBLIC, `${key}.txt`)
writeFileSync(keyFile, key, 'utf8')

/* 3. 回填 site.config.mjs */
if (!existsSync(CONFIG)) {
  console.error('找不到 site.config.mjs')
  process.exit(1)
}
const cfg = readFileSync(CONFIG, 'utf8')
const nextCfg = cfg.replace(/indexNowKey:\s*'[^']*'/, `indexNowKey: '${key}'`)
if (nextCfg === cfg && !cfg.includes(key)) {
  console.warn('⚠️  site.config.mjs 里没有匹配到 indexNowKey 字段，请手动填写：' + key)
} else {
  writeFileSync(CONFIG, nextCfg, 'utf8')
}

const siteUrl = /url:\s*[\s\S]*?'(https?:\/\/[^']+)'/.exec(cfg)?.[1] ?? 'https://你的域名'

console.log('IndexNow key 已生成')
console.log(`  key          ${key}`)
console.log(`  key 文件     public/${key}.txt`)
if (removed.length) console.log(`  已删除旧文件 ${removed.join(', ')}`)
console.log(`  keyLocation  ${siteUrl.replace(/\/+$/, '')}/${key}.txt`)
console.log('\n下一步：')
console.log('  1) git add public/ site.config.mjs && git commit && git push  →  等部署完成')
console.log(`  2) curl -s ${siteUrl.replace(/\/+$/, '')}/${key}.txt   # 应返回上面这串 key`)
console.log('  3) pnpm seo:push --check   → pnpm seo:push（分批推送 sitemap 全部 URL）')
