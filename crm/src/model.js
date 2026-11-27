import dayjs from 'dayjs'

export const RETAIL = 'Розничная продажа'
export const TYPES = ['Комплекс услуг', 'Кремация', 'Груз 200']
export const STATUS = {
  new: 'Новая',
  work: 'В работе',
  issued: 'Договор оформлен',
  done: 'Завершена',
  cancelled: 'Отменена',
}
export const SOURCES = ['Телефон', 'Салон', 'Сайт', 'Рекомендация']
export const money = (value) =>
  new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value)
export const dateText = (value) =>
  value ? dayjs(value).format('DD.MM.YYYY') : '—'
export const today = () => dayjs().format('YYYY-MM-DD')
export const sum = (values) => values.reduce((total, value) => total + value, 0)
const round = (amount) => Math.round((amount + Number.EPSILON) * 100) / 100
export const gross = (lines) =>
  round(sum(lines.map((row) => row.price * row.qty)))
export const net = (lines, discount) =>
  round((gross(lines) * (100 - discount)) / 100)
export const orderAmount = (order) =>
  order.contract?.total ?? net(order.lines, order.discount)
export const code = (order) => 'М-' + order.id
export const lineFor = (product, qty = 1) => ({
  sku: product.id,
  name: product.name,
  kind: product.kind,
  unit: product.unit,
  price: product.price,
  qty,
})
const requireThat = (condition, message) => {
  if (!condition) throw new Error(message)
}
const validDate = (value) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value || '') &&
  dayjs(value).format('YYYY-MM-DD') === value

const catalog = [
  ['g1', 'Гроб «Классика»', 'Гробы', 24500, 24, 3],
  ['g2', 'Гроб «Лаковый»', 'Гробы', 38000, 12, 2],
  ['w1', 'Венок из белых лилий', 'Флористика', 6400, 22, 4],
  ['w2', 'Траурная композиция', 'Флористика', 3500, 25, 5],
  ['u1', 'Урна керамическая', 'Урны', 7200, 17, 3],
  ['t1', 'Комплект текстиля', 'Текстиль', 2900, 30, 4],
  ['r1', 'Лента с надписью', 'Атрибутика', 650, 24, 5],
  ['c1', 'Крест деревянный', 'Атрибутика', 4100, 3, 3],
  ['b1', 'Контейнер для перевозки', 'Перевозка', 18000, 12, 2],
  ['s1', 'Организация церемонии', 'Услуги', 12500, null, 0],
  ['s2', 'Аренда зала прощания', 'Услуги', 4500, null, 0],
  ['s3', 'Кремация', 'Услуги', 15700, null, 0],
  ['s4', 'Перевозка между городами', 'Услуги', 65, null, 0],
]
export const presets = {
  'Комплекс услуг': [
    ['g1', 1],
    ['w1', 1],
    ['s1', 1],
  ],
  Кремация: [
    ['u1', 1],
    ['s3', 1],
  ],
  'Груз 200': [
    ['b1', 1],
    ['s4', 100],
  ],
}
export const presetLines = (state, type) =>
  presets[type].map(([id, qty]) =>
    lineFor(
      state.products.find((p) => p.id === id),
      qty,
    ),
  )

export function blankOrder(state) {
  return {
    client: '',
    phone: '',
    address: '',
    deceased: '',
    born: '',
    died: '',
    ceremony: '',
    place: '',
    origin: '',
    destination: '',
    type: TYPES[0],
    source: SOURCES[0],
    staff: state.staff[0].id,
    discount: 0,
    note: '',
    lines: [],
  }
}

function validateDraft(state, input) {
  requireThat(input.client?.trim(), 'Введите имя заказчика.')
  requireThat(
    input.phone && input.phone.replace(/\D/g, '').length >= 7,
    'Введите телефон заказчика.',
  )
  requireThat(
    state.staff.some((person) => person.id === input.staff),
    'Выберите ответственного.',
  )
  requireThat(
    TYPES.includes(input.type) && SOURCES.includes(input.source),
    'Проверьте вид договора и источник заявки.',
  )
  requireThat(
    [0, 3, 5, 7].includes(input.discount),
    'Выберите скидку из списка.',
  )
  requireThat(
    [input.born, input.died, input.ceremony].every((d) => !d || validDate(d)),
    'Проверьте даты в заявке.',
  )
  requireThat(
    !input.born || !input.died || input.born <= input.died,
    'Дата ухода должна быть не раньше даты рождения.',
  )
  requireThat(
    new Set(input.lines.map((l) => l.sku)).size === input.lines.length,
    'Объедините одинаковые позиции.',
  )
  for (const row of input.lines) {
    requireThat(
      state.products.some((p) => p.id === row.sku) &&
        Number.isSafeInteger(row.qty) &&
        row.qty > 0 &&
        row.qty <= 100000,
      'Проверьте количество позиций.',
    )
    requireThat(
      Number.isFinite(row.price) && row.price >= 0,
      'Проверьте цену позиции.',
    )
  }
}

function withdraw(state, order, date, prefix) {
  for (const line of order.lines) {
    const product = state.products.find((p) => p.id === line.sku)
    if (product.kind === 'service') continue
    requireThat(
      product.stock >= line.qty,
      'Недостаточный остаток: ' +
        product.name +
        '. Доступно ' +
        product.stock +
        ' шт.',
    )
    product.stock -= line.qty
    state.moves.unshift({
      date,
      sku: product.id,
      qty: -line.qty,
      note: prefix + code(order),
    })
  }
}

function complete(state, order, date) {
  const person = state.staff.find((p) => p.id === order.staff)
  order.closed = date
  order.pay = {
    flat: person.flat,
    rate: person.rate,
    bonus: round((orderAmount(order) * person.rate) / 100),
  }
  order.status = 'done'
}

export function apply(state, action, stamp = today()) {
  const next = structuredClone(state)
  const order = next.orders.find((item) => item.id === action.id)
  if (['edit', 'work', 'issue', 'finish', 'cancel'].includes(action.type)) {
    requireThat(order, 'Заявка не найдена.')
    requireThat(
      action.rev === order.rev,
      'Заявка изменилась. Откройте её заново.',
    )
  }
  const draft = order && ['new', 'work'].includes(order.status)
  switch (action.type) {
    case 'create':
    case 'edit': {
      requireThat(
        action.type === 'create' || draft,
        'Оформленный договор уже зафиксирован.',
      )
      const defaults = blankOrder(next)
      const input = Object.fromEntries(
        Object.keys(defaults).map((key) => [
          key,
          action.data[key] ?? defaults[key],
        ]),
      )
      validateDraft(next, input)
      if (order) Object.assign(order, input)
      else
        next.orders.unshift({
          ...input,
          id: next.nextId++,
          rev: 1,
          status: 'new',
          created: stamp,
        })
      break
    }
    case 'work':
      requireThat(order.status === 'new', 'Заявка уже принята.')
      order.status = 'work'
      break
    case 'cancel':
      requireThat(draft, 'Отменить можно только заявку до оформления договора.')
      order.status = 'cancelled'
      break
    case 'issue': {
      requireThat(draft, 'Договор по этой заявке уже оформлен.')
      requireThat(order.lines.length, 'Добавьте в смету товары или услуги.')
      requireThat(order.deceased.trim(), 'Заполните ФИО усопшего в заявке.')
      if (order.type === 'Груз 200')
        requireThat(
          order.origin.trim() && order.destination.trim(),
          'Для перевозки укажите маршрут в заявке.',
        )
      withdraw(next, order, stamp, 'Договор ')
      order.contract = {
        number: code(order),
        date: stamp,
        total: net(order.lines, order.discount),
      }
      order.status = 'issued'
      break
    }
    case 'finish': {
      requireThat(order.status === 'issued', 'Сначала оформите договор.')
      complete(next, order, stamp)
      break
    }
    case 'sale': {
      requireThat(action.token, 'Откройте форму продажи заново.')
      if (next.orders.some((o) => o.saleToken === action.token)) return next
      requireThat(action.lines?.length, 'Добавьте товар в продажу.')
      const lines = action.lines.map((l) => {
        const p = next.products.find(
          (p) => p.id === l.sku && p.kind === 'goods',
        )
        requireThat(
          p && Number.isSafeInteger(l.qty) && l.qty > 0 && l.qty <= 100000,
          'Проверьте товар и количество.',
        )
        return lineFor(p, l.qty)
      })
      requireThat(
        new Set(lines.map((l) => l.sku)).size === lines.length,
        'Объедините одинаковые позиции.',
      )
      requireThat(
        next.staff.some((p) => p.id === action.staff),
        'Выберите сотрудника.',
      )
      const sale = {
        ...blankOrder(next),
        id: next.nextId++,
        rev: 1,
        created: stamp,
        type: RETAIL,
        source: 'Салон',
        saleToken: action.token,
        client: action.client?.trim() || 'Розничный покупатель',
        lines,
        staff: action.staff,
      }
      withdraw(next, sale, stamp, 'Продажа ')
      complete(next, sale, stamp)
      next.orders.unshift(sale)
      break
    }
    case 'receipt': {
      const product = next.products.find(
        (p) => p.id === action.sku && p.kind === 'goods',
      )
      requireThat(
        product &&
          Number.isSafeInteger(action.qty) &&
          action.qty > 0 &&
          action.qty <= 100000,
        'Введите количество от 1 до 100 000.',
      )
      product.stock += action.qty
      next.moves.unshift({
        date: stamp,
        sku: product.id,
        qty: action.qty,
        note: action.note?.trim() || 'Поступление на склад',
      })
      break
    }
    case 'rate': {
      const p = next.staff.find((p) => p.id === action.staff)
      requireThat(
        p &&
          Number.isFinite(action.flat) &&
          action.flat >= 0 &&
          Number.isFinite(action.rate) &&
          action.rate >= 0 &&
          action.rate <= 100,
        'Проверьте ставку и процент.',
      )
      p.flat = round(action.flat)
      p.rate = round(action.rate)
      break
    }
    default:
      throw new Error('Неизвестное действие.')
  }
  if (order) order.rev++
  return next
}

export function seed(now = today()) {
  let state = {
    version: 1,
    nextId: 1040,
    orders: [],
    moves: [],
    staff: [
      {
        id: 'a',
        name: 'Анна Миронова',
        role: 'Ритуальный агент',
        flat: 1200,
        rate: 5,
      },
      {
        id: 'b',
        name: 'Михаил Орлов',
        role: 'Старший агент',
        flat: 1500,
        rate: 6,
      },
      {
        id: 'c',
        name: 'Елена Белова',
        role: 'Ритуальный агент',
        flat: 1100,
        rate: 5,
      },
    ],
    products: catalog.map(([id, name, group, price, stock, min]) => ({
      id,
      name,
      group,
      price,
      stock,
      min,
      kind: stock === null ? 'service' : 'goods',
      unit:
        id === 's4'
          ? 'км'
          : id === 's2'
            ? 'ч'
            : stock === null
              ? 'усл.'
              : 'шт.',
    })),
  }
  state = apply(
    state,
    {
      type: 'sale',
      token: 'sample-shop-sale',
      staff: 'c',
      client: 'Покупатель в салоне',
      lines: [{ sku: 'r1', qty: 2 }],
    },
    dayjs(now).subtract(5, 'day').format('YYYY-MM-DD'),
  )
  const examples = [
    ['Виктор Соколов', 'Алексей Соколов', 0, 25, 'done'],
    ['Софья Лукина', 'Мария Лукина', 1, 16, 'done'],
    ['Антон Фролов', 'Виктор Фролов', 2, 9, 'done'],
    ['Марина Котова', 'Евгений Котов', 0, 6, 'done'],
    ['Ирина Волкова', 'Валентина Волкова', 1, 4, 'issued'],
    ['Алексей Власов', 'Иван Власов', 2, 3, 'work'],
    ['Наталья Соколова', 'Сергей Соколов', 0, 2, 'issued'],
    ['Андрей Лебедев', 'Нина Лебедева', 1, 1, 'work'],
    ['Ольга Белова', 'Игорь Белов', 0, 0, 'new'],
  ]
  examples.forEach(([client, deceased, kind, days, status], i) => {
    const date = dayjs(now).subtract(days, 'day').format('YYYY-MM-DD')
    const data = {
      ...blankOrder(state),
      client,
      deceased,
      phone: '+7 (000) 000-00-' + String(10 + i),
      type: TYPES[kind],
      staff: state.staff[i % 3].id,
      source: SOURCES[i % 4],
      lines: presetLines(state, TYPES[kind]),
      address: 'г. Иркутск, ул. Примерная, 8',
      born: '1947-04-12',
      died: dayjs(date).subtract(1, 'day').format('YYYY-MM-DD'),
      ceremony: dayjs(date).add(1, 'day').format('YYYY-MM-DD'),
      place: 'Малый зал',
      origin: kind === 2 ? 'Иркутск' : '',
      destination: kind === 2 ? 'Ангарск' : '',
    }
    state = apply(state, { type: 'create', data }, date)
    for (const step of status === 'done'
      ? ['work', 'issue', 'finish']
      : status === 'issued'
        ? ['work', 'issue']
        : status === 'work'
          ? ['work']
          : []) {
      const row = state.orders[0]
      state = apply(state, { type: step, id: row.id, rev: row.rev }, date)
    }
  })
  return state
}

export function inRange(date, days, until = today()) {
  if (!date || date > until) return false
  return (
    !days ||
    date >=
      dayjs(until)
        .subtract(days - 1, 'day')
        .format('YYYY-MM-DD')
  )
}
export function report(state, days, until = today()) {
  const completed = state.orders.filter(
    (o) => o.status === 'done' && inRange(o.closed, days, until),
  )
  const revenue = sum(completed.map(orderAmount))
  return {
    completed,
    revenue,
    average: completed.length ? Math.round(revenue / completed.length) : 0,
    created: state.orders.filter(
      (o) => o.type !== RETAIL && inRange(o.created, days, until),
    ),
    issued: state.orders.filter(
      (o) => o.contract && inRange(o.contract.date, days, until),
    ),
    payroll: state.staff.map((p) => {
      const rows = completed.filter((o) => o.staff === p.id)
      const flat = sum(rows.map((o) => o.pay.flat)),
        bonus = round(sum(rows.map((o) => o.pay.bonus)))
      return { ...p, rows, flatTotal: flat, bonus, total: round(flat + bonus) }
    }),
  }
}
