import React, { useState } from 'react'
import { Input, InputNumber, Modal, Select } from 'antd'
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons'
import {
  blankOrder,
  lineFor,
  money,
  net,
  presetLines,
  SOURCES,
  TYPES,
} from './model.js'
import { options } from './ui.jsx'
import { TeamSelect } from './Teams.jsx'

function Field({ label, children, wide }) {
  return (
    <label className={'field' + (wide ? ' wide' : '')}>
      <span>{label}</span>
      {children}
    </label>
  )
}
export default function OrderForm({ state, order, close, save }) {
  const [data, set] = useState(() =>
    structuredClone(order || blankOrder(state)),
  )
  const [sku, setSku] = useState(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const change = (key, value) => set((prev) => ({ ...prev, [key]: value }))
  const text = (key, label, props = {}) => (
    <Field key={key} label={label}>
      <Input
        value={data[key]}
        onChange={(e) => change(key, e.target.value)}
        {...props}
      />
    </Field>
  )
  const pick = (key, label, choices) => (
    <Field label={label}>
      <Select
        aria-label={label}
        value={data[key]}
        options={choices}
        onChange={(v) => change(key, v)}
      />
    </Field>
  )
  function add() {
    if (!sku) return
    const existing = data.lines.find((row) => row.sku === sku)
    change(
      'lines',
      existing
        ? data.lines.map((row) =>
            row === existing ? { ...row, qty: row.qty + 1 } : row,
          )
        : [...data.lines, lineFor(state.products.find((p) => p.id === sku))],
    )
    setSku(null)
  }
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await save(data)
      close()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      open
      title={order ? 'Редактировать заявку' : 'Новая заявка'}
      width={780}
      onCancel={close}
      footer={null}
      maskClosable={false}
    >
      <form onSubmit={submit} className="entry-form">
        <h3>Заказчик</h3>
        <div className="fields">
          {text('client', 'ФИО заказчика', {
            required: true,
            autoFocus: true,
            placeholder: 'Фамилия, имя и отчество',
          })}
          {text('phone', 'Телефон', {
            required: true,
            type: 'tel',
            placeholder: '+7 (___) ___-__-__',
          })}
          {text('address', 'Адрес заказчика')}
          {pick('source', 'Источник', options(SOURCES))}
          {pick('type', 'Вид договора', options(TYPES))}
          {pick(
            'staff',
            'Ответственный',
            state.staff.map((p) => ({ value: p.id, label: p.name })),
          )}
        </div>
        <h3>Данные для договора</h3>
        <div className="fields">
          {text('deceased', 'ФИО усопшего')}
          {text(
            'place',
            data.type === 'Кремация' ? 'Крематорий или зал' : 'Место церемонии',
          )}
          {text('born', 'Дата рождения', { type: 'date' })}
          {text('died', 'Дата ухода', { type: 'date' })}
          {text('ceremony', 'Дата церемонии', { type: 'date' })}
          <TeamSelect
            state={state}
            order={data}
            value={data.team}
            onChange={(team) => change('team', team)}
          />
          {data.type === 'Груз 200' && (
            <>
              {text('origin', 'Пункт отправления')}
              {text('destination', 'Пункт назначения')}
            </>
          )}
        </div>
        <div className="split-title">
          <h3>Товары и услуги</h3>
          <button
            type="button"
            className="text-button"
            onClick={() => {
              const present = new Set(data.lines.map((r) => r.sku))
              change('lines', [
                ...data.lines,
                ...presetLines(state, data.type).filter(
                  (r) => !present.has(r.sku),
                ),
              ])
            }}
          >
            Добавить из шаблона
          </button>
        </div>
        {data.lines.map((row) => (
          <div className="edit-line" key={row.sku}>
            <span>
              {row.name}
              <small>
                {money(row.price)} / {row.unit}
              </small>
            </span>
            <InputNumber
              aria-label={'Количество: ' + row.name}
              value={row.qty}
              min={1}
              max={100000}
              precision={0}
              onChange={(qty) =>
                change(
                  'lines',
                  data.lines.map((l) =>
                    l.sku === row.sku ? { ...l, qty } : l,
                  ),
                )
              }
            />
            <strong>{money(row.qty * row.price)}</strong>
            <button
              type="button"
              className="icon-btn"
              aria-label={'Удалить ' + row.name}
              onClick={() =>
                change(
                  'lines',
                  data.lines.filter((l) => l.sku !== row.sku),
                )
              }
            >
              <DeleteOutlined />
            </button>
          </div>
        ))}
        <div className="add-line">
          <Select
            aria-label="Позиция каталога"
            showSearch
            optionFilterProp="label"
            placeholder="Выберите товар или услугу"
            value={sku}
            onChange={setSku}
            options={state.products.map((p) => ({
              value: p.id,
              label: p.name + ' · ' + money(p.price) + ' / ' + p.unit,
            }))}
          />
          <button
            type="button"
            className="button"
            onClick={add}
            disabled={!sku}
          >
            <PlusOutlined />
            Добавить
          </button>
        </div>
        <div className="form-total">
          {pick(
            'discount',
            'Скидка',
            [0, 3, 5, 7].map((value) => ({ value, label: value + ' %' })),
          )}
          <div>
            <small>Итого по смете</small>
            <strong>{money(net(data.lines, data.discount))}</strong>
          </div>
        </div>
        <Field label="Комментарий">
          <Input.TextArea
            value={data.note}
            rows={2}
            onChange={(e) => change('note', e.target.value)}
          />
        </Field>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="button" onClick={close}>
            Отмена
          </button>
          <button className="button primary" disabled={busy}>
            {order ? 'Сохранить изменения' : 'Создать заявку'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
