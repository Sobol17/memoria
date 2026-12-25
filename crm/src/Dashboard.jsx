import React, { useState } from 'react'
import dayjs from 'dayjs'
import { ProfitReport } from './Profit.jsx'
import { totalOf } from './workforce.js'
import {
  BarChartOutlined,
  FileDoneOutlined,
  FolderOpenOutlined,
  InboxOutlined,
  CalendarOutlined,
  ProfileOutlined,
  RightOutlined,
} from '@ant-design/icons'
import {
  code,
  money,
  report,
  sum,
  today,
  TYPES,
  RETAIL,
  orderAmount,
  dateText,
} from './model.js'
import {
  Heading,
  GridTable,
  NewButton,
  Stats,
  Period,
  pill,
  NoRows,
  linkToOrder,
} from './ui.jsx'

export function Overview({ state, newOrder }) {
  const data = report(state, 30),
    open = state.orders.filter((o) =>
      ['new', 'work', 'issued'].includes(o.status),
    )
  const low = state.products.filter(
    (p) => p.kind === 'goods' && p.stock <= p.min,
  )
  const upcoming = open
    .filter((o) => o.ceremony && o.ceremony >= today())
    .sort((a, b) => a.ceremony.localeCompare(b.ceremony))[0]
  return (
    <>
      <Heading
        title="Обзор бюро"
        sub="Заявки, ближайшая церемония и показатели за последние 30 дней."
        action={<NewButton onClick={newOrder} />}
      />
      <Stats
        items={[
          [
            'Активные заявки',
            open.length,
            'до завершения заказа',
            FolderOpenOutlined,
          ],
          [
            'Оформлено договоров',
            data.issued.length,
            'за 30 дней',
            FileDoneOutlined,
          ],
          [
            'Выручка',
            money(data.revenue),
            'по завершённым заказам',
            BarChartOutlined,
          ],
        ]}
      />
      <div className="overview-layout">
        <section className="panel">
          <div className="panel-head">
            <h2>Последние заявки</h2>
            <a href="#orders">Все заявки</a>
          </div>
          <GridTable
            headers={['Заявка', 'Заказчик', 'Статус']}
            rows={state.orders
              .filter((o) => o.type !== RETAIL)
              .slice(0, 6)
              .map((o) => (
                <tr key={o.id}>
                  <td>
                    <a className="reference" href={'#order/' + o.id}>
                      {code(o)}
                    </a>
                    <small>{dateText(o.created)}</small>
                  </td>
                  <td>
                    {linkToOrder(o, o.client)}
                    <small>{o.type}</small>
                  </td>
                  <td>{pill(o.status)}</td>
                </tr>
              ))}
          />
        </section>
        <aside className="overview-rail">
          <section className="ceremony-card">
            <CalendarOutlined />
            <h2>Ближайшая церемония</h2>
            {upcoming ? (
              <>
                <strong>{dateText(upcoming.ceremony)}</strong>
                <p>
                  {upcoming.deceased} <br />
                  {upcoming.place}
                  <br />
                  {upcoming.team?.name || 'Бригада не назначена'}
                </p>
                <a href={'#order/' + upcoming.id}>Заявка {code(upcoming)}</a>
              </>
            ) : (
              <p>В активных заявках пока нет предстоящих церемоний.</p>
            )}
          </section>
          <section className="panel compact">
            <h2>Пополнить склад</h2>
            {low.length ? (
              low.map((p) => (
                <div className="low-item" key={p.id}>
                  <span>{p.name}</span>
                  <b>{p.stock} шт.</b>
                </div>
              ))
            ) : (
              <p>Все остатки выше минимума.</p>
            )}
            <a className="text-link" href="#stock">
              Перейти на склад
            </a>
          </section>
        </aside>
      </div>
    </>
  )
}
function Trend({ completed, days }) {
  const end = dayjs(today()),
    earliest = completed.map((o) => o.closed).sort()[0]
  const length =
    days || (earliest ? Math.max(7, end.diff(dayjs(earliest), 'day') + 1) : 7)
  const step = Math.max(1, Math.ceil(length / 8)),
    start = end.subtract(length - 1, 'day')
  const bins = []
  for (let i = 0; i < length; i += step) {
    const from = start.add(i, 'day'),
      to = start.add(Math.min(i + step - 1, length - 1), 'day')
    const amount = sum(
      completed
        .filter(
          (o) =>
            o.closed >= from.format('YYYY-MM-DD') &&
            o.closed <= to.format('YYYY-MM-DD'),
        )
        .map(orderAmount),
    )
    bins.push({ label: from.format('DD.MM'), to: to.format('DD.MM'), amount })
  }
  const max = Math.max(1, ...bins.map((b) => b.amount))
  return (
    <div
      className="plot"
      role="img"
      aria-label={
        'Выручка по датам: ' +
        bins.map((b) => b.label + ' — ' + money(b.amount)).join(', ')
      }
    >
      {bins.map((b) => (
        <div
          className="plot-col"
          key={b.label + b.to}
          title={b.label + ' – ' + b.to + ' · ' + money(b.amount)}
        >
          <div className="bar-area">
            <div
              className="bar"
              style={{ height: Math.max(1, (b.amount / max) * 100) + '%' }}
            >
              {b.amount > 0 && (
                <small>
                  {new Intl.NumberFormat('ru-RU', {
                    notation: 'compact',
                  }).format(b.amount)}
                </small>
              )}
            </div>
          </div>
          <span>{b.label}</span>
        </div>
      ))}
    </div>
  )
}
export function Analytics({ state }) {
  const [days, setDays] = useState(30),
    data = report(state, days)
  const wages = totalOf(data.entries, 'total')
  const share = (part, total) =>
    total
      ? ((100 * part) / total).toLocaleString('ru-RU', {
          maximumFractionDigits: 1,
        }) + ' %'
      : '—'
  const breakdown = [...TYPES, RETAIL].map((type) => {
    const rows = data.completed.filter((o) => o.type === type)
    return { type, count: rows.length, total: sum(rows.map(orderAmount)) }
  })
  return (
    <>
      <Heading
        title="Аналитика"
        sub="Выручка учитывается в день завершения заказа."
        action={<Period value={days} onChange={setDays} />}
      />
      <Stats
        items={[
          ['Выручка', money(data.revenue), 'по завершённым заказам'],
          ['Средний чек', money(data.average), 'выручка на завершённый заказ'],
          ['Новые заявки', data.created.length, 'поступили за период'],
        ]}
      />
      <div className="chart-layout">
        <section className="panel">
          <div className="panel-head">
            <h2>Динамика выручки</h2>
            <span className="muted">₽</span>
          </div>
          {data.completed.length ? (
            <Trend completed={data.completed} days={days} />
          ) : (
            <NoRows text="За период нет завершённых заказов" />
          )}
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2>Заказы за период</h2>
          </div>
          <dl className="funnel">
            {[
              ['Поступило заявок', data.created.length],
              ['Оформлено договоров', data.issued.length],
              ['Завершено заказов', data.completed.length],
            ].map(([label, n]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{n}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
      <ProfitReport state={state} orders={data.completed} />
      <section className="panel">
        <div className="panel-head">
          <h2>Выезды бригад</h2>
          <a href="#teams">Все бригады</a>
        </div>
        <GridTable
          headers={[
            'Бригада',
            'Выезды',
            'Выручка заказов',
            'Начислено бригаде',
            'За выезд',
            'Доля в выручке',
          ]}
          empty="Создайте бригаду и назначьте её на выезд."
          rows={state.teams.map((team) => {
            const orders = data.completed.filter((o) => o.team?.id === team.id)
            const revenue = sum(orders.map(orderAmount))
            const cost = totalOf(
              data.entries.filter((row) => row.team?.id === team.id),
              'total',
            )
            return (
              <tr key={team.id}>
                <td>
                  <strong>{team.name}</strong>
                </td>
                <td>{orders.length}</td>
                <td>{money(revenue)}</td>
                <td>{money(cost)}</td>
                <td>{orders.length ? money(cost / orders.length) : '—'}</td>
                <td className="numeric">{share(cost, revenue)}</td>
              </tr>
            )
          })}
        />
        <p className="team-note">
          По всему бюро с учётом ответственных и продавцов начислено{' '}
          <b>{money(wages)}</b>
          {data.revenue > 0 && <> · {share(wages, data.revenue)} выручки</>}.
        </p>
      </section>
      <section className="panel">
        <div className="panel-head">
          <h2>По видам заказов</h2>
        </div>
        <GridTable
          headers={[
            'Вид заказа',
            'Завершено заказов',
            'Выручка',
            'Доля выручки',
          ]}
          rows={breakdown.map((b) => (
            <tr key={b.type}>
              <td>{b.type}</td>
              <td>{b.count}</td>
              <td className="numeric">{money(b.total)}</td>
              <td>
                {data.revenue ? Math.round((b.total / data.revenue) * 100) : 0}{' '}
                %
              </td>
            </tr>
          ))}
        />
      </section>
    </>
  )
}
