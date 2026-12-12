/** The events relay (api/e.ts).  npx vitest run --config scripts/backend-vitest.config.ts */
import { readdirSync, readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { handleEvents, relayBody } from './e.js'
import { LOCALES } from './_lib/i18n/locales.js'

const SID = 'sid_abcdefghijklmnop'
const batch = (over: Record<string, unknown> = {}) => JSON.stringify({ sid: SID, ctx: { device: 'phone', country: 'zz' }, events: [{ type: 'view', p: { entry: 'landing' } }], ...over })

describe('relayBody', () => {
  it('wraps the batch, and the country is only ever the edge header', () => {
    expect(JSON.parse(relayBody(batch(), 'CA')!)).toEqual({ batch: { sid: SID, ctx: { device: 'phone', country: 'ca' }, events: [{ type: 'view', p: { entry: 'landing' } }] } })
    expect(JSON.parse(relayBody(batch(), null)!).batch.ctx).toEqual({ device: 'phone' })
    expect(JSON.parse(relayBody(batch(), 'XX')!).batch.ctx).toEqual({ device: 'phone' })
  })
  it('drops extra top-level keys', () => expect(JSON.parse(relayBody(batch({ ip: '1.2.3.4' }), null)!).batch).not.toHaveProperty('ip'))
  it('passes the tab\'s language on, and the database takes exactly the app\'s languages (0027, 0028)', () => {
    const body = batch({ ctx: { device: 'phone', lang: 'zh-Hant' } })
    expect(JSON.parse(relayBody(body, 'TW')!).batch.ctx).toEqual({ device: 'phone', lang: 'zh-Hant', country: 'tw' })
    // log_events stores ctx.lang only when it is one of these, letter for letter: a locale added to the app needs a migration.
    // The latest migration that defines the list is the one in force.
    const dir = new URL('../supabase/migrations/', import.meta.url)
    const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()
    const sql = files.map((f) => readFileSync(new URL(f, dir), 'utf8')).filter((t) => /v_langs\s+constant/.test(t)).at(-1)!
    const list = /v_langs\s+constant text\[\] := array\[([^\]]*)\]/.exec(sql)?.[1]
    expect(list?.split(',').map((s) => s.trim().replace(/^'|'$/g, ''))).toEqual([...LOCALES])
  })
  it('passes the browser\'s language on, and the database takes a primary language subtag, any language (0028)', () => {
    const body = batch({ ctx: { device: 'phone', lang: 'en', browser_lang: 'bn' } })
    expect(JSON.parse(relayBody(body, 'BD')!).batch.ctx).toEqual({ device: 'phone', lang: 'en', browser_lang: 'bn', country: 'bd' })
    // What the app sends (src/lib/telemetry.ts browserLanguage) is what log_events keeps: 2-3 lowercase letters.
    const dir = new URL('../supabase/migrations/', import.meta.url)
    const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()
    const sql = files.map((f) => readFileSync(new URL(f, dir), 'utf8')).filter((t) => /jmatch\(v_ctx, 'browser_lang'/.test(t)).at(-1)!
    expect(/jmatch\(v_ctx, 'browser_lang', '([^']*)', (\d+)\)/.exec(sql)?.slice(1)).toEqual(['^[a-z]{2,3}$', '3'])
  })
  it('rejects junk', () => {
    expect(relayBody('nope', null)).toBeNull()
    expect(relayBody('[]', null)).toBeNull()
    expect(relayBody(batch({ sid: 'short' }), null)).toBeNull()
    expect(relayBody(batch({ events: [] }), null)).toBeNull()
    expect(relayBody(batch({ events: Array(51).fill({ type: 'view' }) }), null)).toBeNull()
  })
})

describe('handleEvents', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })
  const req = (body: string, headers: Record<string, string> = {}, method = 'POST') =>
    new Request('https://www.watched.earth/api/e', { method, body: method === 'POST' ? body : undefined, headers: { 'content-type': 'text/plain', ...headers } })

  it('forwards to log_events with the publishable key and no IP', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co')
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test')
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)
    const res = await handleEvents(req(batch(), { 'cf-ipcountry': 'DE', 'x-forwarded-for': '1.2.3.4', 'x-real-ip': '1.2.3.4' }))
    expect(res.status).toBe(204)
    expect(fetchMock).toHaveBeenCalledOnce()
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://example.supabase.co/rest/v1/rpc/log_events')
    const headers = init.headers as Record<string, string>
    expect(headers.apikey).toBe('sb_publishable_test')
    expect(JSON.stringify(headers)).not.toContain('1.2.3.4')
    expect(String(init.body)).not.toContain('1.2.3.4')
    expect(JSON.parse(String(init.body)).batch.ctx.country).toBe('de')
  })
  it('204 without forwarding for junk or no backend; 405 for GET; 413 when too big', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    vi.stubEnv('VITE_SUPABASE_URL', '')
    expect((await handleEvents(req(batch()))).status).toBe(204)
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co')
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'k')
    expect((await handleEvents(req('nope'))).status).toBe(204)
    expect(fetchMock).not.toHaveBeenCalled()
    expect((await handleEvents(req('', {}, 'GET'))).status).toBe(405)
    expect((await handleEvents(req('x'.repeat(17000)))).status).toBe(413)
  })
  it('writes only for the production hosts (a preview or the staging copy writes nothing), with the country from cf-ipcountry', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co')
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'k')
    vi.stubEnv('PRODUCTION_HOSTS', 'www.watched.earth, watched.earth')
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)
    const staging = new Request('https://next.watched.earth/api/e', { method: 'POST', body: batch(), headers: { 'cf-ipcountry': 'CA' } })
    expect((await handleEvents(staging)).status).toBe(204)
    expect(fetchMock).not.toHaveBeenCalled()
    await handleEvents(req(batch(), { 'cf-ipcountry': 'CA' }))
    expect(fetchMock).toHaveBeenCalledOnce()
    const sent = JSON.parse(String((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body))
    expect(sent.batch.ctx.country).toBe('ca')
  })
  it('hands the batch to the buffer when there is one, and sends it straight on when the buffer cannot be reached', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co')
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'k')
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)
    const add = vi.fn(async () => true)
    expect((await handleEvents(req(batch(), { 'cf-ipcountry': 'CA' }), { add })).status).toBe(204)
    expect(fetchMock).not.toHaveBeenCalled()
    const [sid, body, events, view] = add.mock.calls[0] as unknown as [string, string, number, boolean]
    expect([sid, events, view]).toEqual([SID, 1, true])
    expect(JSON.parse(body)).toEqual(JSON.parse(relayBody(batch(), 'CA')!).batch)
    await handleEvents(req(batch({ events: [{ type: 'search', p: {} }, { type: 'search', p: {} }] })), { add })
    expect((add.mock.calls[1] as unknown as unknown[]).slice(2)).toEqual([2, false])
    // Unreachable (overloaded, or being replaced): the batch goes to log_events as before the buffer.
    const down = { add: vi.fn(async () => { throw new Error('Durable Object is overloaded') }) }
    expect((await handleEvents(req(batch()), down)).status).toBe(204)
    expect(fetchMock).toHaveBeenCalledOnce()
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toBe('https://example.supabase.co/rest/v1/rpc/log_events')
  })
  it('swallows a failing upstream', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co')
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'k')
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('down') }))
    expect((await handleEvents(req(batch()))).status).toBe(204)
  })
})
