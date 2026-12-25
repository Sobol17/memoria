import { activeOrder, overlaps, sharedCrew } from './dispatch.js'
const cents = (amount) => Math.round(amount * 100)
const rubles = (amount) => amount / 100
export const totalOf = (items, key) =>
  rubles(items.reduce((total, item) => total + cents(item[key]), 0))

function checkRate({ flat, rate }) {
  if (
    !Number.isFinite(flat) ||
    flat < 0 ||
    flat > 100000000 ||
    !Number.isFinite(rate) ||
    rate < 0 ||
    rate > 100
  )
    throw new Error('Проверьте ставку и процент.')
  return { flat: rubles(cents(flat)), rate: rubles(cents(rate)) }
}

export function saveEmployee(state, action) {
  const rates = checkRate(action)
  if (action.type === 'rate') {
    const person = state.staff.find((p) => p.id === action.staff)
    if (!person) throw new Error('Сотрудник не найден.')
    Object.assign(person, rates)
    return
  }
  const name = action.name?.trim()
  const role = action.role?.trim()
  if (!name || !role) throw new Error('Укажите имя и должность.')
  if (state.staff.some((p) => p.name.toLowerCase() === name.toLowerCase()))
    throw new Error('Сотрудник с таким именем уже есть. Уточните ФИО.')
  state.staff.push({
    id: 'staff-' + (state.staff.length + 1),
    name,
    role,
    ...rates,
  })
}

export function saveTeam(state, { teamId, name, members, lead, rev }) {
  name = name?.trim()
  if (!name) throw new Error('Укажите название бригады.')
  if (
    state.teams.some(
      (t) => t.id !== teamId && t.name.toLowerCase() === name.toLowerCase(),
    )
  )
    throw new Error('Бригада с таким названием уже есть.')
  if (
    !members?.length ||
    new Set(members).size !== members.length ||
    !members.every((id) => state.staff.some((p) => p.id === id))
  )
    throw new Error('Проверьте состав бригады.')
  if (!members.includes(lead))
    throw new Error('Выберите бригадира из состава бригады.')
  const data = { name, members: [...members], lead }
  if (teamId) {
    const team = state.teams.find((t) => t.id === teamId)
    if (!team || team.rev !== rev)
      throw new Error('Состав изменился. Откройте бригаду заново.')
    Object.assign(team, data, { rev: rev + 1 })
  } else {
    state.teams.push({
      id: 'team-' + (state.teams.length + 1),
      rev: 1,
      ...data,
    })
  }
}

// Keep the assigned roster until the dispatcher explicitly replaces it.
export function assignedTeam(state, selection, previous) {
  if (!selection) return null
  if (
    previous &&
    previous.id === selection.id &&
    previous.rev === selection.rev
  )
    return previous
  const team = state.teams.find((t) => t.id === selection.id)
  if (!team || team.rev !== selection.rev)
    throw new Error('Бригада изменилась. Выберите её заново.')
  return structuredClone(team)
}

export function sameDayOrders(orders, order) {
  const date = order.booking?.date || order.ceremony
  if (!order.team || !date) return []
  return orders.filter(
    (other) =>
      other.id !== order.id &&
      activeOrder(other) &&
      sharedCrew(order.team, other.team) &&
      (other.booking?.date || other.ceremony) === date &&
      (!order.booking ||
        !other.booking ||
        overlaps(order.booking, other.booking)),
  )
}

export function closingPay(staff, order, amount) {
  return [...new Set([order.staff, ...(order.team?.members || [])])].map(
    (id) => {
      const { flat, rate } = staff.find((p) => p.id === id)
      return {
        staff: id,
        flat,
        rate,
        bonus: rubles(Math.round((cents(amount) * cents(rate)) / 10000)),
      }
    },
  )
}

const lineKey = (orderId, staff) => orderId + '/' + staff

export function earnings(state, orders) {
  const paid = new Map()
  for (const batch of state.payouts) {
    for (const line of batch.lines) {
      const key = lineKey(line.orderId, line.staff)
      paid.set(key, (paid.get(key) || 0) + cents(line.amount))
    }
  }
  return orders.flatMap((order) => {
    // Older orders only have the responsible employee's payment.
    const entries = [
      { staff: order.staff, ...order.pay },
      ...(order.crewPay || []),
    ]
    return entries.map(({ staff, flat, rate, bonus }) => {
      const key = lineKey(order.id, staff)
      const total = cents(flat) + cents(bonus)
      const settled = paid.get(key) || 0
      return {
        key,
        order,
        staff,
        flat,
        rate,
        bonus,
        team: order.team?.members.includes(staff) ? order.team : null,
        total: rubles(total),
        paid: rubles(settled),
        due: rubles(total - settled),
      }
    })
  })
}

export function payrollRows(staff, entries, teamId) {
  return staff
    .map((person) => {
      const rows = entries.filter(
        (row) =>
          row.staff === person.id && (!teamId || row.team?.id === teamId),
      )
      return {
        ...person,
        rows,
        flatTotal: totalOf(rows, 'flat'),
        bonus: totalOf(rows, 'bonus'),
        total: totalOf(rows, 'total'),
        paid: totalOf(rows, 'paid'),
        due: totalOf(rows, 'due'),
      }
    })
    .filter((p) => !teamId || p.rows.length)
}

// Settle the oldest open orders first, keeping a partial payment on its order.
export function paymentLines(people, amounts) {
  const lines = []
  for (const person of people) {
    const amount = amounts[person.id]
    if (!Number.isFinite(amount) || amount < 0 || amount > person.due)
      throw new Error('Проверьте сумму для сотрудника ' + person.name + '.')
    let remaining = cents(amount)
    const rows = [...person.rows].sort(
      (a, b) =>
        a.order.closed.localeCompare(b.order.closed) || a.order.id - b.order.id,
    )
    for (const row of rows) {
      const part = Math.min(remaining, cents(row.due))
      if (part > 0) {
        lines.push({
          staff: person.id,
          orderId: row.order.id,
          amount: rubles(part),
          due: row.due,
        })
        remaining -= part
      }
    }
  }
  if (!lines.length) throw new Error('Укажите сумму выплаты.')
  return lines
}

export function recordPayout(state, action, date) {
  if (!action.lines?.length) throw new Error('Нет начислений для выплаты.')
  const entries = earnings(
    state,
    state.orders.filter((o) => o.status === 'done'),
  )
  const outstanding = new Map(entries.map((row) => [row.key, row.due]))
  const lines = action.lines.map(({ staff, orderId, amount, due }) => {
    const key = lineKey(orderId, staff)
    if (!outstanding.has(key) || outstanding.get(key) !== due)
      throw new Error('Остаток изменился. Откройте выплату заново.')
    if (
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > due ||
      amount !== rubles(cents(amount))
    )
      throw new Error('Сумма выплаты превышает остаток или указана неверно.')
    outstanding.delete(key)
    return { staff, orderId, amount }
  })
  state.payouts.unshift({ date, note: action.note?.trim() || '', lines })
}

export function payoutHistory(state, people) {
  const byKey = new Map(
    people.flatMap((p) =>
      p.rows.map((row) => [
        row.key,
        { name: p.name, order: row.order, team: row.team },
      ]),
    ),
  )
  return state.payouts.flatMap(({ date, note, lines }) =>
    lines.flatMap((line) => {
      const row = byKey.get(lineKey(line.orderId, line.staff))
      return row ? [{ ...row, date, note, amount: line.amount }] : []
    }),
  )
}
