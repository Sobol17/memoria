import React, { useState } from 'react'
import { App, Checkbox, Input, InputNumber, Modal, Select } from 'antd'
import {
  EditOutlined,
  PlusOutlined,
  UserAddOutlined,
  RightOutlined,
} from '@ant-design/icons'
import { code, dateText, money, orderAmount, report } from './model.js'
import { slotText } from './dispatch.js'
import { closingPay, sameDayOrders, totalOf } from './workforce.js'
import { GridTable, Heading, linkToOrder, NoRows } from './ui.jsx'

export function Editor({ title, label, close, save, children, disabled }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event) {
    event.preventDefault()
    if (busy || disabled) return
    setBusy(true)
    try {
      await save()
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
      title={title}
      onCancel={close}
      footer={null}
      maskClosable={false}
    >
      <form className="entry-form" onSubmit={submit}>
        {children}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="button" onClick={close}>
            Отмена
          </button>
          <button className="button primary" disabled={busy || disabled}>
            {label}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export function EmployeeEditor({ person, commit, close, onAdded }) {
  const [data, set] = useState(
    person || { name: '', role: '', flat: 1000, rate: 0 },
  )
  const { message } = App.useApp()
  const save = async () => {
    if (person) {
      await commit({
        type: 'rate',
        staff: person.id,
        flat: data.flat,
        rate: data.rate,
      })
      message.success('Ставка сохранена')
    } else {
      const next = await commit({ type: 'employee', ...data })
      onAdded?.(next.staff.at(-1).id)
      message.success('Сотрудник добавлен')
    }
  }
  return (
    <Editor
      title={person ? 'Ставка · ' + person.name : 'Новый сотрудник'}
      label={person ? 'Сохранить ставку' : 'Добавить сотрудника'}
      close={close}
      save={save}
    >
      {!person && (
        <>
          <label className="field">
            Имя и фамилия
            <Input
              autoFocus
              required
              maxLength={70}
              value={data.name}
              onChange={(e) => set({ ...data, name: e.target.value })}
            />
          </label>
          <label className="field">
            Должность
            <Input
              placeholder="Например, водитель"
              required
              maxLength={50}
              value={data.role}
              onChange={(e) => set({ ...data, role: e.target.value })}
            />
          </label>
        </>
      )}
      <p className="muted">
        При завершении заказа сотрудник получит ставку и процент от суммы после
        скидки. Для фиксированной оплаты оставьте 0 %.
      </p>
      <div className="fields">
        <label className="field">
          За заказ, ₽
          <InputNumber
            aria-label="За заказ, ₽"
            min={0}
            precision={2}
            value={data.flat}
            onChange={(flat) => set({ ...data, flat })}
          />
        </label>
        <label className="field">
          Процент от заказа
          <InputNumber
            aria-label="Процент от заказа"
            min={0}
            max={100}
            precision={2}
            value={data.rate}
            onChange={(rate) => set({ ...data, rate })}
          />
        </label>
      </div>
    </Editor>
  )
}

function TeamEditor({ state, team, commit, close }) {
  const [name, setName] = useState(team?.name || '')
  const [members, setMembers] = useState(team?.members || [])
  const [lead, setLead] = useState(team?.lead)
  const [adding, setAdding] = useState(false)
  const { message } = App.useApp()
  function update(ids) {
    setMembers(ids)
    if (!ids.includes(lead)) setLead(ids[0])
  }
  async function save() {
    await commit({
      type: 'team',
      teamId: team?.id,
      rev: team?.rev,
      name,
      members,
      lead,
    })
    message.success(team ? 'Бригада обновлена' : 'Бригада создана')
  }
  return (
    <>
      <Editor
        title={team ? 'Редактировать бригаду' : 'Новая бригада'}
        label={team ? 'Сохранить изменения' : 'Создать бригаду'}
        close={close}
        save={save}
      >
        <label className="field">
          Название бригады
          <Input
            autoFocus
            required
            maxLength={50}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Например, Дежурная"
          />
        </label>
        <div className="split-title team-title">
          <h3>Состав · {members.length}</h3>
          <button
            type="button"
            className="text-button"
            onClick={() => setAdding(true)}
          >
            <UserAddOutlined /> Новый сотрудник
          </button>
        </div>
        <Checkbox.Group
          className="team-options"
          value={members}
          onChange={update}
        >
          {state.staff.map((p) => (
            <Checkbox value={p.id} key={p.id}>
              {p.name} <small className="muted">{p.role}</small>
            </Checkbox>
          ))}
        </Checkbox.Group>
        <label className="field">
          Бригадир
          <Select
            aria-label="Бригадир"
            value={lead}
            onChange={setLead}
            disabled={!members.length}
            placeholder="Сначала выберите сотрудников"
            options={state.staff
              .filter((p) => members.includes(p.id))
              .map((p) => ({ value: p.id, label: p.name }))}
          />
        </label>
        {team && (
          <p className="muted">
            Уже назначенные выезды сохранят прежний состав. Обновить его можно в
            заявке.
          </p>
        )}
      </Editor>
      {adding && (
        <EmployeeEditor
          commit={commit}
          onAdded={(id) => update([...members, id])}
          close={() => setAdding(false)}
        />
      )}
    </>
  )
}

export function TeamSelect({ state, order, value, onChange, scheduling }) {
  const conflicts = sameDayOrders(state.orders, {
    ...order,
    team: value,
  }).filter((other) => !scheduling || !other.booking)
  const options = state.teams.map((team) => ({
    value: team.id,
    label: team.name + ' · ' + team.members.length + ' чел.',
  }))
  const outdated =
    value && !state.teams.some((t) => t.id === value.id && t.rev === value.rev)
  if (outdated)
    options.unshift({
      value: 'saved',
      label: value.name + ' · прежний состав',
      disabled: true,
    })
  return (
    <>
      <label className="field">
        Бригада на выезд
        <Select
          aria-label="Бригада на выезд"
          allowClear
          placeholder="Без бригады"
          value={outdated ? 'saved' : value?.id}
          options={options}
          notFoundContent="Сначала создайте бригаду в разделе «Бригады»"
          onChange={(id) =>
            onChange(state.teams.find((t) => t.id === id) || null)
          }
        />
      </label>
      {value && (
        <div className="crew-hint">
          {value.members
            .map(
              (id) =>
                state.staff.find((p) => p.id === id).name +
                (id === value.lead ? ' (бригадир)' : ''),
            )
            .join(', ')}
          {value.members.includes(order.staff) && (
            <div>
              Ответственный входит в бригаду и получит одну ставку с процентом.
            </div>
          )}
          {!!conflicts.length && (
            <div className="conflict" role="status">
              На эту дату есть другие выезды с теми же сотрудниками по заявкам{' '}
              {conflicts.map(code).join(', ')}. Сверьте время выездов.
            </div>
          )}
        </div>
      )}
    </>
  )
}

export function AssignedCrew({ state, order, commit }) {
  const [editing, setEditing] = useState(null)
  const { message } = App.useApp()
  const team = order.team
  const open = ['new', 'work', 'issued'].includes(order.status)
  if (!open && !team) return null
  const changed =
    team && state.teams.find((t) => t.id === team.id)?.rev !== team.rev
  const pay = open
    ? closingPay(state.staff, order, orderAmount(order))
    : [{ ...order.pay, staff: order.staff }, ...(order.crewPay || [])]
  const save = async () => {
    await commit({
      type: 'assign',
      id: order.id,
      rev: editing.rev,
      team: editing.team,
    })
    message.success(editing.team ? 'Бригада назначена' : 'Назначение снято')
  }
  return (
    <section className="panel compact">
      <h3>Бригада на выезд</h3>
      {team ? (
        <>
          <strong>{team.name}</strong>
          {team.members.map((id) => {
            const entry = pay.find((row) => row.staff === id)
            return (
              <div key={id} className="crew-line">
                <span>
                  {state.staff.find((p) => p.id === id).name}
                  <small>
                    {[
                      team.lead === id && 'Бригадир',
                      order.staff === id && 'Ответственный',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                </span>
                {order.status !== 'cancelled' && (
                  <b>{money(entry.flat + entry.bonus)}</b>
                )}
              </div>
            )
          })}
          {open && (
            <small className="muted">
              Предварительно по текущим ставкам.{' '}
              {changed && 'В справочнике состав изменён.'}
            </small>
          )}
        </>
      ) : (
        <p className="muted">Не назначена</p>
      )}
      {open && (
        <div className="crew-edit">
          {state.teams.length ? (
            <button
              className="button small"
              onClick={() => setEditing({ rev: order.rev, team })}
            >
              {team ? 'Изменить назначение' : 'Назначить бригаду'}
            </button>
          ) : (
            <a className="text-link" href="#teams">
              Создать бригаду
            </a>
          )}
        </div>
      )}
      {editing && (
        <Editor
          title="Бригада на выезд"
          label="Сохранить"
          close={() => setEditing(null)}
          save={save}
        >
          <TeamSelect
            state={state}
            order={order}
            value={editing.team}
            onChange={(team) => setEditing({ ...editing, team })}
          />
          {editing.team && (
            <button
              className="text-button"
              type="button"
              onClick={() => setEditing({ ...editing, team: null })}
            >
              Снять назначение
            </button>
          )}
        </Editor>
      )}
    </section>
  )
}

export default function Teams({ state, commit }) {
  const [editor, setEditor] = useState(null)
  const [adding, setAdding] = useState(false)
  const open = state.orders
    .filter((o) => ['new', 'work', 'issued'].includes(o.status))
    .sort(
      (a, b) =>
        (a.booking?.date || a.ceremony || '9999').localeCompare(
          b.booking?.date || b.ceremony || '9999',
        ) || (a.booking?.start || '').localeCompare(b.booking?.start || ''),
    )
  const { entries } = report(state, 0)
  return (
    <>
      <Heading
        title="Бригады"
        sub="Состав бригад, назначения на выезд и остаток к выплате."
        action={
          <div className="action-strip">
            <button className="button" onClick={() => setAdding(true)}>
              <UserAddOutlined /> Сотрудник
            </button>
            <button className="button primary" onClick={() => setEditor({})}>
              <PlusOutlined /> Создать бригаду
            </button>
          </div>
        }
      />
      <div className="crew-grid">
        {state.teams.map((team) => {
          const rows = entries.filter((row) => row.team?.id === team.id)
          return (
            <section className="panel" key={team.id}>
              <div className="panel-head">
                <h2>{team.name}</h2>
                <button
                  className="text-button"
                  onClick={() => setEditor({ team })}
                >
                  <EditOutlined /> Изменить
                </button>
              </div>
              <div className="crew-body">
                {team.members.map((id) => {
                  const p = state.staff.find((p) => p.id === id)
                  return (
                    <div className="crew-line" key={id}>
                      <span className="initials" aria-hidden="true">
                        {p.name
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((w) => w[0])
                          .join('')}
                      </span>
                      <span>
                        {p.name}
                        <small>{p.role}</small>
                      </span>
                      {team.lead === id && (
                        <span className="pill issued">Бригадир</span>
                      )}
                    </div>
                  )
                })}
              </div>
              <a className="crew-footer" href={'#payroll/' + team.id}>
                <span>К выплате за выезды</span>
                <strong>
                  {money(totalOf(rows, 'due'))} <RightOutlined />
                </strong>
              </a>
            </section>
          )
        })}
      </div>
      {!state.teams.length && (
        <section className="panel">
          <NoRows text="Создайте первую бригаду и выберите сотрудников для выездов." />
        </section>
      )}
      <section className="panel">
        <div className="panel-head">
          <h2>Выезды по открытым заявкам</h2>
          <a href="#dispatch">Диспетчерская</a>
        </div>
        <GridTable
          headers={[
            'Выезд',
            'Заявка',
            'Место или маршрут',
            'Бригада',
            'Состав на выезд',
          ]}
          empty="Нет открытых заявок"
          rows={open.map((o) => (
            <tr key={o.id}>
              <td>
                {dateText(o.booking?.date || o.ceremony)}
                <small>{o.booking ? slotText(o.booking) : 'Без времени'}</small>
              </td>
              <td>
                {linkToOrder(o, code(o))}
                <small>{o.client}</small>
              </td>
              <td>
                {o.type === 'Груз 200'
                  ? [o.origin, o.destination].filter(Boolean).join(' → ') || '—'
                  : o.place || '—'}
              </td>
              <td>
                {o.team?.name || linkToOrder(o, 'Назначить')}
                {!!sameDayOrders(open, o).length && (
                  <small className="conflict">Сверьте время выездов</small>
                )}
              </td>
              <td>
                {o.team?.members
                  .map((id) => state.staff.find((p) => p.id === id).name)
                  .join(', ') || '—'}
              </td>
            </tr>
          ))}
        />
      </section>
      {editor && (
        <TeamEditor
          team={editor.team}
          state={state}
          commit={commit}
          close={() => setEditor(null)}
        />
      )}
      {adding && (
        <EmployeeEditor commit={commit} close={() => setAdding(false)} />
      )}
    </>
  )
}
