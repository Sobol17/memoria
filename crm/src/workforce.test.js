import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, report, restore, seed } from './model.js'
import {
  paymentLines,
  payrollRows,
  sameDayOrders,
  totalOf,
} from './workforce.js'

const now = '2026-12-25'
const step = (s, type, data = {}) =>
  apply(s, { type, id: s.orders[0].id, rev: s.orders[0].rev, ...data }, now)
const payout = (s, lines) => apply(s, { type: 'payout', lines }, now)

test('create an employee and team, guard duplicate members, invalid leads and stale edits', () => {
  let s = apply(seed(now), {
    type: 'employee',
    name: 'Олег Тестов',
    role: 'Водитель',
    flat: 1600,
    rate: 0,
  })
  const id = s.staff.at(-1).id
  const team = { type: 'team', name: 'Ночная', members: [id, 'a'], lead: id }
  for (const bad of [
    { members: [] },
    { members: [id, id] },
    { members: ['x'] },
    { lead: 'b' },
    { name: '  ' },
  ]) {
    assert.throws(() => apply(s, { ...team, ...bad }))
  }
  s = apply(s, team)
  assert.throws(() => apply(s, team), /названием/)
  const edit = { ...team, teamId: s.teams.at(-1).id, rev: 1, lead: 'a' }
  s = apply(s, edit)
  assert.throws(() => apply(s, edit), /изменился/)
})

test('an assigned roster survives editing the team, contract and rates stay frozen after closing', () => {
  let s = step(seed(now), 'issue')
  const contract = s.orders[0].contract
  const team = s.teams[0]
  s = step(s, 'assign', { team })
  s = apply(s, {
    type: 'team',
    teamId: team.id,
    rev: 1,
    name: 'Новая',
    members: ['a'],
    lead: 'a',
  })
  s = apply(s, { type: 'rate', staff: 'd', flat: 1234.56, rate: 1.5 })
  s = step(s, 'finish')
  s = apply(s, { type: 'rate', staff: 'd', flat: 0, rate: 0 })
  assert.deepEqual(s.orders[0].contract, contract)
  assert.deepEqual(s.orders[0].team, team)
  const { entries, revenue } = report(s, 1, now)
  assert.equal(revenue, 43400)
  assert.equal(entries.length, 4)
  assert.equal(entries.find((row) => row.staff === 'd').due, 1885.56)
  assert.throws(() => step(s, 'assign', { team: null }), /закрыт/)
  assert.throws(() => step(s, 'finish'))
})

test('a crew member who is responsible gets paid only once; cancellation and removal skip crew pay', () => {
  const s = seed(now)
  const draft = step(s, 'edit', {
    data: { ...s.orders[0], staff: 'e', team: s.teams[0] },
  })
  const close = (data) => report(step(step(data, 'issue'), 'finish'), 1, now)
  assert.equal(close(draft).entries.length, 3)
  assert.equal(close(step(draft, 'assign', { team: null })).entries.length, 1)
  assert.equal(report(step(draft, 'cancel'), 1, now).entries.length, 0)
})

test('team payment covers original participants, partial amounts carry over, overlapping periods never pay twice', () => {
  let s = seed(now)
  const rows = payrollRows(s.staff, report(s, 30, now).entries, 'team-1')
  const lines = paymentLines(rows, { d: 1750.25, e: 2600, f: 0 })
  assert.equal(lines.length, 4)
  assert.throws(() => payout(s, [...lines, lines[0]]))
  assert.throws(() => payout(s, [...lines, { ...lines[0], orderId: 9999 }]))
  assert.throws(() => payout(s, [{ ...lines[0], amount: 9999 }]))
  assert.throws(() => payout(s, [{ ...lines[0], amount: -1 }]))
  assert.equal(s.payouts.length, 0)
  s = payout(s, lines)
  assert.throws(() => payout(s, lines), /изменился/)
  const week = report(s, 7, now).payroll
  assert.equal(week.find((p) => p.id === 'd').due, 1449.75)
  assert.equal(totalOf(week, 'paid'), 1450.25)
  const { payroll } = report(s, 0, now)
  assert.equal(totalOf(payroll, 'paid'), 4350.25)
  const all = paymentLines(
    payroll,
    Object.fromEntries(payroll.map((p) => [p.id, p.due])),
  )
  s = payout(s, all)
  assert.equal(totalOf(report(s, 0, now).payroll, 'due'), 0)
  assert.equal(
    totalOf(report(s, 0, now).payroll, 'paid'),
    totalOf(payroll, 'total'),
  )
})

test('old browser data retains earned amounts without seeding new orders or workers', () => {
  const old = seed(now)
  old.version = 1
  delete old.teams
  delete old.payouts
  old.staff = old.staff.slice(0, 3)
  for (const order of old.orders) {
    delete order.team
    delete order.crewPay
  }
  const s = restore(old)
  assert.deepEqual(s.orders, old.orders)
  assert.equal(s.staff.length, 3)
  assert.equal(report(s, 30, now).entries.length, 5)
  assert.deepEqual(s.teams, [])
  assert.deepEqual(s.payouts, [])
})

test('only active orders sharing crew members and ceremony date trigger a warning', () => {
  const s = seed(now)
  const current = { ...s.orders[0], team: s.teams[0] }
  const other = { ...current, id: 1, team: { members: ['d'] } }
  const orders = [
    current,
    other,
    { ...other, status: 'done' },
    { ...other, ceremony: '' },
    { ...other, team: s.teams[1] },
  ]
  assert.deepEqual(sameDayOrders(orders, current), [other])
})

test('payroll export reconciles filtered earnings and payment history by order', async () => {
  const { default: ExcelJS } = await import('exceljs')
  const { payrollFile } = await import('./payrollExport.js')
  const { payoutHistory } = await import('./workforce.js')
  let s = seed(now)
  const people = report(s, 0, now).payroll
  s = payout(
    s,
    paymentLines(people, Object.fromEntries(people.map((p) => [p.id, p.due]))),
  )
  const crew = payrollRows(s.staff, report(s, 7, now).entries, 'team-1')
  const history = payoutHistory(s, crew)
  assert.equal(history.length, 3)
  assert.equal(totalOf(history, 'amount'), 3900)
  const file = await payrollFile(crew, history)
  const book = new ExcelJS.Workbook()
  await book.xlsx.load(await file.arrayBuffer())
  assert.deepEqual(
    book.worksheets.map((sheet) => sheet.rowCount),
    [4, 4, 4],
  )
  assert.equal(book.getWorksheet('Ведомость').getCell('G2').value, 0)
  assert.equal(book.getWorksheet('По заказам').getCell('D2').value, 'Основная')
  assert.equal(book.getWorksheet('Выплаты').getCell('B2').value, 'М-1044')
})
