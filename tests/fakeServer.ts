import { vi } from 'vitest'

// A tiny stand-in for the backend: each test lists the replies it expects, in order,
// and can read back exactly what the client sent (method, path, headers, body).
export interface Sent { method: string, path: string, query: URLSearchParams, headers: Record<string, string>, body: Record<string, unknown> | null }
type Handler = (req: Sent) => { status?: number, body?: unknown, headers?: Record<string, string> } | undefined

export const BASE = 'https://api.test/api'

// An unsigned JWT that expires `minutes` from the (fake) clock's now
export function jwt(minutes = 15, extra: object = {}) {
  const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '')
  return `${b64({ alg: 'HS256' })}.${b64({ sub: 'u1', exp: Math.floor(Date.now() / 1000) + minutes * 60, ...extra })}.sig`
}

export const wrap = (data: unknown, statusCode = 200) => ({ statusCode, message: 'OK', data })
export const problem = (status: number, detail: string) => ({
  type: 'https://pocketly.ph/errors/x', title: 'Error', status, statusCode: status, detail, message: detail
})

export function fakeServer(handler: Handler) {
  const sent: Sent[] = []
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input))
    const req: Sent = {
      method: init?.method ?? 'GET',
      path: url.pathname.replace(/^\/api/, ''),
      query: url.searchParams,
      headers: (init?.headers ?? {}) as Record<string, string>,
      body: init?.body ? JSON.parse(String(init.body)) : null
    }
    sent.push(req)
    const reply = handler(req) ?? { status: 404, body: problem(404, `No route ${req.method} ${req.path}`) }
    return new Response(reply.body === undefined ? null : JSON.stringify(reply.body), {
      status: reply.status ?? 200,
      headers: { 'Content-Type': 'application/json', ...reply.headers }
    })
  })
  return { fetch: fetch as unknown as typeof globalThis.fetch, sent }
}

export function memoryStorage() {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    map: m
  }
}
