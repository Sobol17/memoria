import { apply, seed, money, orderAmount } from '../crm/src/model.js'

const modules = {
  orders: {
    title: 'Принимайте заявки',
    description:
      'Записывайте контакты семьи и дату церемонии. Добавляйте товары и услуги из каталога, чтобы сразу назвать заказчику стоимость.',
    action: 'Откройте журнал заявок',
    caption: 'Журнал заявок',
    columns: ['Номер', 'Заказчик', 'Статус'],
    rows: [
      ['М-1049', 'Ольга Белова', 'Новая'],
      ['М-1048', 'Андрей Лебедев', 'В работе'],
      ['М-1047', 'Наталья Соколова', 'Договор оформлен'],
    ],
  },
  contracts: {
    title: 'Оформляйте договоры по смете',
    description:
      'Выбирайте вид договора и проверяйте состав заказа и скидку. Скачивайте готовый документ в Word или отправляйте на печать.',
    action: 'Откройте реестр договоров',
    caption: 'Реестр договоров',
    columns: ['Номер', 'Вид договора', 'Сумма'],
    rows: [
      ['М-1047', 'Комплекс услуг', '43 400 ₽'],
      ['М-1045', 'Кремация', '22 900 ₽'],
      ['М-1044', 'Комплекс услуг', '43 400 ₽'],
    ],
  },
  stock: {
    title: 'Ведите учёт товаров',
    description:
      'Принимайте поставки и оформляйте продажи в салоне. Проверяйте остатки и смотрите в истории, по какому договору списали товар.',
    action: 'Откройте склад',
    caption: 'Остатки товаров',
    columns: ['Категория', 'Товар', 'Остаток'],
    rows: [
      ['Гробы', 'Гроб «Классика»', '21 шт.'],
      ['Флористика', 'Венок из белых лилий', '19 шт.'],
      ['Атрибутика', 'Крест деревянный', '3 шт.'],
    ],
  },
  payroll: {
    title: 'Рассчитывайте зарплату',
    description:
      'Задавайте агентам ставку за заказ и процент от суммы после скидки. Сверяйте начисления по закрытым заказам и выгружайте ведомость в Excel.',
    action: 'Откройте ведомость',
    caption: 'Начисление по заказу М-1044',
    columns: ['Начисление', 'Основание', 'Сумма'],
    rows: [
      ['Ставка', 'За закрытый заказ', '1 200 ₽'],
      ['Процент', '5 % от 43 400 ₽', '2 170 ₽'],
      ['Итого', 'За заказ М-1044', '3 370 ₽'],
    ],
  },
  analytics: {
    title: 'Сравнивайте выручку',
    description:
      'Выбирайте период и смотрите, сколько принесли розничные продажи, кремация и другие услуги. Сравнивайте выручку по видам заказов и следите за средним чеком.',
    action: 'Откройте аналитику',
    caption: 'Выручка по видам заказов',
    columns: ['Вид заказа', 'Количество', 'Выручка'],
    rows: [
      ['Комплекс услуг', '2', '86 800 ₽'],
      ['Кремация', '1', '22 900 ₽'],
      ['Груз 200', '1', '24 500 ₽'],
      ['Розничная продажа', '1', '1 300 ₽'],
    ],
  },
}

const statusColors = {
  Новая: 'new',
  'В работе': 'work',
  'Договор оформлен': 'issued',
}
const tabs = [...document.querySelectorAll('[role="tab"]')]
const panel = document.querySelector('#module-preview')

function activate(tab) {
  const id = tab.dataset.id
  const section = modules[id]
  tabs.forEach((item) => {
    item.setAttribute('aria-selected', String(item === tab))
    item.tabIndex = item === tab ? 0 : -1
  })
  panel.setAttribute('aria-labelledby', tab.id)
  document.querySelector('#module-title').textContent = section.title
  document.querySelector('#module-text').textContent = section.description
  const link = document.querySelector('#module-link')
  link.href = './crm/#' + id
  link.textContent = section.action
  panel.querySelector('.mini-crm').dataset.screen = id
  document.querySelector('#sample-title').textContent = section.caption
  document.querySelectorAll('#sample-head th').forEach((th, i) => {
    th.textContent = section.columns[i]
  })
  document.querySelector('#sample-table').replaceChildren(
    ...section.rows.map((row) => {
      const tr = document.createElement('tr')
      row.forEach((value, column) => {
        const cell = tr.insertCell()
        if (column === 0 && (id === 'orders' || id === 'contracts')) {
          const record = document.createElement('a')
          const route = id === 'orders' ? 'order' : 'document'
          record.href = './crm/#' + route + '/' + value.slice(2)
          record.textContent = value
          cell.append(record)
        } else if (column === 2 && id === 'orders') {
          const badge = document.createElement('span')
          badge.className = 'mini-status ' + statusColors[value]
          badge.textContent = value
          cell.append(badge)
        } else {
          cell.textContent = value
        }
      })
      return tr
    }),
  )
}
tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => activate(tab))
  tab.addEventListener('keydown', (e) => {
    const next = {
      ArrowRight: (i + 1) % tabs.length,
      ArrowLeft: (i + tabs.length - 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[e.key]
    if (next === undefined) return
    e.preventDefault()
    tabs[next].focus()
    activate(tabs[next])
  })
})
activate(tabs[0])

// Run the example on a fresh in-memory copy of the same catalogue and payroll model as the CRM.
const example = seed()
const journeyOrder = example.orders.find((order) => order.id === 1044)
const journeyAgent = example.staff.find(
  (person) => person.id === journeyOrder.staff,
)
const goodsCount = journeyOrder.lines
  .filter((line) => line.kind === 'goods')
  .reduce((count, line) => count + line.qty, 0)
const journeyStages = {
  intake: {
    facts: [
      ['Заказчик', journeyOrder.client],
      ['Ответственный агент', journeyAgent.name],
    ],
    next: 'Перейти к смете',
  },
  estimate: {
    facts: [
      ['Состав сметы', 'Гроб, венок и организация церемонии'],
      ['Сумма по смете', money(orderAmount(journeyOrder))],
    ],
    next: 'Перейти к договору',
  },
  contract: {
    facts: [
      ['Договор', journeyOrder.contract.number + ' · ' + journeyOrder.type],
      ['Списано со склада', goodsCount + ' шт.'],
    ],
    next: 'Перейти к завершению',
  },
  closed: {
    facts: [
      ['Выручка по заказу', money(orderAmount(journeyOrder))],
      [
        'Начислено агенту',
        money(journeyOrder.pay.flat + journeyOrder.pay.bonus),
      ],
    ],
    next: 'Вернуться к заявке',
  },
}
const stageInputs = [...document.querySelectorAll('.journey-stop input')]
const journeyMap = document.querySelector('.journey-map')
const journeyFacts = document.querySelector('#journey-facts')
const journeyNext = document.querySelector('#journey-next')
const playback = document.querySelector('#journey-playback')
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
const stageDuration = 4000
let mapInView = false
let paused = false
let advanceTimer

function currentStage() {
  return stageInputs.findIndex((input) => input.checked)
}

function updatePlayback() {
  clearTimeout(advanceTimer)
  const current = currentStage()
  const atEnd = current === stageInputs.length - 1
  playback.textContent = atEnd ? 'Повторить показ' : paused ? 'Продолжить показ' : 'Пауза'
  playback.hidden = reducedMotion.matches || !('IntersectionObserver' in window)
  const playing = !playback.hidden && !paused && !atEnd && mapInView && !document.hidden
  journeyFacts.setAttribute('aria-live', playing ? 'off' : 'polite')
  if (!playing) return
  advanceTimer = setTimeout(() => {
    showStage(stageInputs[current + 1])
    updatePlayback()
  }, stageDuration)
}

function pausePlayback() {
  paused = true
  updatePlayback()
}

function showStage(input, animate = true) {
  const active = stageInputs.indexOf(input)
  const stage = journeyStages[input.value]
  input.checked = true
  stageInputs.forEach((radio, index) =>
    radio.closest('label').classList.toggle('is-past', index < active),
  )
  journeyFacts.replaceChildren(
    ...stage.facts.map(([label, value]) => {
      const group = document.createElement('div')
      const term = document.createElement('dt')
      term.textContent = label
      const detail = document.createElement('dd')
      detail.textContent = value
      group.append(term, detail)
      return group
    }),
  )
  journeyNext.querySelector('span').textContent = stage.next
  if (animate && !reducedMotion.matches) {
    journeyFacts.animate?.([{ opacity: 0.25 }, { opacity: 1 }], {
      duration: 360,
      easing: 'ease-out',
    })
  }
}
stageInputs.forEach((input) => {
  input.addEventListener('focus', pausePlayback)
  input.addEventListener('click', pausePlayback)
  input.addEventListener('change', () => {
    pausePlayback()
    showStage(input)
  })
})
journeyNext.addEventListener('click', () => {
  paused = true
  journeyFacts.setAttribute('aria-live', 'polite')
  showStage(stageInputs[(currentStage() + 1) % stageInputs.length])
  updatePlayback()
})
journeyNext.addEventListener('focus', pausePlayback)
playback.addEventListener('click', () => {
  if (currentStage() === stageInputs.length - 1) {
    paused = false
    showStage(stageInputs[0])
  } else {
    paused = !paused
  }
  updatePlayback()
})
showStage(stageInputs[currentStage()], false)
journeyNext.hidden = false
updatePlayback()
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(([entry]) => {
    mapInView = entry.intersectionRatio >= 0.4
    updatePlayback()
  }, { threshold: 0.4 })
  observer.observe(journeyMap)
}
document.addEventListener('visibilitychange', updatePlayback)
reducedMotion.addEventListener('change', updatePlayback)

const wreath = example.products.find((product) => product.id === 'w1')
const seller = example.staff.find((person) => person.id === 'a')
const less = document.querySelector('#sale-less')
const more = document.querySelector('#sale-more')
let quantity = 1

function showSale(units) {
  quantity = Math.max(1, Math.min(wreath.stock, units))
  const simulated = apply(example, {
    type: 'sale',
    token: 'landing-example',
    staff: seller.id,
    lines: [{ sku: wreath.id, qty: quantity }],
  })
  const sale = simulated.orders[0]
  const remaining = simulated.products.find(
    (product) => product.id === wreath.id,
  ).stock
  document.querySelector('#sale-quantity').value = String(quantity)
  document.querySelector('#sale-price').textContent = money(wreath.price)
  document.querySelector('#sale-stock').textContent = remaining + ' шт.'
  document.querySelector('#sale-pay').textContent = money(
    sale.pay.flat + sale.pay.bonus,
  )
  document.querySelector('#sale-revenue').textContent =
    '+' + money(orderAmount(sale))
  document.querySelector('#pay-formula').textContent =
    'Ставка ' +
    money(sale.pay.flat) +
    ' и ' +
    sale.pay.rate +
    ' % от продажи (' +
    money(sale.pay.bonus) +
    ').'
  document.querySelector('#stock-explanation').textContent =
    remaining <= wreath.min
      ? 'До продажи было ' +
        wreath.stock +
        ' шт. При таком остатке CRM покажет товар в списке на пополнение.'
      : 'До продажи было ' +
        wreath.stock +
        ' шт. В журнале движений видно, по какой продаже списан товар.'
  less.disabled = quantity === 1
  more.disabled = quantity === wreath.stock
}
less.addEventListener('click', () => showSale(quantity - 1))
more.addEventListener('click', () => showSale(quantity + 1))
showSale(quantity)

// Leave keyboard handling, focus and the open state to the native disclosure.
for (const item of document.querySelectorAll('#faq details')) {
  const answer = item.querySelector('.faq-answer')
  let animation = null
  let expanding = false

  item.querySelector('summary').addEventListener('click', (event) => {
    if (!answer.animate || reducedMotion.matches) return

    event.preventDefault()
    const currentHeight = item.open ? answer.getBoundingClientRect().height : 0
    expanding = animation ? !expanding : !item.open
    animation?.cancel()

    item.open = true
    item.classList.toggle('is-closing', !expanding)
    const motion = answer.animate(
      [
        { height: currentHeight + 'px' },
        { height: (expanding ? answer.scrollHeight : 0) + 'px' },
      ],
      { duration: 220, easing: 'cubic-bezier(.2,.7,.3,1)' },
    )
    animation = motion
    motion.onfinish = () => {
      if (motion !== animation) return
      item.open = expanding
      item.classList.remove('is-closing')
      animation = null
    }
  })
}
