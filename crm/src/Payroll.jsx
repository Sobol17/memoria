import React, { useEffect, useState } from 'react'
import { App, Input, InputNumber, Modal, Select } from 'antd'
import {
  EditOutlined,
  FileExcelOutlined,
  UserAddOutlined,
  WalletOutlined,
} from '@ant-design/icons'
import { code, dateText, money, report, sum } from './model.js'
import {
  paymentLines,
  payoutHistory,
  payrollRows,
  totalOf,
} from './workforce.js'
import { Heading, GridTable, Period, Stats, linkToOrder, go } from './ui.jsx'
import { EmployeeEditor } from './Teams.jsx'
import { download } from './document.js'
import { payrollFile } from './payrollExport.js'

function Payment({ people, title, commit, close }) {
  const [amounts, setAmounts] = useState(() =>
    Object.fromEntries(people.map((p) => [p.id, p.due])),
  )
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { message } = App.useApp()
  const total = sum(Object.values(amounts))
  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    try {
      await commit({
        type: 'payout',
        lines: paymentLines(people, amounts),
        note,
      })
      message.success('Выплата учтена · ' + money(total))
      close()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      title={title}
      open
      width={550}
      onCancel={close}
      footer={null}
      maskClosable={false}
    >
      <form className="entry-form" onSubmit={submit}>
        <p className="muted">
          Укажите выданные суммы. Частичная выплата погасит сначала самые ранние
          начисления за выбранный период. Демо не переводит деньги.
        </p>
        {people.map((p) => (
          <div className="crew-line" key={p.id}>
            <span>
              {p.name}
              <small>Осталось {money(p.due)}</small>
            </span>
            <InputNumber
              aria-label={'Выплата · ' + p.name}
              value={amounts[p.id]}
              min={0}
              max={p.due}
              precision={2}
              controls={false}
              suffix="₽"
              onChange={(amount) => setAmounts({ ...amounts, [p.id]: amount })}
            />
          </div>
        ))}
        <label className="field">
          Комментарий
          <Input
            placeholder="Например, наличными по ведомости"
            maxLength={150}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="button" onClick={close}>
            Отмена
          </button>
          <button className="button primary" disabled={busy || !total}>
            Учесть выплату · {money(total)}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function Accruals({ person, close }) {
  return (
    <Modal
      open
      width={840}
      title={'Начисления · ' + person.name}
      onCancel={close}
      footer={null}
    >
      <GridTable
        headers={[
          'Заказ',
          'Участие',
          'Ставка',
          'Премия',
          'Начислено',
          'Выплачено',
          'Осталось',
        ]}
        empty="Начислений за период нет"
        rows={person.rows.map((row) => (
          <tr key={row.key}>
            <td>
              {linkToOrder(row.order, code(row.order))}
              <small>{dateText(row.order.closed)}</small>
            </td>
            <td>
              {row.team?.name ||
                (row.order.saleToken ? 'Продавец' : 'Ответственный')}
            </td>
            <td>{money(row.flat)}</td>
            <td>
              {money(row.bonus)}
              <small>{row.rate} %</small>
            </td>
            <td>{money(row.total)}</td>
            <td>{money(row.paid)}</td>
            <td className="numeric">{money(row.due)}</td>
          </tr>
        ))}
      />
    </Modal>
  )
}

export default function Payroll({ state, commit, notify, teamId }) {
  const [days, setDays] = useState(0)
  const [editor, setEditor] = useState(null)
  const [person, setPerson] = useState(null)
  const [payment, setPayment] = useState(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  useEffect(() => {
    setPayment(null)
    setPerson(null)
    setEditor(null)
  }, [teamId])
  const team = state.teams.find((t) => t.id === teamId)
  const data = report(state, days)
  const people = team
    ? payrollRows(state.staff, data.entries, team.id)
    : data.payroll
  const history = payoutHistory(state, people)
  const active = people.find((p) => p.id === person)
  const outstanding = people.filter((p) => p.due > 0)
  const payLabel = team ? 'Выплатить бригаде' : 'Выплатить всем'
  async function exportPayroll() {
    try {
      download(await payrollFile(people, history), 'Мемория — ведомость.xlsx')
    } catch (e) {
      notify(e.message)
    }
  }
  return (
    <>
      <Heading
        title="Зарплата"
        sub="Заказы и продажи за выбранный период с учётом всех выплат по ним."
        action={
          <div className="action-strip pay-filters">
            <Select
              aria-label="Бригада для расчёта"
              value={team?.id || 'all'}
              onChange={(id) => go(id === 'all' ? 'payroll' : 'payroll/' + id)}
              options={[
                { value: 'all', label: 'Все сотрудники' },
                ...state.teams.map((t) => ({ value: t.id, label: t.name })),
              ]}
            />
            <Period value={days} onChange={setDays} />
          </div>
        }
      />
      <div className="pay-stats">
        <Stats
          items={[
            ['Начислено', money(totalOf(people, 'total')), 'ставки и проценты'],
            [
              'Выплачено',
              money(totalOf(people, 'paid')),
              'по этим начислениям',
            ],
            [
              'К выплате',
              money(totalOf(people, 'due')),
              'остаток по ведомости',
            ],
          ]}
        />
      </div>
      <section
        className={'panel ' + (historyOpen ? 'pay-history' : 'pay-sheet')}
      >
        <div className="panel-head pay-head">
          <div className="switcher">
            <button
              aria-pressed={!historyOpen}
              onClick={() => setHistoryOpen(false)}
            >
              Ведомость
            </button>
            <button
              aria-pressed={historyOpen}
              onClick={() => setHistoryOpen(true)}
            >
              История выплат
            </button>
          </div>
          <div className="action-strip">
            <button className="button small" onClick={exportPayroll}>
              <FileExcelOutlined /> Скачать Excel
            </button>
            <button
              className="button primary small"
              disabled={!outstanding.length}
              onClick={() =>
                setPayment({
                  title: team
                    ? 'Выплата · ' + team.name
                    : 'Выплата всем сотрудникам',
                  people: outstanding,
                })
              }
            >
              <WalletOutlined />
              {payLabel}
            </button>
          </div>
        </div>
        {team && (
          <p className="team-note">
            Только выезды бригады «{team.name}». Учитывается состав, сохранённый
            в каждом заказе.
          </p>
        )}
        {historyOpen ? (
          <GridTable
            headers={[
              'Дата выплаты',
              'Сотрудник',
              'Заказ',
              'Бригада',
              'Сумма',
              'Комментарий',
            ]}
            empty="Выплат по выбранным начислениям пока нет."
            rows={history.map((item, index) => (
              <tr key={index}>
                <td>{dateText(item.date)}</td>
                <td>{item.name}</td>
                <td>{linkToOrder(item.order, code(item.order))}</td>
                <td>{item.team?.name || '—'}</td>
                <td className="numeric">{money(item.amount)}</td>
                <td>{item.note || '—'}</td>
              </tr>
            ))}
          />
        ) : (
          <GridTable
            headers={[
              'Сотрудник',
              'Заказы',
              'Начислено',
              'Выплачено',
              'К выплате',
              'Действие',
            ]}
            empty="По этой бригаде нет завершённых выездов за период."
            rows={people.map((p) => (
              <tr key={p.id}>
                <td>
                  <strong>{p.name}</strong>
                  <small>{p.role}</small>
                </td>
                <td>
                  <button
                    className="text-button"
                    onClick={() => setPerson(p.id)}
                  >
                    {p.rows.length} · Детали
                  </button>
                </td>
                <td data-label="Начислено">{money(p.total)}</td>
                <td data-label="Выплачено">{money(p.paid)}</td>
                <td className="numeric" data-label="К выплате">
                  {money(p.due)}
                </td>
                <td>
                  {p.due > 0 ? (
                    <button
                      className="button small"
                      onClick={() =>
                        setPayment({
                          title: 'Выплата · ' + p.name,
                          people: [p],
                        })
                      }
                    >
                      Выплатить
                    </button>
                  ) : p.total > 0 ? (
                    <span className="pill done">Выплачено</span>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            ))}
          />
        )}
      </section>
      {!team && (
        <section className="panel">
          <div className="panel-head pay-head">
            <h2>Ставки сотрудников</h2>
            <button className="button small" onClick={() => setEditor({})}>
              <UserAddOutlined /> Добавить сотрудника
            </button>
          </div>
          <GridTable
            headers={['Сотрудник', 'За заказ', 'Процент от заказа', 'Действие']}
            rows={state.staff.map((p) => (
              <tr key={p.id}>
                <td>
                  {p.name}
                  <small>{p.role}</small>
                </td>
                <td>{money(p.flat)}</td>
                <td>{p.rate} %</td>
                <td>
                  <button
                    className="text-button"
                    onClick={() => setEditor({ person: p })}
                  >
                    <EditOutlined /> Изменить
                  </button>
                </td>
              </tr>
            ))}
          />
        </section>
      )}
      {active && <Accruals person={active} close={() => setPerson(null)} />}
      {editor && (
        <EmployeeEditor
          person={editor.person}
          commit={commit}
          close={() => setEditor(null)}
        />
      )}
      {payment && (
        <Payment {...payment} commit={commit} close={() => setPayment(null)} />
      )}
    </>
  )
}
