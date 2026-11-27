import React, { useState } from 'react'
import { Input, InputNumber, Modal, Select } from 'antd'
import { DeleteOutlined } from '@ant-design/icons'
import { gross, lineFor, money } from './model.js'

export default function RetailForm({ state, commit, close, onSold }) {
  const goods = state.products.filter((p) => p.kind === 'goods')
  const [token] = useState(() =>
      Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),
    ),
    [staff, setStaff] = useState(state.staff[0].id),
    [client, setClient] = useState('')
  const [lines, setLines] = useState([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  function add(sku) {
    const p = goods.find((p) => p.id === sku)
    setLines((rows) =>
      rows.some((l) => l.sku === sku)
        ? rows.map((l) => (l.sku === sku ? { ...l, qty: l.qty + 1 } : l))
        : [...rows, lineFor(p)],
    )
  }
  async function sell(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await commit({ type: 'sale', token, client, staff, lines })
      onSold()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      open
      title="Розничная продажа"
      footer={null}
      onCancel={close}
      maskClosable={false}
    >
      <form onSubmit={sell} className="entry-form">
        <p>
          Продажа из салона сразу списывает товары и учитывается в выручке и
          зарплате продавца.
        </p>
        <label className="field">
          Продавец
          <Select
            aria-label="Продавец"
            value={staff}
            onChange={setStaff}
            options={state.staff.map((p) => ({ value: p.id, label: p.name }))}
          />
        </label>
        <label className="field">
          Покупатель
          <Input
            placeholder="Можно оставить пустым"
            value={client}
            onChange={(e) => setClient(e.target.value)}
          />
        </label>
        <label className="field">
          Товар
          <Select
            aria-label="Добавить товар в продажу"
            placeholder="Найти товар в каталоге"
            showSearch
            optionFilterProp="label"
            value={null}
            onChange={add}
            options={goods.map((p) => ({
              value: p.id,
              label: p.name + ' · ' + money(p.price) + ' · ' + p.stock + ' шт.',
              disabled: p.stock === 0,
            }))}
          />
        </label>
        {lines.map((row) => (
          <div className="edit-line" key={row.sku}>
            <span>
              {row.name}
              <small>{money(row.price)} / шт.</small>
            </span>
            <InputNumber
              aria-label={'Количество: ' + row.name}
              value={row.qty}
              min={1}
              precision={0}
              onChange={(qty) =>
                setLines(
                  lines.map((l) => (l.sku === row.sku ? { ...l, qty } : l)),
                )
              }
            />
            <button
              type="button"
              className="icon-btn"
              aria-label={'Убрать ' + row.name}
              onClick={() => setLines(lines.filter((l) => l.sku !== row.sku))}
            >
              <DeleteOutlined />
            </button>
          </div>
        ))}
        <div className="form-total">
          <span>К оплате</span>
          <strong>{money(gross(lines))}</strong>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button className="button" type="button" onClick={close}>
            Отмена
          </button>
          <button className="button primary" disabled={busy || !lines.length}>
            Оформить продажу
          </button>
        </div>
      </form>
    </Modal>
  )
}
