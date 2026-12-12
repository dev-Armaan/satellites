import { describe, expect, it } from 'vitest'
import type { Manifest } from '../worker/backup.ts'
import { dollar, ident, restoreSql } from './backup-restore.ts'

const manifest: Manifest = {
  format: 1,
  night: '2026-12-13',
  startedAt: '2026-12-13T07:37:00.000Z',
  finishedAt: '2026-12-13T07:37:09.000Z',
  tables: [
    {
      table: 'public.event_days',
      cols: [{ name: 'day', type: 'date' }, { name: 'type', type: 'text' }, { name: 'n', type: 'bigint' }],
      key: ['day', 'type'],
      cutBy: 'day',
      pieces: [{ period: '2026-12-11', rows: 2, md5: 'a'.repeat(32), object: 'pieces/public.event_days/2026-12-11.x.jsonl.gz', size: 1, stored: 1 }],
    },
    {
      table: 'public.event_hours',
      cols: [{ name: 'hour', type: 'timestamptz' }],
      key: ['hour'],
      cutBy: 'hour',
      pieces: [{ period: '2026-12-12', rows: 1, md5: 'b'.repeat(32), object: 'h', size: 1, stored: 1 }],
    },
    { table: 'public.event_maint', cols: [{ name: 'id', type: 'integer' }, { name: 'last_at', type: 'timestamptz' }], key: ['id'], cutBy: null, pieces: [{ period: null, rows: 1, md5: 'c'.repeat(32), object: 'm', size: 1, stored: 1 }] },
  ],
}
const pieces: Record<string, string> = {
  'pieces/public.event_days/2026-12-11.x.jsonl.gz': '{"day":"2026-12-11","type":"search","n":4}\n{"day":"2026-12-11","type":"x $r0$ y","n":1}',
  h: '{"hour":"2026-12-12T05:00:00+00:00"}',
  m: '{"id":1,"last_at":"2026-12-13T07:17:00+00:00"}',
}

describe('backup restore SQL', () => {
  it('upserts each piece on the key, by column name, in one transaction', () => {
    const sql = restoreSql(manifest, (o) => pieces[o])
    expect(sql.startsWith('-- Watched backup of 2026-12-13')).toBe(true)
    expect(sql).toContain('insert into "public"."event_days" ("day", "type", "n") select "day", "type", "n" from jsonb_populate_recordset(null::"public"."event_days", $r1$[')
    expect(sql).toContain('on conflict ("day", "type") do update set "n" = excluded."n";')
    expect(sql).toContain('on conflict ("hour") do nothing;')
    expect(sql.trimEnd().endsWith('commit;')).toBe(true)
    expect(sql.match(/^begin;$/gm)).toHaveLength(1)
  })

  it('checks every piece against the md5 the night recorded, cut as the backup cut it', () => {
    const sql = restoreSql(manifest, (o) => pieces[o])
    expect(sql).toContain(`where x.day = '2026-12-11'::date) <> '${'a'.repeat(32)}' then`)
    expect(sql).toContain(`where (x."hour" at time zone 'UTC')::date = '2026-12-12'::date) <> '${'b'.repeat(32)}' then`)
    expect(sql).toContain(`from "public"."event_maint" x where true) <> '${'c'.repeat(32)}' then`)
  })

  it('refuses a piece that does not have the rows its night says, and names that are not plain', () => {
    expect(() => restoreSql(manifest, (o) => (o === 'h' ? '' : pieces[o]))).toThrow('0 rows, the manifest says 1')
    expect(() => ident('public.x"; drop table y; --')).toThrow('not a plain name')
    expect(ident('overflight_private.admins')).toBe('"overflight_private"."admins"')
    expect(dollar('a $r0$ b $r1$')).toBe('$r2$a $r0$ b $r1$$r2$')
  })
})
