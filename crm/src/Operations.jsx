import React, { useState } from 'react'
import { Input, InputNumber, Modal, Select } from 'antd'
import {
  InboxOutlined,
  PlusOutlined,
  SearchOutlined,
  EditOutlined,
  FileExcelOutlined,
} from '@ant-design/icons'
import { code, dateText, money, report, sum, orderAmount } from './model.js'
import { Heading, GridTable, Period, Stats, linkToOrder } from './ui.jsx'
import RetailForm from './RetailForm.jsx'
import { download } from './document.js'

export function Stock({ state, commit }) {
  const [view, setView] = useState('goods'),
    [query, setQuery] = useState(''),
    [filter, setFilter] = useState('all'),
    [receipt, setReceipt] = useState(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const [sale, setSale] = useState(false)
  const goods = state.products.filter((p) => p.kind === 'goods')
  const shown = goods.filter(
    (p) =>
      (filter === 'all' || p.stock <= p.min) &&
      [p.name, p.group].join(' ').toLowerCase().includes(query.toLowerCase()),
  )
  function openReceipt(sku = goods[0].id) {
    setReceipt({ sku, qty: 1, note: '' })
    setError('')
  }
  async function post(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await commit({ type: 'receipt', ...receipt })
      setReceipt(null)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <Heading
        title="Склад"
        sub="Остатки ритуальной атрибутики и история поступлений и продаж."
        action={
          <div className="action-strip">
            <button className="button" onClick={() => openReceipt()}>
              <PlusOutlined />
              Принять товар
            </button>
            <button className="button primary" onClick={() => setSale(true)}>
              Продать товар
            </button>
          </div>
        }
      />
      <Stats
        items={[
          ['Позиций каталога', goods.length, 'товарных наименований'],
          [
            'На складе',
            sum(goods.map((p) => p.stock)) + ' шт.',
            'по всем товарам',
          ],
          [
            'Требуют пополнения',
            goods.filter((p) => p.stock <= p.min).length,
            'остаток на минимуме или ниже',
          ],
        ]}
      />
      <section className="panel">
        <div className="panel-head">
          <div className="switcher">
            {[
              ['goods', 'Остатки'],
              ['moves', 'Движения'],
              ['sales', 'Продажи'],
            ].map(([id, label]) => (
              <button
                key={id}
                aria-pressed={view === id}
                onClick={() => setView(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {view === 'goods' ? (
          <>
            <div className="table-tools">
              <Input
                aria-label="Поиск по складу"
                allowClear
                prefix={<SearchOutlined />}
                placeholder="Товар или категория"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <Select
                aria-label="Фильтр остатков"
                value={filter}
                onChange={setFilter}
                options={[
                  { value: 'all', label: 'Все остатки' },
                  { value: 'low', label: 'Требуют пополнения' },
                ]}
              />
            </div>
            <GridTable
              headers={[
                'Товар',
                'Категория',
                'Цена продажи',
                'Остаток',
                'Мин. остаток',
                'Поступление',
              ]}
              rows={shown.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.name}</strong>
                  </td>
                  <td>{p.group}</td>
                  <td>{money(p.price)}</td>
                  <td>
                    <span
                      className={'pill ' + (p.stock <= p.min ? 'low' : 'done')}
                    >
                      {p.stock} шт.
                    </span>
                  </td>
                  <td>{p.min} шт.</td>
                  <td>
                    <button
                      className="text-button"
                      onClick={() => openReceipt(p.id)}
                    >
                      Принять
                    </button>
                  </td>
                </tr>
              ))}
            />
          </>
        ) : view === 'sales' ? (
          <GridTable
            headers={['Продажа', 'Дата', 'Покупатель', 'Сумма']}
            empty="Розничные продажи появятся здесь после оформления."
            rows={state.orders
              .filter((o) => o.saleToken)
              .map((o) => (
                <tr key={o.id}>
                  <td>{linkToOrder(o, code(o))}</td>
                  <td>{dateText(o.closed)}</td>
                  <td>{o.client}</td>
                  <td>{money(orderAmount(o))}</td>
                </tr>
              ))}
          />
        ) : (
          <GridTable
            headers={['Дата', 'Товар', 'Количество', 'Основание']}
            rows={state.moves.map((m, i) => (
              <tr key={i}>
                <td>{dateText(m.date)}</td>
                <td>{state.products.find((p) => p.id === m.sku).name}</td>
                <td className={m.qty > 0 ? 'positive' : ''}>
                  {m.qty > 0 ? '+' : ''}
                  {m.qty} шт.
                </td>
                <td>{m.note}</td>
              </tr>
            ))}
          />
        )}
      </section>
      {sale && (
        <RetailForm
          state={state}
          commit={commit}
          close={() => setSale(false)}
          onSold={() => {
            setSale(false)
            setView('sales')
          }}
        />
      )}
      {receipt && (
        <Modal
          open
          title="Поступление на склад"
          footer={null}
          onCancel={() => setReceipt(null)}
        >
          <form className="entry-form" onSubmit={post}>
            <label className="field">
              Товар
              <Select
                aria-label="Товар для поступления"
                value={receipt.sku}
                onChange={(sku) => setReceipt({ ...receipt, sku })}
                options={goods.map((p) => ({ value: p.id, label: p.name }))}
              />
            </label>
            <label className="field">
              Количество
              <InputNumber
                aria-label="Количество поступления"
                min={1}
                max={100000}
                precision={0}
                value={receipt.qty}
                onChange={(qty) => setReceipt({ ...receipt, qty })}
              />
            </label>
            <label className="field">
              Основание
              <Input
                value={receipt.note}
                placeholder="Например, накладная № 14"
                onChange={(e) =>
                  setReceipt({ ...receipt, note: e.target.value })
                }
              />
            </label>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="form-actions">
              <button className="button primary" disabled={busy}>
                <InboxOutlined />
                Оприходовать
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}

async function exportPayroll(rows) {
  const { default: ExcelJS } = await import('exceljs')
  const book = new ExcelJS.Workbook()
  const ws = book.addWorksheet('Ведомость')
  ws.columns = [
    { header: 'Сотрудник', key: 'name', width: 27 },
    { header: 'Заказов', key: 'count', width: 12 },
    { header: 'Ставки, ₽', key: 'base', width: 17 },
    { header: 'Проценты, ₽', key: 'bonus', width: 17 },
    { header: 'Начислено, ₽', key: 'total', width: 19 },
  ]
  rows.forEach((r) =>
    ws.addRow({
      name: r.name,
      count: r.rows.length,
      base: r.flatTotal,
      bonus: r.bonus,
      total: r.total,
    }),
  )
  ws.getRow(1).font = { bold: true }
  const detail = book.addWorksheet('По заказам')
  detail.columns = [
    { header: 'Договор', width: 16 },
    { header: 'Дата завершения', width: 20 },
    { header: 'Сотрудник', width: 26 },
    { header: 'Сумма заказа, ₽', width: 20 },
    { header: 'Ставка, ₽', width: 15 },
    { header: 'Процент', width: 12 },
    { header: 'Премия, ₽', width: 15 },
  ]
  rows.forEach((r) =>
    r.rows.forEach((o) =>
      detail.addRow([
        code(o),
        dateText(o.closed),
        r.name,
        orderAmount(o),
        o.pay.flat,
        o.pay.rate,
        o.pay.bonus,
      ]),
    ),
  )
  download(
    new Blob([await book.xlsx.writeBuffer()], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    'Мемория — ведомость.xlsx',
  )
}
export function Payroll({ state, commit, notify }) {
  const [days, setDays] = useState(30),
    [rate, setRate] = useState(null),
    [person, setPerson] = useState(null),
    [err, setErr] = useState(''),
    [busy, setBusy] = useState(false)
  const { payroll } = report(state, days)
  const active = payroll.find((p) => p.id === person)
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await commit({
        type: 'rate',
        staff: rate.id,
        flat: rate.flat,
        rate: rate.rate,
      })
      setRate(null)
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <Heading
        title="Зарплата"
        sub="Ставка за завершённый заказ и процент от стоимости заказа после скидки."
        action={<Period value={days} onChange={setDays} />}
      />
      <Stats
        items={[
          [
            'Начислено',
            money(sum(payroll.map((p) => p.total))),
            'за выбранный период',
          ],
          [
            'По ставкам',
            money(sum(payroll.map((p) => p.flatTotal))),
            'фиксированная часть',
          ],
          [
            'Проценты',
            money(sum(payroll.map((p) => p.bonus))),
            'переменная часть',
          ],
        ]}
      />
      <section className="panel">
        <div className="panel-head">
          <h2>Ведомость сотрудников</h2>
          <button
            className="button small"
            onClick={() =>
              exportPayroll(payroll).catch((e) => notify(e.message))
            }
          >
            <FileExcelOutlined />
            Скачать Excel
          </button>
        </div>
        <GridTable
          headers={[
            'Сотрудник',
            'Заказов',
            'Ставки',
            'Проценты',
            'Начислено',
            'Детализация',
          ]}
          rows={payroll.map((p) => (
            <tr key={p.id}>
              <td>
                <strong>{p.name}</strong>
                <small>{p.role}</small>
              </td>
              <td>{p.rows.length}</td>
              <td>{money(p.flatTotal)}</td>
              <td>{money(p.bonus)}</td>
              <td className="numeric">{money(p.total)}</td>
              <td>
                <button className="text-button" onClick={() => setPerson(p.id)}>
                  По заказам
                </button>
              </td>
            </tr>
          ))}
        />
      </section>
      <section className="panel">
        <div className="panel-head">
          <h2>Ставки сотрудников</h2>
        </div>
        <GridTable
          headers={['Сотрудник', 'За заказ', 'Процент от заказа', 'Действие']}
          rows={state.staff.map((p) => (
            <tr key={p.id}>
              <td>{p.name}</td>
              <td>{money(p.flat)}</td>
              <td>{p.rate} %</td>
              <td>
                <button
                  className="text-button"
                  onClick={() => {
                    setRate({ ...p })
                    setErr('')
                  }}
                >
                  <EditOutlined /> Изменить
                </button>
              </td>
            </tr>
          ))}
        />
      </section>
      {active && (
        <Modal
          open
          width={750}
          title={'Начисления · ' + active.name}
          onCancel={() => setPerson(null)}
          footer={null}
        >
          <GridTable
            headers={['Заказ', 'Завершён', 'Ставка', 'Премия', 'Начислено']}
            rows={active.rows.map((o) => (
              <tr key={o.id}>
                <td>
                  <a href={'#order/' + o.id}>{code(o)}</a>
                </td>
                <td>{dateText(o.closed)}</td>
                <td>{money(o.pay.flat)}</td>
                <td>
                  {money(o.pay.bonus)} ({o.pay.rate} %)
                </td>
                <td>{money(o.pay.flat + o.pay.bonus)}</td>
              </tr>
            ))}
          />
        </Modal>
      )}
      {rate && (
        <Modal
          open
          title={'Ставка · ' + rate.name}
          onCancel={() => setRate(null)}
          footer={null}
        >
          <form className="entry-form" onSubmit={submit}>
            <p>Новые ставки применяются при завершении следующих заказов.</p>
            <label className="field">
              За заказ, ₽
              <InputNumber
                min={0}
                precision={2}
                value={rate.flat}
                onChange={(flat) => setRate({ ...rate, flat })}
              />
            </label>
            <label className="field">
              Процент от заказа
              <InputNumber
                min={0}
                max={100}
                precision={2}
                value={rate.rate}
                onChange={(value) => setRate({ ...rate, rate: value })}
              />
            </label>
            {err && (
              <p className="error" role="alert">
                {err}
              </p>
            )}
            <div className="form-actions">
              <button className="button primary" disabled={busy}>
                Сохранить ставку
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
