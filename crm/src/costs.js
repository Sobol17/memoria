import { closingPay, totalOf } from './workforce.js'

// Illustrative costs per catalogue unit; each estimate keeps its own copy.
const sample = {
  g1: 13200,
  g2: 21900,
  w1: 3100,
  w2: 1650,
  u1: 3800,
  t1: 1350,
  r1: 180,
  c1: 2100,
  b1: 12700,
  s1: 1500,
  s2: 2400,
  s3: 9900,
  s4: 22,
}

export function estimate(lines, previous) {
  return {
    unit: Object.fromEntries(
      lines.map(({ sku }) => [sku, previous?.unit[sku] ?? sample[sku] ?? 0]),
    ),
    transport: previous?.transport ?? 0,
    other: previous?.other ?? 0,
  }
}

export function checkedCosts(lines, costs) {
  const amount = (n) => {
    if (
      !Number.isFinite(n) ||
      n < 0 ||
      n > 100000000 ||
      Math.round(n * 100) / 100 !== n
    )
      throw new Error('Введите неотрицательные расходы с точностью до копейки.')
    return n
  }
  return {
    unit: Object.fromEntries(
      lines.map(({ sku }) => [sku, amount(costs?.unit?.[sku])]),
    ),
    transport: amount(costs?.transport),
    other: amount(costs?.other),
  }
}

export function margin(profit, revenue) {
  return revenue
    ? ((profit / revenue) * 100).toLocaleString('ru-RU', {
        maximumFractionDigits: 1,
      }) + ' %'
    : '—'
}

export function economics(staff, order, revenue) {
  if (order.status === 'cancelled' || !order.costs || !order.lines.length)
    return null
  const { unit, transport, other } = order.costs
  const subtotal = (kind) =>
    order.lines
      .filter((row) => row.kind === kind)
      .reduce((n, row) => n + Math.round(unit[row.sku] * 100) * row.qty, 0) /
    100
  const goods = subtotal('goods')
  const services = subtotal('service')
  const wages = order.pay
    ? [order.pay, ...(order.crewPay || [])]
    : closingPay(staff, order, revenue)
  const payroll =
    (Math.round(totalOf(wages, 'flat') * 100) +
      Math.round(totalOf(wages, 'bonus') * 100)) /
    100
  const total =
    [goods, services, payroll, transport, other].reduce(
      (n, amount) => n + Math.round(amount * 100),
      0,
    ) / 100
  const profit = (Math.round(revenue * 100) - Math.round(total * 100)) / 100
  return {
    revenue,
    goods,
    services,
    payroll,
    transport,
    other,
    total,
    profit,
    margin: margin(profit, revenue),
  }
}
