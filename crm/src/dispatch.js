import dayjs from 'dayjs'

export function defaultResources() {
  return {
    vehicle: ['Катафалк № 1', 'Катафалк № 2'],
    hall: ['Малый зал', 'Большой зал'],
  }
}

export const activeOrder = (order) =>
  ['new', 'work', 'issued'].includes(order.status)
export const overlaps = (a, b) =>
  a.date === b.date && a.start < b.end && b.start < a.end
export const slotText = (slot) => slot.start + '–' + slot.end
export const sharedCrew = (a, b) =>
  a &&
  b &&
  ((a.id && a.id === b.id) || a.members.some((id) => b.members.includes(id)))

export function addResource(state, { kind, name }) {
  if (!['vehicle', 'hall'].includes(kind))
    throw new Error('Выберите вид ресурса.')
  const title = name?.trim().replace(/\s+/g, ' ')
  if (!title) throw new Error('Укажите название.')
  if (
    state.resources[kind].some(
      (item) => item.toLowerCase() === title.toLowerCase(),
    )
  )
    throw new Error('Такое название уже есть в списке.')
  state.resources[kind].push(title)
}

export function conflicts(orders, order) {
  const slot = order.booking
  if (!slot) return []
  return orders.flatMap((other) => {
    if (
      other.id === order.id ||
      !activeOrder(other) ||
      !other.booking ||
      !overlaps(slot, other.booking)
    )
      return []
    const resources = []
    if (sharedCrew(order.team, other.team))
      resources.push(
        order.team.id === other.team.id
          ? 'бригада «' + order.team.name + '»'
          : 'общие сотрудники бригад',
      )
    for (const key of ['vehicle', 'hall']) {
      if (slot[key] && other.booking[key] === slot[key])
        resources.push(slot[key])
    }
    return resources.length
      ? [
          'М-' +
            other.id +
            ' (' +
            slotText(other.booking) +
            ') — ' +
            resources.join(', '),
        ]
      : []
  })
}

export function validateBooking(state, order) {
  const b = order.booking
  if (!b) return
  const time = /^([01]\d|2[0-3]):[0-5]\d$/
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(b.date) ||
    dayjs(b.date).format('YYYY-MM-DD') !== b.date
  )
    throw new Error('Укажите дату выезда.')
  if (!time.test(b.start) || !time.test(b.end) || b.start >= b.end)
    throw new Error('Окончание должно быть позже начала в пределах одного дня.')
  if (!order.team && !b.vehicle && !b.hall)
    throw new Error('Выберите хотя бы одну бригаду, машину или зал.')
  for (const key of ['vehicle', 'hall']) {
    if (b[key] && !state.resources[key].includes(b[key]))
      throw new Error('Проверьте выбранный зал и катафалк.')
  }
  const busy = conflicts(state.orders, order)
  if (busy.length) throw new Error('Пересечение с заявкой ' + busy.join('. '))
}
