import React, { useState } from 'react'
import dayjs from 'dayjs'
import { App, Input, Select, Popconfirm } from 'antd'
import {
  CalendarOutlined,
  CarOutlined,
  HomeOutlined,
  TeamOutlined,
  LeftOutlined,
  RightOutlined,
  PlusOutlined,
} from '@ant-design/icons'
import { code, dateText, today } from './model.js'
import { activeOrder, slotText, conflicts } from './dispatch.js'
import { Editor, TeamSelect } from './Teams.jsx'
import { Heading, linkToOrder, options, NoRows } from './ui.jsx'

const dateKey = (date) => date.format('YYYY-MM-DD')
const weekday = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']
const resourceLabels = { vehicle: 'Катафалк', hall: 'Зал' }
const label = (order) => code(order) + ' · ' + order.client

function ResourceEditor({ commit, close }) {
  const [kind, setKind] = useState('vehicle')
  const [name, setName] = useState('')
  const { message } = App.useApp()
  async function save() {
    await commit({ type: 'resource', kind, name })
    message.success('Ресурс добавлен в расписание')
  }
  return (
    <Editor title="Добавить ресурс" label="Добавить" close={close} save={save}>
      <label className="field">
        Вид ресурса
        <Select
          aria-label="Вид ресурса"
          value={kind}
          onChange={setKind}
          options={Object.entries(resourceLabels).map(([value, label]) => ({
            value,
            label,
          }))}
        />
      </label>
      <label className="field">
        Название
        <Input
          required
          maxLength={45}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={
            kind === 'vehicle'
              ? 'Например, Катафалк № 3'
              : 'Например, Северный зал'
          }
        />
      </label>
    </Editor>
  )
}

export function BookingEditor({
  state,
  order,
  date,
  commit,
  close,
  onSaved,
  choices,
}) {
  const [current, setCurrent] = useState(order)
  const [team, setTeam] = useState(order.team)
  const [booking, setBooking] = useState(
    order.booking || {
      date: date || order.ceremony || today(),
      start: '10:00',
      end: '11:00',
      vehicle: '',
      hall: '',
    },
  )
  const { message } = App.useApp()
  const busy = conflicts(state.orders, { ...current, team, booking })
  const change = (key, value) => setBooking({ ...booking, [key]: value })
  const [error, setError] = useState('')
  async function update(slot) {
    await commit({
      type: 'schedule',
      id: current.id,
      rev: current.rev,
      booking: slot,
      team,
    })
    if (slot) onSaved?.(slot.date)
    message.success(slot ? 'Выезд сохранён' : 'Выезд снят с расписания')
  }
  return (
    <Editor
      title={order.booking ? 'Изменить выезд' : 'Запланировать выезд'}
      label="Сохранить выезд"
      disabled={busy.length > 0}
      save={() => update(booking)}
      close={close}
    >
      {choices ? (
        <label className="field">
          Заявка
          <Select
            showSearch
            optionFilterProp="label"
            aria-label="Заявка для выезда"
            value={current.id}
            options={choices.map((o) => ({ value: o.id, label: label(o) }))}
            onChange={(id) => {
              const selected = choices.find((o) => o.id === id)
              setCurrent(selected)
              setTeam(selected.team)
            }}
          />
        </label>
      ) : (
        <strong>{label(current)}</strong>
      )}
      <p className="muted">
        {current.type} · Церемония {dateText(current.ceremony)} {current.place}
      </p>
      <label className="field">
        Дата выезда
        <Input
          type="date"
          required
          value={booking.date}
          onChange={(e) => change('date', e.target.value)}
        />
      </label>
      <div className="fields trip-times">
        <label className="field">
          Начало
          <Input
            type="time"
            required
            value={booking.start}
            onChange={(e) => change('start', e.target.value)}
          />
        </label>
        <label className="field">
          Окончание
          <Input
            type="time"
            required
            value={booking.end}
            onChange={(e) => change('end', e.target.value)}
          />
        </label>
      </div>
      <TeamSelect
        state={state}
        order={{ ...current, booking }}
        value={team}
        onChange={setTeam}
        scheduling
      />
      <div className="fields trip-resources">
        {Object.entries(resourceLabels).map(([key, title]) => (
          <label key={key} className="field">
            {title}
            <Select
              allowClear
              aria-label={title}
              placeholder="Не выбран"
              value={booking[key] || undefined}
              options={options(state.resources[key])}
              onChange={(value) => change(key, value || '')}
            />
          </label>
        ))}
      </div>
      {busy.length > 0 && (
        <p className="error" role="alert">
          Уже занято по заявке {busy.join('. ')}
        </p>
      )}
      {booking.date !== current.ceremony && current.ceremony && (
        <p className="muted">
          Дата выезда отличается от даты церемонии. Данные договора сохранятся.
        </p>
      )}
      {order.booking && (
        <div className="crew-edit">
          <Popconfirm
            title="Снять выезд с расписания?"
            description="Бригада останется в заявке. Время, машина и зал освободятся."
            okText="Снять"
            cancelText="Отмена"
            onConfirm={async () => {
              try {
                await update(null)
                close()
              } catch (e) {
                setError(e.message)
              }
            }}
          >
            <button type="button" className="text-button">
              Снять с расписания
            </button>
          </Popconfirm>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </div>
      )}
    </Editor>
  )
}

export function OrderTrip({ state, order, commit }) {
  const [editing, setEditing] = useState(false)
  const b = order.booking
  if (!activeOrder(order) && (!b || order.status === 'cancelled')) return null
  return (
    <div className="order-trip">
      <CalendarOutlined />
      <div>
        <strong>
          {b
            ? 'Выезд · ' + dateText(b.date) + ' · ' + slotText(b)
            : 'Время выезда не назначено'}
        </strong>
        {b && (
          <div>
            {[order.team?.name, b.vehicle, b.hall].filter(Boolean).join(' · ')}
          </div>
        )}
      </div>
      <div className="trip-actions">
        {activeOrder(order) && (
          <button className="button small" onClick={() => setEditing(true)}>
            {b ? 'Изменить выезд' : 'Запланировать выезд'}
          </button>
        )}
        <a
          className="text-link"
          href={'#dispatch/' + (b?.date || order.ceremony || today())}
        >
          Диспетчерская
        </a>
      </div>
      {editing && (
        <BookingEditor
          state={state}
          order={order}
          commit={commit}
          close={() => setEditing(false)}
        />
      )}
    </div>
  )
}

function hour(time) {
  const [hours, minutes] = time.split(':').map(Number)
  return hours + minutes / 60
}

function Timeline({ state, booked, edit }) {
  const from = Math.min(
    8,
    ...booked.map((o) => Math.floor(hour(o.booking.start))),
  )
  const until = Math.max(
    18,
    ...booked.map((o) => Math.ceil(hour(o.booking.end))),
  )
  const length = until - from
  const groups = [
    ['team', 'Бригады', TeamOutlined, state.teams.map((t) => [t.id, t.name])],
    [
      'vehicle',
      'Катафалки',
      CarOutlined,
      state.resources.vehicle.map((v) => [v, v]),
    ],
    ['hall', 'Залы', HomeOutlined, state.resources.hall.map((v) => [v, v])],
  ]
  return (
    <div className="dispatch-scroll">
      <div className="timeline" style={{ '--hours': length }}>
        <div className="timeline-row axis">
          <span>Ресурсы</span>
          <div>
            {Array.from({ length }, (_, i) => (
              <span key={i}>{String(i + from).padStart(2, '0')}:00</span>
            ))}
          </div>
        </div>
        {groups.map(([key, title, Icon, items]) => (
          <div
            className={'lanes ' + key}
            key={key}
            role="group"
            aria-label={title}
          >
            {!items.length && (
              <a className="text-link" href="#teams">
                Добавить бригаду
              </a>
            )}
            {items.map(([id, name]) => {
              const orders = booked.filter(
                (o) => (key === 'team' ? o.team?.id : o.booking[key]) === id,
              )
              return (
                <div key={id} className="timeline-row">
                  <span title={title + ' · ' + name}>
                    <Icon />
                    <span>{name}</span>
                  </span>
                  <div className="lane">
                    {orders.map((o) => {
                      const start = hour(o.booking.start)
                      const text = label(o) + ' · ' + slotText(o.booking)
                      return (
                        <button
                          key={o.id}
                          title={text}
                          aria-label={name + ' · ' + text}
                          onClick={() => edit(o)}
                          style={{
                            left: ((start - from) * 100) / length + '%',
                            width:
                              ((hour(o.booking.end) - start) * 100) / length +
                              '%',
                          }}
                        >
                          {code(o)} <small>{slotText(o.booking)}</small>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

export default function Dispatch({ state, commit, initialDate }) {
  const [date, setDate] = useState(() =>
    dayjs(initialDate).isValid() && dateKey(dayjs(initialDate)) === initialDate
      ? initialDate
      : today(),
  )
  const [editing, setEditing] = useState(null)
  const [resource, setResource] = useState(false)
  const [pending, setPending] = useState(false)
  const orders = state.orders.filter(activeOrder)
  const waiting = orders.filter((o) => !o.booking)
  const booked = orders
    .filter((o) => o.booking?.date === date)
    .sort((a, b) => a.booking.start.localeCompare(b.booking.start))
  const selected = dayjs(date)
  const monday = selected.subtract((selected.day() + 6) % 7, 'day')
  const changeDate = (next) => {
    if (!next) return
    setDate(next)
    setPending(false)
    history.replaceState(null, '', '#dispatch/' + next)
  }
  const edit = (order) => setEditing({ order })
  const appointments = pending ? waiting : booked
  return (
    <>
      <Heading
        title="Диспетчерская"
        sub="Расписание бригад, катафалков и залов по открытым заявкам."
        action={
          <div className="action-strip">
            <button className="button" onClick={() => setResource(true)}>
              <PlusOutlined /> Ресурс
            </button>
            {waiting.length ? (
              <button
                className="button primary"
                onClick={() =>
                  setEditing({ order: waiting[0], choices: waiting })
                }
              >
                <CalendarOutlined /> Запланировать выезд
              </button>
            ) : (
              <a className="button primary" href="#orders">
                Открыть заявки
              </a>
            )}
          </div>
        }
      />
      <section className="panel dispatch-panel">
        <div className="panel-head">
          <div className="calendar-controls">
            <button
              className="icon-btn"
              aria-label="Предыдущая неделя"
              onClick={() => changeDate(dateKey(selected.subtract(7, 'day')))}
            >
              <LeftOutlined />
            </button>
            <Input
              type="date"
              aria-label="Дата расписания"
              value={date}
              onChange={(e) => changeDate(e.target.value)}
            />
            <button
              className="icon-btn"
              aria-label="Следующая неделя"
              onClick={() => changeDate(dateKey(selected.add(7, 'day')))}
            >
              <RightOutlined />
            </button>
            <button
              className="button small"
              onClick={() => changeDate(today())}
            >
              Сегодня
            </button>
          </div>
          <div className="trip-legend">
            <span>Бригады</span>
            <span>Катафалки</span>
            <span>Залы</span>
          </div>
        </div>
        <div className="week-strip">
          {Array.from({ length: 7 }, (_, i) => {
            const day = monday.add(i, 'day'),
              key = dateKey(day)
            const count = orders.filter((o) => o.booking?.date === key).length
            return (
              <button
                key={key}
                aria-label={dateText(key) + ' · Выездов ' + count}
                aria-pressed={key === date}
                onClick={() => changeDate(key)}
              >
                <span>{weekday[day.day()]}</span> <b>{day.format('DD')}</b>
                {count > 0 && <small>{count}</small>}
              </button>
            )
          })}
        </div>
        <Timeline state={state} booked={booked} edit={edit} />
      </section>
      <section className="panel">
        <div className="panel-head">
          <div className="switcher">
            <button aria-pressed={!pending} onClick={() => setPending(false)}>
              На день · {booked.length}
            </button>
            <button aria-pressed={pending} onClick={() => setPending(true)}>
              Без времени · {waiting.length}
            </button>
          </div>
        </div>
        {!appointments.length && (
          <NoRows
            text={
              pending
                ? 'Все выезды запланированы'
                : 'На выбранную дату выездов нет'
            }
          />
        )}
        {appointments.map((o) => (
          <div key={o.id} className="trip-row">
            <strong>
              {o.booking ? slotText(o.booking) : dateText(o.ceremony)}
            </strong>
            <div>
              {linkToOrder(o, label(o))}
              <small>{o.type}</small>
            </div>
            <div>
              {o.team?.name || 'Без бригады'}
              <small>
                {[o.booking?.vehicle, o.booking?.hall]
                  .filter(Boolean)
                  .join(' · ')}
              </small>
            </div>
            <button className="button small" onClick={() => edit(o)}>
              {o.booking ? 'Изменить' : 'Запланировать'}
            </button>
          </div>
        ))}
      </section>
      {editing && (
        <BookingEditor
          state={state}
          {...editing}
          date={date}
          commit={commit}
          close={() => setEditing(null)}
          onSaved={changeDate}
        />
      )}
      {resource && (
        <ResourceEditor commit={commit} close={() => setResource(false)} />
      )}
    </>
  )
}
