/** 新闻 RSS（其他语言） /<lang>/rss.xml */
import type { APIRoute } from 'astro'
import { news } from '../../data/content.mjs'
import { newsFeed } from '../../lib/rss.mjs'
import { PREFIXED_LANGS } from '../../i18n/index.mjs'

export function getStaticPaths() {
  return PREFIXED_LANGS.map((lang) => ({ params: { lang } }))
}

export const GET: APIRoute = ({ params }) =>
  new Response(newsFeed(String(params.lang), news), {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  })
