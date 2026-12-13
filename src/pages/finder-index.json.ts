/**
 * 件号查询索引 / finder-index.json
 * ---------------------------------------------------------------------------
 * 供 /search/ 页面在客户端按需加载，替代原先内联在 HTML 里的 ~590 KB 数据。
 * 静态文件可被浏览器与 CDN 缓存，6 种语言共用同一份。
 */
import type { APIRoute } from 'astro'
import { finderRows } from '../data/products.mjs'

export const GET: APIRoute = () =>
  new Response(JSON.stringify(finderRows), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=86400',
    },
  })
