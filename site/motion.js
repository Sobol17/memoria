import { inView } from 'motion'
import { animate } from 'motion/mini'

const ease = [0.2, 0.75, 0.25, 1]
export const reducedMotion = window.matchMedia(
  '(prefers-reduced-motion: reduce)',
)
const active = new Set()

function play(target, frames, duration, delay = 0) {
  if (reducedMotion.matches || !Element.prototype.animate) return
  const animation = animate(target, frames, { duration, delay, ease })
  active.add(animation)
  animation.finished.then(() => active.delete(animation))
}

function rise(target, distance, duration, delay = 0) {
  play(
    target,
    {
      opacity: [0, 1],
      transform: ['translateY(' + distance + 'px)', 'none'],
    },
    duration,
    delay,
  )
}

export function startMotion() {
  if (!window.IntersectionObserver || !Element.prototype.animate) return

  reducedMotion.addEventListener?.('change', () => {
    if (reducedMotion.matches)
      active.forEach((animation) => animation.complete())
  })

  // Stagger only cards that actually share a row.
  const paired = window.matchMedia('(min-width: 681px)')
  const widePlans = window.matchMedia('(min-width: 881px)')
  inView('.workspace-card, .plan', (card) => {
    if (card.matches(':focus-within')) return
    let delay = 0
    if (card.matches('.plan')) {
      if (widePlans.matches) {
        delay = Array.from(card.parentElement.children).indexOf(card) * 0.075
      }
    } else if (paired.matches && card.matches(':nth-child(even)')) {
      delay = 0.085
    }
    rise(card, 22, 0.62, delay)
  })

  inView(
    '.section-heading, #process-title, .sale-example, .sale-result, #faq-title',
    (block) => {
      rise(block, 14, 0.52)
    },
  )

  // The examples can enter the viewport well after their card on short screens.
  inView(
    '.contract-stack, .roster, .sample-agenda, .pay-bar, .margin-arc, .revenue-chart',
    (element) => {
      if (reducedMotion.matches) return
      if (element.matches('.pay-bar')) {
        play(element, { transform: ['scaleX(0)', 'none'] }, 0.75, 0.12)
      } else if (element.matches('.margin-arc')) {
        play(
          element,
          { strokeDasharray: ['0 100', element.style.strokeDasharray] },
          0.9,
          0.1,
        )
      } else if (element.matches('.revenue-chart')) {
        element.classList.add('chart-entered')
      } else if (element.matches('.contract-stack')) {
        rise(element, 20, 0.68, 0.12)
      } else {
        const rows = element.querySelectorAll('.roster > div, .agenda-slot b')
        rise(rows, 8, 0.45, (i) => 0.1 + i * 0.065)
      }
    },
  )

  if (!location.hash && window.scrollY === 0) {
    play(
      '.hero-content > *',
      { opacity: [0.6, 1], transform: ['translateY(12px)', 'none'] },
      0.6,
      (i) => i * 0.06,
    )
  }
}

export function refreshSale() {
  play(
    '.result-title strong',
    { opacity: [0.5, 1], transform: ['translateY(5px)', 'none'] },
    0.29,
  )
}
