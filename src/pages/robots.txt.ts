/**
 * robots.txt — 由 site.config.mjs 动态生成
 * ---------------------------------------------------------------------------
 * 把 indexingEnabled 设为 false 时，会输出全站禁止收录，方便上线前预览。
 * 注意：这是 Astro 的静态端点（.ts），文件内容必须是纯 TypeScript，
 * 不能带 --- 前置分隔符。
 */
import type { APIRoute } from 'astro'
import siteConfig from '../../site.config.mjs'

export const GET: APIRoute = () => {
  const origin = siteConfig.url.replace(/\/+$/, '')

  const body = siteConfig.indexingEnabled
    ? [
        '# 允许所有搜索引擎抓取',
        'User-agent: *',
        'Allow: /',
        '',
        '# 构建产物与临时路径不抓取',
        'Disallow: /api/',
        'Disallow: /thanks/',
        '# Cloudflare 的 /cdn-cgi/ 端点（邮箱混淆等）对爬虫返回 4xx，抓它只会报错',
        'Disallow: /cdn-cgi/',
        '',
        '# 带参数的搜索结果不参与收录，也不浪费抓取预算',
        'Disallow: /*?',
        '',
        `Sitemap: ${origin}/sitemap-index.xml`,
        `Sitemap: ${origin}/image-sitemap.xml`,
        '',
        '# Yandex 使用的站点主域声明',
        `Host: ${origin.replace(/^https?:\/\//, '')}`,
        '',
      ].join('\n')
    : ['# 站点尚未上线或正在调整，暂时禁止收录', 'User-agent: *', 'Disallow: /', ''].join('\n')

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
