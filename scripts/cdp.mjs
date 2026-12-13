#!/usr/bin/env node
/**
 * 极简 CDP 浏览器控制 / Chrome DevTools Protocol helper
 * ---------------------------------------------------------------------------
 * 用于在可见的 Chrome 窗口里做「人机协作」：人负责登录，脚本负责点击与填表。
 * 前提：Chrome 以 --remote-debugging-port=9222 启动（见 pnpm browser）。
 *
 * 用法：
 *   node scripts/cdp.mjs pages
 *   node scripts/cdp.mjs url
 *   node scripts/cdp.mjs text
 *   node scripts/cdp.mjs open https://example.com
 *   node scripts/cdp.mjs eval --file=.seo/js/foo.js
 *   node scripts/cdp.mjs eval "document.title"
 *   node scripts/cdp.mjs click --text="继续"
 *   node scripts/cdp.mjs click --sel="#submit"
 *   node scripts/cdp.mjs type --sel="input[name=q]" --value="hello"
 *   node scripts/cdp.mjs wait --text="验证" --timeout=30000
 *   node scripts/cdp.mjs shot --out=.shots/step1.png
 */

import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import process from 'node:process'

const PORT = Number(process.env.CDP_PORT || 9222)
const argv = process.argv.slice(2)
const cmd = argv[0]

const opt = (name) => {
  const hit = argv.find((a) => a.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : ''
}
const flag = (name) => argv.includes(`--${name}`)

async function listTargets() {
  const res = await fetch(`http://127.0.0.1:${PORT}/json`)
  if (!res.ok) throw new Error(`CDP 不可用（HTTP ${res.status}）`)
  return res.json()
}

class CDP {
  constructor(wsUrl) {
    this.wsUrl = wsUrl
    this.id = 0
    this.pending = new Map()
  }
  async connect() {
    this.ws = new WebSocket(this.wsUrl)
    this.ws.onmessage = (e) => {
      const msg = JSON.parse(typeof e.data === 'string' ? e.data : e.data.toString())
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id)
        this.pending.delete(msg.id)
        if (msg.error) reject(new Error(JSON.stringify(msg.error)))
        else resolve(msg.result)
      }
    }
    await new Promise((resolve, reject) => {
      this.ws.onopen = resolve
      this.ws.onerror = () => reject(new Error('WebSocket 连接失败'))
    })
  }
  send(method, params = {}) {
    const id = ++this.id
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      this.ws.send(JSON.stringify({ id, method, params }))
      setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id)
          reject(new Error(`${method} 超时`))
        }
      }, 30000)
    })
  }
  close() {
    try {
      this.ws.close()
    } catch {
      /* ignore */
    }
  }
}

async function activePage() {
  const targets = await listTargets()
  const pages = targets.filter((t) => t.type === 'page')
  if (!pages.length) throw new Error('没有打开的页面')
  const hint = opt('target')
  if (hint) {
    const hit = pages.find((p) => p.url.includes(hint) || p.id.startsWith(hint))
    if (!hit) throw new Error(`找不到匹配 "${hint}" 的标签页`)
    return hit
  }
  return pages[pages.length - 1]
}

async function withPage(fn) {
  const target = await activePage()
  const cdp = new CDP(target.webSocketDebuggerUrl)
  await cdp.connect()
  try {
    return await fn(cdp, target)
  } finally {
    cdp.close()
  }
}

const evaluate = (cdp, expression) =>
  cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }).then((r) => {
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'JS 执行异常')
    return r.result?.value
  })

/** 通用的「找元素」表达式：CSS 选择器优先，否则按可见文本模糊匹配 */
const finderExpr = (sel, text) => `(() => {
  ${sel ? `const bySel = document.querySelector(${JSON.stringify(sel)}); if (bySel) return bySel;` : ''}
  const t = ${JSON.stringify(text)};
  if (!t) return null;
  const nodes = [...document.querySelectorAll('a,button,[role="button"],input[type="submit"],input[type="button"],[role="tab"],[role="menuitem"],label,li')];
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const exact = nodes.find((e) => vis(e) && (e.innerText || e.value || '').trim() === t);
  if (exact) return exact;
  const loose = nodes.find((e) => vis(e) && (e.innerText || e.value || '').trim().includes(t));
  return loose || null;
})()`

switch (cmd) {
  case 'pages': {
    const targets = await listTargets()
    for (const t of targets.filter((x) => x.type === 'page')) {
      console.log(`${t.id.slice(0, 8)}  ${t.url.slice(0, 110)}`)
    }
    break
  }
  case 'url': {
    await withPage(async (cdp) => {
      const info = await evaluate(cdp, 'JSON.stringify({url: location.href, title: document.title})')
      console.log(info)
    })
    break
  }
  case 'open': {
    const url = argv.slice(1).find((a) => !a.startsWith('--')) || opt('url')
    if (!url) throw new Error('用法：open <url> [--target=...]')
    await withPage(async (cdp) => {
      await cdp.send('Page.navigate', { url })
      await new Promise((r) => setTimeout(r, 2500))
      const info = await evaluate(cdp, 'JSON.stringify({url: location.href, title: document.title})')
      console.log(info)
    })
    break
  }
  case 'text': {
    const limit = Number(opt('limit') || 3000)
    await withPage(async (cdp) => {
      const txt = await evaluate(cdp, `document.body ? document.body.innerText.replace(/\\n{3,}/g,'\\n\\n').slice(0, ${limit}) : ''`)
      console.log(txt)
    })
    break
  }
  case 'html': {
    const sel = opt('sel')
    const limit = Number(opt('limit') || 4000)
    await withPage(async (cdp) => {
      const html = await evaluate(cdp, `(${JSON.stringify(sel)} ? document.querySelector(${JSON.stringify(sel)}) : document.body).outerHTML.slice(0, ${limit})`)
      console.log(html)
    })
    break
  }
  case 'eval': {
    const file = opt('file')
    const expr = file ? await readFile(file, 'utf8') : argv[1]
    if (!expr) throw new Error('用法：eval "<js>" 或 eval --file=path')
    await withPage(async (cdp) => {
      const out = await evaluate(cdp, expr)
      console.log(typeof out === 'string' ? out : JSON.stringify(out, null, 2))
    })
    break
  }
  case 'click': {
    const sel = opt('sel')
    const text = opt('text')
    if (!sel && !text) throw new Error('用法：click --sel=... 或 --text=...')
    await withPage(async (cdp) => {
      const res = await evaluate(
        cdp,
        `(() => {
          const el = ${finderExpr(sel, text)};
          if (!el) return 'NOT_FOUND';
          el.scrollIntoView({block:'center'});
          el.focus && el.focus();
          el.click();
          return 'CLICKED: ' + ((el.innerText || el.value || el.getAttribute('aria-label') || el.tagName) + '').trim().slice(0, 60);
        })()`,
      )
      console.log(res)
      await new Promise((r) => setTimeout(r, 1200))
    })
    break
  }
  case 'type': {
    const sel = opt('sel')
    const value = opt('value') ?? ''
    if (!sel) throw new Error('用法：type --sel=... --value=...')
    await withPage(async (cdp) => {
      const res = await evaluate(
        cdp,
        `(() => {
          const el = document.querySelector(${JSON.stringify(sel)});
          if (!el) return 'NOT_FOUND';
          el.focus();
          el.value = ${JSON.stringify(value)};
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
          return 'TYPED';
        })()`,
      )
      console.log(res)
    })
    break
  }
  case 'wait': {
    const sel = opt('sel')
    const text = opt('text')
    const timeout = Number(opt('timeout') || 20000)
    const started = Date.now()
    await withPage(async (cdp) => {
      while (Date.now() - started < timeout) {
        const found = await evaluate(cdp, `!!(${finderExpr(sel, text)})`)
        if (found) {
          console.log('FOUND after ' + Math.round((Date.now() - started) / 1000) + 's')
          return
        }
        await new Promise((r) => setTimeout(r, 1000))
      }
      console.log('TIMEOUT')
    })
    break
  }
  case 'clickAt': {
    const x = Number(opt('x'))
    const y = Number(opt('y'))
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('用法：clickAt --x=100 --y=200')
    await withPage(async (cdp) => {
      for (const type of ['mousePressed', 'mouseReleased']) {
        await cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 })
      }
      console.log(`CLICKED ${x},${y}`)
      await new Promise((r) => setTimeout(r, 600))
    })
    break
  }
  case 'insertText': {
    const value = opt('value') ?? argv[1] ?? ''
    await withPage(async (cdp) => {
      await cdp.send('Input.insertText', { text: value })
      console.log('INSERTED ' + JSON.stringify(value))
    })
    break
  }
  case 'keys': {
    // keys --value="Control+A" 之类；这里只实现少量组合键
    const value = opt('value') || ''
    await withPage(async (cdp) => {
      const map = { Enter: 13, Backspace: 8, Tab: 9 }
      const key = value || 'Enter'
      await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key, windowsVirtualKeyCode: map[key] ?? 13 })
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key, windowsVirtualKeyCode: map[key] ?? 13 })
      console.log('KEY ' + key)
    })
    break
  }
  case 'shot': {
    const out = opt('out') || '.shots/cdp.png'
    await withPage(async (cdp) => {
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
      await mkdir(dirname(out), { recursive: true })
      await writeFile(out, Buffer.from(data, 'base64'))
      console.log('saved ' + out)
    })
    break
  }
  default:
    console.log(`cdp.mjs — 可见浏览器的人机协作控制

命令：
  pages | url | text [--limit=3000] | html [--sel=] [--limit=]
  open <url>
  eval "<js>" | eval --file=path
  click --sel="css" | click --text="按钮文字"
  type --sel="css" --value="..."
  wait --sel="css" | --text="文字" [--timeout=20000]
  shot --out=.shots/x.png

环境变量：CDP_PORT（默认 9222）`)
}
