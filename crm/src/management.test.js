import test from 'node:test'
import assert from 'node:assert/strict'
import {
  apply,
  lineFor,
  orderEconomics,
  report,
  restore,
  seed,
} from './model.js'
import { paymentLines } from './workforce.js'
import { estimate } from './costs.js'
import { documentData } from './document.js'

const now = '2026-12-25'
const find = (s, id) => s.orders.find((o) => o.id === id)
const update = (s, id, type, data = {}) =>
  apply(s, { type, id, rev: find(s, id).rev, ...data }, now)
const slot = { date: now, start: '10:00', end: '11:00' }
const schedule = (s, booking, team) =>
  update(s, 1049, 'schedule', { booking, team })

test('resources cannot overlap even for two different teams with shared workers', () => {
  let s = seed(now)
  const busy = find(s, 1047)
  const before = structuredClone(s)
  assert.throws(
    () => schedule(s, { ...slot, vehicle: busy.booking.vehicle }),
    /М-1047.*Катафалк/,
  )
  assert.throws(
    () => schedule(s, { ...slot, hall: busy.booking.hall }),
    /М-1047.*Малый зал/,
  )
  assert.throws(() => schedule(s, slot, busy.team), /М-1047.*бригада/)
  assert.deepEqual(s, before)
  s = apply(s, {
    type: 'team',
    name: 'Подмена',
    lead: 'd',
    members: ['d', 'h'],
  })
  assert.throws(() => schedule(s, slot, s.teams.at(-1)), /общие сотрудники/)
  const parallel = schedule(s, { ...slot, hall: 'Большой зал' })
  assert.throws(
    () => update(parallel, 1049, 'assign', { team: busy.team }),
    /М-1047/,
  )
  assert.throws(
    () =>
      update(parallel, 1049, 'edit', {
        data: { ...find(parallel, 1049), team: busy.team },
      }),
    /М-1047/,
  )
  const adjacent = schedule(
    s,
    { ...busy.booking, start: '11:00', end: '11:30' },
    busy.team,
  )
  assert.equal(find(adjacent, 1049).booking.start, '11:00')
  assert.equal(find(schedule(adjacent, null), 1049).booking, undefined)
  assert.deepEqual(find(schedule(adjacent, null), 1049).team, busy.team)
})

test('calendar rejects invalid dates, unknown resources, empty slots, reversed times and stale writes', () => {
  const s = seed(now)
  for (const changes of [
    { date: '2026-02-30' },
    { start: '11:00' },
    { end: '09:00' },
    { start: '24:01' },
    { hall: 'Нет такого зала' },
  ]) {
    assert.throws(() => schedule(s, { ...slot, ...changes }, s.teams[1]))
  }
  assert.throws(() => schedule(s, slot), /Выберите/)
  const next = apply(s, { type: 'resource', kind: 'hall', name: ' Новый зал ' })
  assert.throws(
    () => apply(next, { type: 'resource', kind: 'hall', name: 'новый зал' }),
    /уже есть/,
  )
  const booked = schedule(next, { ...slot, hall: 'Новый зал' })
  assert.throws(
    () => apply(booked, { id: 1049, rev: 1, type: 'schedule', booking: null }),
    /изменилась/,
  )
  assert.throws(() => update(s, 1044, 'schedule', { booking: slot }), /закрыт/)
})

test('rescheduling does not change the agreement and a closed trip releases resources', () => {
  let s = seed(now)
  const before = documentData(find(s, 1047))
  const booking = { ...find(s, 1047).booking, date: '2026-12-29' }
  s = update(s, 1047, 'schedule', { booking })
  assert.deepEqual(documentData(find(s, 1047)), before)
  assert.throws(() => schedule(s, booking), /М-1047/)
  s = update(s, 1047, 'finish')
  assert.deepEqual(find(schedule(s, booking), 1049).booking, booking)
  const cancelled = update(s, 1048, 'cancel')
  assert.doesNotThrow(() => schedule(cancelled, find(s, 1048).booking))
})

test('profit uses saved wages including crew, never subtracting a payout twice', () => {
  let s = seed(now)
  const result = () => orderEconomics(s, find(s, 1044))
  const initial = result()
  assert.equal(initial.profit, 16530)
  assert.equal(initial.payroll, 7270)
  assert.equal(initial.total, 26870)
  assert.equal(initial.margin, '38,1 %')
  s = apply(s, { type: 'rate', staff: 'a', flat: 1, rate: 0 })
  const people = report(s, 0, now).payroll
  const lines = paymentLines(
    people,
    Object.fromEntries(people.map((p) => [p.id, p.due])),
  )
  s = apply(s, { type: 'payout', lines }, now)
  assert.deepEqual(result(), initial)
  const o = find(s, 1044)
  s = update(s, o.id, 'costs', { costs: { ...o.costs, other: 17000.25 } })
  assert.equal(result().profit, -470.25)
  assert.deepEqual(documentData(find(s, o.id)), documentData(o))
  assert.equal(report(s, 0, now).revenue, 135500)
})

test('forecast handles quantities, discounts, zero revenue and one rate per person', () => {
  let s = seed(now)
  const source = find(s, 1049)
  const item = lineFor(s.products[0], 2)
  s = update(s, 1049, 'edit', {
    data: {
      ...source,
      staff: 'd',
      team: s.teams[0],
      lines: [item],
      discount: 5,
    },
  })
  const costs = { unit: { g1: 11111.11 }, transport: 899.99, other: 300 }
  s = update(s, 1049, 'costs', { costs })
  const o = find(s, 1049)
  const preview = orderEconomics(s, o)
  assert.equal(preview.revenue, 46550)
  assert.equal(preview.payroll, 3900)
  assert.equal(preview.goods, 22222.22)
  assert.equal(preview.profit, 19227.79)
  assert.equal(
    orderEconomics(s, { ...o, lines: [{ ...item, price: 0 }] }).margin,
    '—',
  )
  assert.equal(orderEconomics(s, { ...o, status: 'cancelled' }), null)
  for (const invalid of [
    { other: -1 },
    { transport: NaN },
    { unit: {} },
    { unit: { g1: 2.324 } },
  ]) {
    assert.throws(() =>
      update(s, o.id, 'costs', { costs: { ...costs, ...invalid } }),
    )
  }
  s = update(s, o.id, 'issue')
  s = update(s, o.id, 'finish')
  assert.deepEqual(orderEconomics(s, find(s, 1049)), preview)
})

test('legacy orders have no fabricated costs; retail profit includes the seller', () => {
  const s = seed(now)
  assert.equal(orderEconomics(s, find(s, 1040)).profit, -225)
  delete s.resources
  for (const o of s.orders) {
    delete o.booking
    delete o.costs
  }
  const data = restore(s)
  assert.ok(data.resources.vehicle.length)
  const sale = find(data, 1040)
  assert.equal(orderEconomics(data, sale), null)
  const entered = update(data, sale.id, 'costs', {
    costs: estimate(sale.lines),
  })
  assert.equal(orderEconomics(entered, find(entered, 1040)).profit, -225)
})
