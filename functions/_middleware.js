/**
 * Pages 中间件：统一主机名
 * ---------------------------------------------------------------------------
 * 正式主机名固定为 https://isp6.com（裸域）。
 * www.isp6.com 用 301 跳到裸域，保留路径与查询参数，避免两个主机同时返回
 * 200 造成重复内容，也让外链权重集中到同一个地址上。
 *
 * 为什么不用 _redirects：Cloudflare Pages 的 _redirects 不支持「按主机名重定向」
 * （官方文档：Domain-level redirects ❌），只能由中间件或 Redirect Rules 处理。
 * 中间件写在代码里，随仓库版本化，不依赖控制台人工配置。
 *
 * 静态资源（图片、CSS、JS）已在 public/_routes.json 里排除，
 * 不会走进这个 Function，不影响缓存与首字节。
 */
export async function onRequest(context) {
  const url = new URL(context.request.url)

  if (url.hostname === 'www.isp6.com') {
    return Response.redirect(`https://isp6.com${url.pathname}${url.search}`, 301)
  }

  return context.next()
}
