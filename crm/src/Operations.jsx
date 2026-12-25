import React, { useState } from 'react'
import { Input, InputNumber, Modal, Select } from 'antd'
import { InboxOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons'
import { code, dateText, money, sum, orderAmount } from './model.js'
import { Heading, GridTable, Stats, linkToOrder } from './ui.jsx'
import RetailForm from './RetailForm.jsx'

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
