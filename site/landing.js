import { startMotion, refreshSale, reducedMotion } from './motion.js'
import { setupShowreel } from './showreel.js'
import {
  apply,
  seed,
  money,
  orderAmount,
  orderEconomics,
} from '../crm/src/model.js'

// Run the example on a fresh in-memory copy of the same catalogue and payroll model as the CRM.
const example = seed()
const journeyOrder = example.orders.find((order) => order.id === 1044)
const result = orderEconomics(example, journeyOrder)
document.querySelector('#sample-profit').textContent = money(result.profit)
document.querySelector('#sample-cost').textContent = money(result.total)
document.querySelector('#sample-margin').textContent = result.margin
document.querySelector('.margin-arc').style.strokeDasharray =
  (result.profit / result.revenue) * 100 + ' 100'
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
const journeyFacts = document.querySelector('#journey-facts')
const journeyNext = document.querySelector('#journey-next')

function currentStage() {
  return stageInputs.findIndex((input) => input.checked)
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
  input.addEventListener('change', () => showStage(input))
})
journeyNext.addEventListener('click', () => {
  showStage(stageInputs[(currentStage() + 1) % stageInputs.length])
})
showStage(stageInputs[currentStage()], false)
journeyNext.hidden = false

const wreath = example.products.find((product) => product.id === 'w1')
const seller = example.staff.find((person) => person.id === 'a')
const less = document.querySelector('#sale-less')
const more = document.querySelector('#sale-more')
let quantity = 1

function showSale(units) {
  const changed = quantity !== units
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
  if (changed) refreshSale()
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

setupShowreel()
startMotion()
