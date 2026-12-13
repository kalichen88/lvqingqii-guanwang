/** 新闻 RSS（简体中文） /rss.xml */
import type { APIRoute } from 'astro'
import { news } from '../data/content.mjs'
import { newsFeed } from '../lib/rss.mjs'

export const GET: APIRoute = () =>
  new Response(newsFeed('zh', news), {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  })
