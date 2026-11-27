import test from 'node:test'
import assert from 'node:assert/strict'
import {
  apply,
  seed,
  report,
  lineFor,
  net,
  TYPES,
  presetLines,
} from './model.js'
import { documentData, wordFile } from './document.js'
import JSZip from 'jszip'

const now = '2026-11-27'
const initial = () => seed(now)
const change = (state, type, data = {}) =>
  apply(
    state,
    { type, id: state.orders[0].id, rev: state.orders[0].rev, ...data },
    now,
  )
test('issue decrements goods once, preserves stock on failure and guards stale drafts', () => {
  const s = initial(),
    o = s.orders[0],
    qty = s.products[0].stock
  const shortage = change(s, 'edit', {
    data: {
      ...o,
      lines: [lineFor(s.products[0]), lineFor(s.products[1], 999)],
    },
  })
  const before = structuredClone(shortage)
  assert.throws(() => change(shortage, 'issue'), /остаток/)
  assert.deepEqual(shortage, before)
  const issued = change(s, 'issue')
  assert.equal(issued.products[0].stock, qty - 1)
  assert.throws(() => change(issued, 'issue'), /оформлен/)
  assert.throws(
    () => apply(issued, { type: 'edit', id: o.id, rev: o.rev, data: o }),
    /изменилась/,
  )
  assert.equal(issued.moves.length, s.moves.length + 2)
})
test('discounted earnings use closing-day rates and date range; re-closing is rejected', () => {
  let s = initial(),
    o = s.orders[0]
  s = change(s, 'edit', { data: { ...o, discount: 5 } })
  s = change(s, 'issue')
  s = apply(s, { type: 'rate', staff: o.staff, flat: 701, rate: 2.5 }, now)
  s = change(s, 'finish')
  assert.equal(s.orders[0].pay.bonus, Math.round(net(o.lines, 5) * 2.5) / 100)
  const before = report(s, 1, now)
  assert.equal(before.revenue, 41230)
  assert.equal(before.payroll.find((p) => p.id === o.staff).total, 1731.75)
  s = apply(s, { type: 'rate', staff: o.staff, flat: 2000, rate: 1 }, now)
  assert.equal(
    report(s, 1, now).payroll.find((p) => p.id === o.staff).total,
    1731.75,
  )
  assert.equal(report(s, 1, '2026-11-28').revenue, 0)
  assert.throws(() => change(s, 'finish'))
})
test('receipt and cancellation leave sales and pay unchanged', () => {
  let s = initial()
  const before = report(s, 30, now),
    stock = s.products[0].stock
  s = apply(s, { type: 'receipt', sku: s.products[0].id, qty: 6 }, now)
  s = change(s, 'cancel')
  assert.equal(s.products[0].stock, stock + 6)
  assert.equal(report(s, 30, now).revenue, before.revenue)
  assert.equal(s.orders[0].pay, undefined)
  assert.throws(() => change(s, 'issue'))
})
test('all three agreement types create Word packages from their saved lines', async () => {
  for (const type of TYPES) {
    let s = initial()
    const data = {
      ...s.orders[0],
      type,
      client: 'Анна & Пётр',
      origin: 'Иркутск',
      destination: 'Ангарск',
      lines: presetLines(s, type),
    }
    s = change(s, 'edit', { data })
    s = change(s, 'issue')
    const o = s.orders[0],
      d = documentData(o)
    assert.equal(d.rows.length, data.lines.length)
    const file = await wordFile(o),
      zip = await JSZip.loadAsync(await file.arrayBuffer())
    const xml = await zip.file('word/document.xml').async('string')
    assert.ok(
      xml.includes('Анна &amp; Пётр') &&
        xml.includes(d.total) &&
        xml.includes(d.subtitle),
    )
    if (type === 'Груз 200')
      assert.ok(xml.includes('Ангарск') && xml.includes('100 км'))
  }
})
test('retail sale needs no ceremony, cannot oversell or post twice and contributes to payroll and revenue', () => {
  const s = initial(),
    sku = s.products[0].id
  const action = {
    type: 'sale',
    token: 'retail-test',
    staff: 'b',
    lines: [{ sku, qty: 2 }],
  }
  const next = apply(s, action, now),
    sale = next.orders[0]
  assert.equal(sale.contract, undefined)
  assert.equal(sale.status, 'done')
  assert.equal(next.products[0].stock, s.products[0].stock - 2)
  assert.deepEqual(apply(next, action, now), next)
  const r = report(next, 1, now)
  assert.equal(r.revenue, 49000)
  assert.equal(r.payroll.find((p) => p.id === 'b').total, 4440)
  assert.equal(r.issued.length, 0)
  assert.throws(
    () =>
      apply(
        next,
        { ...action, token: 'other', lines: [{ sku, qty: 999 }] },
        now,
      ),
    /остаток/,
  )
})
