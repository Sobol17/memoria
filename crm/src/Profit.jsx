import React, { useState } from 'react'
import { App, InputNumber } from 'antd'
import { EditOutlined } from '@ant-design/icons'
import { code, dateText, money, orderEconomics } from './model.js'
import { estimate, margin } from './costs.js'
import { totalOf } from './workforce.js'
import { GridTable, linkToOrder } from './ui.jsx'
import { Editor } from './Teams.jsx'

function CostsEditor({ state, order, commit, close }) {
  const [costs, setCosts] = useState(() => order.costs || estimate(order.lines))
  const { message } = App.useApp()
  const result = orderEconomics(state, { ...order, costs })
  async function save() {
    await commit({ type: 'costs', id: order.id, rev: order.rev, costs })
    message.success('Расходы по заказу сохранены')
  }
  const input = (name, value, onChange) => (
    <InputNumber
      aria-label={name}
      controls={false}
      min={0}
      max={100000000}
      precision={2}
      suffix="₽"
      value={value}
      onChange={onChange}
    />
  )
  return (
    <Editor
      title={'Расходы · ' + code(order)}
      label="Сохранить расходы"
      save={save}
      close={close}
    >
      <p className="muted">
        Укажите закупочную цену за единицу и прямые затраты на услуги. В демо
        подставлены примерные суммы. Цены для заказчика останутся прежними.
      </p>
      {order.lines.map((row) => (
        <div className="crew-line" key={row.sku}>
          <span>
            {row.name}
            <small>
              {row.qty} {row.unit} · {money(row.qty * costs.unit[row.sku])}
            </small>
          </span>
          {input('Себестоимость · ' + row.name, costs.unit[row.sku], (value) =>
            setCosts({ ...costs, unit: { ...costs.unit, [row.sku]: value } }),
          )}
        </div>
      ))}
      <div className="crew-line">
        <span>
          Транспорт<small>Сверх расходов в смете</small>
        </span>
        {input('Транспорт', costs.transport, (transport) =>
          setCosts({ ...costs, transport }),
        )}
      </div>
      <div className="crew-line">
        <span>Прочие расходы</span>
        {input('Прочие расходы', costs.other, (other) =>
          setCosts({ ...costs, other }),
        )}
      </div>
      <div className="expense-preview" aria-live="polite">
        <span>Зарплата {money(result.payroll)}</span>
        <strong>
          Прибыль {money(result.profit)} · {result.margin}
        </strong>
      </div>
    </Editor>
  )
}

export function OrderProfit({ state, order, commit }) {
  const [editing, setEditing] = useState(null)
  if (order.status === 'cancelled' || !order.lines.length) return null
  const result = orderEconomics(state, order)
  const forecast = order.status !== 'done'
  return (
    <section className="panel profit-panel">
      <div className="panel-head">
        <h2>Рентабельность заказа</h2>
        <button className="button small" onClick={() => setEditing(order)}>
          <EditOutlined />
          {result ? 'Изменить расходы' : 'Указать расходы'}
        </button>
      </div>
      {result ? (
        <>
          <div className="profit-layout">
            <div
              className={'profit-total' + (result.profit < 0 ? ' loss' : '')}
            >
              <span>{forecast ? 'Прогноз прибыли' : 'Прибыль по заказу'}</span>
              <strong>{money(result.profit)}</strong>
              <b>Рентабельность · {result.margin}</b>
              <p>
                Выручка {money(result.revenue)}
                <br />
                Прямые расходы {money(result.total)}
              </p>
            </div>
            <dl className="detail-pairs">
              {[
                ['Закупка товаров', result.goods],
                ['Себестоимость услуг', result.services],
                ['Зарплата', result.payroll],
                ['Транспорт', result.transport],
                ['Прочие расходы', result.other],
              ].map(([label, amount]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{money(amount)}</dd>
                </div>
              ))}
            </dl>
          </div>
          <p className="team-note">
            {forecast
              ? 'В прогнозе учтены текущие ставки.'
              : 'Зарплата учтена по начислениям при закрытии.'}{' '}
            Рентабельность — доля прибыли в выручке после скидки. Общие расходы
            бюро и налоги не учтены.
          </p>
        </>
      ) : (
        <p className="team-note">
          Для этого заказа ещё не указана себестоимость. Заполните расходы,
          чтобы рассчитать прибыль.
        </p>
      )}
      {editing && (
        <CostsEditor
          state={state}
          order={editing}
          commit={commit}
          close={() => setEditing(null)}
        />
      )}
    </section>
  )
}

export function ProfitReport({ state, orders }) {
  const [losses, setLosses] = useState(false)
  const rows = orders.map((order) => ({
    order,
    result: orderEconomics(state, order),
  }))
  const visible = losses
    ? rows.filter(({ result }) => result?.profit < 0)
    : rows
  const measured = visible.map(({ result }) => result).filter(Boolean)
  const profit = totalOf(measured, 'profit')
  const revenue = totalOf(measured, 'revenue')
  return (
    <section className="panel profit-panel">
      <div className="panel-head">
        <h2>Рентабельность заказов</h2>
        <div className="switcher">
          <button aria-pressed={!losses} onClick={() => setLosses(false)}>
            Все
          </button>
          <button aria-pressed={losses} onClick={() => setLosses(true)}>
            Убыточные
          </button>
        </div>
      </div>
      {measured.length > 0 && (
        <div className="profit-summary">
          <span>
            {losses ? 'По убыточным заказам' : 'Прибыль за период'}{' '}
            <b>{money(profit)}</b>
          </span>
          <span>
            Рентабельность <b>{margin(profit, revenue)}</b>
          </span>
          <span>
            Прямые расходы <b>{money(totalOf(measured, 'total'))}</b>
          </span>
        </div>
      )}
      {rows.some(({ result }) => !result) && (
        <p className="team-note">
          В итог не включены заказы без себестоимости. Укажите расходы в их
          карточках.
        </p>
      )}
      <GridTable
        headers={['Заказ', 'Выручка', 'Расходы', 'Прибыль', 'Рентабельность']}
        empty={
          losses
            ? 'Убыточных заказов с указанными расходами нет'
            : 'За период нет завершённых заказов'
        }
        rows={visible.map(({ order, result }) => (
          <tr key={order.id}>
            <td>
              {linkToOrder(order, code(order) + ' · ' + order.client)}
              <small>
                {dateText(order.closed)} · {order.type}
              </small>
            </td>
            {result ? (
              <>
                <td data-label="Выручка">{money(result.revenue)}</td>
                <td data-label="Расходы">{money(result.total)}</td>
                <td
                  data-label="Прибыль"
                  className={
                    'numeric ' + (result.profit < 0 ? 'negative' : 'positive')
                  }
                >
                  {money(result.profit)}
                </td>
                <td>
                  <span
                    className={'pill ' + (result.profit < 0 ? 'low' : 'done')}
                  >
                    {result.margin}
                  </span>
                </td>
              </>
            ) : (
              <td colSpan={4}>{linkToOrder(order, 'Указать расходы')}</td>
            )}
          </tr>
        ))}
      />
    </section>
  )
}
