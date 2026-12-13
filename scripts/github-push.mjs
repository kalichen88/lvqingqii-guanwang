#!/usr/bin/env node
/**
 * GitHub 一键推送 / push with DNS workaround
 * ---------------------------------------------------------------------------
 * 本机对 github.com 的 DNS 解析被污染（返回 20.6.7.17 之类的假地址），
 * 直接 `git push` 会报 "Could not resolve host"。
 * 本脚本先做 TLS 探测挑一个当前可用的 GitHub IP，起本地 CONNECT 转发，
 * 再把 `git push` 指过去 —— TLS SNI 与证书校验仍由 git 完成，不降级安全。
 *
 * 用法：
 *   pnpm push                       # 推当前分支到 origin
 *   pnpm push -- main               # 指定分支
 *   GITHUB_IPS=140.82.113.3 pnpm push   # 手动指定候选 IP
 *
 * 全部 IP 都不通时说明链路被整体阻断，需要开代理/VPN，脚本会明确提示。
 */

import net from 'node:net'
import https from 'node:https'
import { execFileSync, spawn } from 'node:child_process'
import process from 'node:process'

/**
 * Windows 下 Node 的 spawn 解析不到 git；即使找到，`git` 常常是 .cmd 包装脚本，
 * 直接 spawn 会 EINVAL（Node 出于安全禁止无 shell 执行 .cmd）。这里优先找 git.exe，
 * 找不到就用 cmd.exe /c 包装 .cmd。
 */
const GIT = (() => {
  const lines = []
  for (const cmd of ['where.exe git', 'where.exe git.exe']) {
    try {
      const out = execFileSync('cmd.exe', ['/c', cmd], { encoding: 'utf8' })
      for (const line of out.split(/\r?\n/)) {
        const v = line.trim()
        if (v && !lines.includes(v)) lines.push(v)
      }
    } catch {
      /* 继续 */
    }
  }
  if (process.env.GIT_BIN) return { file: process.env.GIT_BIN, prefix: [] }
  const exe = lines.find((l) => /\.exe$/i.test(l))
  if (exe) return { file: exe, prefix: [] }
  const shim = lines.find((l) => /\.(cmd|bat)$/i.test(l))
  if (shim) return { file: 'cmd.exe', prefix: ['/c', shim] }
  return { file: 'git', prefix: [] }
})()

const DEFAULT_IPS = ['20.27.177.113', '4.237.22.38', '20.205.243.166', '140.82.113.3']
const IPS = (process.env.GITHUB_IPS || '').split(',').map((s) => s.trim()).filter(Boolean)
const CANDIDATES = IPS.length ? IPS : DEFAULT_IPS
const PORTS = [18899, 18900, 18901, 18902]

function probeTls(ip, timeout = 9000) {
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        host: ip,
        port: 443,
        servername: 'github.com',
        path: '/',
        method: 'HEAD',
        timeout,
        headers: { Host: 'github.com' },
      },
      (res) => {
        res.resume()
        resolve(ip)
      },
    )
    req.on('timeout', () => {
      req.destroy()
      reject(new Error(`${ip} timeout`))
    })
    req.on('error', reject)
    req.end()
  })
}

function listenOnFreePort(server, ports) {
  return new Promise((resolve, reject) => {
    let i = 0
    const tryNext = () => {
      if (i >= ports.length) return reject(new Error('没有可用端口'))
      const port = ports[i++]
      server.once('error', tryNext)
      server.listen(port, '127.0.0.1', () => {
        server.removeListener('error', tryNext)
        resolve(port)
      })
    }
    tryNext()
  })
}

const settled = await Promise.allSettled(CANDIDATES.map((ip) => probeTls(ip)))
const reachable = settled.filter((r) => r.status === 'fulfilled').map((r) => r.value)
if (!reachable.length) {
  console.error('❌ 所有 GitHub IP 的 443 都不可达。')
  console.error('   这台机器当前无法直连 GitHub，请先开代理/VPN，再用：')
  console.error('   git config --global http.proxy http://127.0.0.1:<代理端口>')
  process.exit(1)
}
const PICKED = reachable[0]
console.log(`GitHub 可用 IP：${reachable.join(', ')}`)
console.log(`使用 ${PICKED} 作为出口`)

const server = net.createServer((client) => {
  client.setNoDelay(true)
  client.once('data', (chunk) => {
    const text = chunk.toString('latin1')
    const end = text.indexOf('\r\n\r\n')
    if (!/^CONNECT\s/i.test(text) || end === -1) {
      client.end('HTTP/1.1 405 Method Not Allowed\r\n\r\n')
      return
    }
    const leftover = Buffer.from(chunk.subarray(end + 4))
    const upstream = net.connect({ host: PICKED, port: 443 })
    upstream.setNoDelay(true)
    client.write('HTTP/1.1 200 Connection Established\r\n\r\n')
    if (leftover.length) upstream.write(leftover)
    client.pipe(upstream)
    upstream.pipe(client)
    upstream.on('error', () => client.destroy())
    client.on('error', () => upstream.destroy())
    upstream.on('close', () => client.destroy())
  })
  client.on('error', () => client.destroy())
})

const port = await listenOnFreePort(server, PORTS)
console.log(`本地转发 127.0.0.1:${port} → ${PICKED}:443`)

const forwarded = process.argv.slice(2)
const gitArgs = ['-c', `http.proxy=http://127.0.0.1:${port}`, 'push', 'origin', ...(forwarded.length ? forwarded : [])]

console.log(`\n$ git ${gitArgs.join(' ')}\n`)
const code = await new Promise((resolve) => {
  const child = spawn(GIT.file, [...GIT.prefix, ...gitArgs], {
    stdio: 'inherit',
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  })
  child.on('exit', (c) => resolve(c ?? 1))
  child.on('error', (err) => {
    console.error('启动 git 失败：', err.message, '\n可用 GIT_BIN 环境变量指定 git 可执行文件路径')
    resolve(1)
  })
})

server.close()
process.exit(code === 0 ? 0 : code)
