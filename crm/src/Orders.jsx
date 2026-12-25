import React, { useState } from 'react'
import { OrderTrip } from './Dispatch.jsx'
import { OrderProfit } from './Profit.jsx'
import { AssignedCrew } from './Teams.jsx'
import { Input, Select, Popconfirm } from 'antd'
import {
  EditOutlined,
  FileWordOutlined,
  PrinterOutlined,
  FileTextOutlined,
  CheckOutlined,
  LeftOutlined,
  SearchOutlined,
} from '@ant-design/icons'
import { STATUS, RETAIL, code, money, net, gross, dateText } from './model.js'
import { documentData, download, wordFile } from './document.js'
import { Heading, GridTable, NewButton, linkToOrder, pill } from './ui.jsx'

export function OrderRows({ orders, state, contracts = false }) {
  return (
    <GridTable
      headers={[
        contracts ? 'Договор' : 'Заявка',
        'Заказчик',
        'Вид договора',
        contracts ? 'Оформлен' : 'Статус',
        'Ответственный',
        'Сумма',
      ]}
      rows={orders.map((o) => (
        <tr key={o.id}>
          <td>
            <a
              className="reference"
              href={'#' + (contracts ? 'document/' : 'order/') + o.id}
            >
              {code(o)}
            </a>
          </td>
          <td>
            {linkToOrder(o, o.client)}
            <small>{o.phone}</small>
          </td>
          <td>{o.type}</td>
          <td>{contracts ? dateText(o.contract.date) : pill(o.status)}</td>
          <td>
            {state.staff.find((p) => p.id === o.staff)?.name}
            {o.team && <small>{o.team.name}</small>}
          </td>
          <td className="numeric">{money(net(o.lines, o.discount))}</td>
        </tr>
      ))}
    />
  )
}
export function Journal({ state, isContracts = false, newOrder }) {
  const [query, setQuery] = useState(''),
    [status, setStatus] = useState('all')
  const orders = state.orders.filter(
    (o) =>
      o.type !== RETAIL &&
      (!isContracts || o.contract) &&
      (status === 'all' || o.status === status) &&
      [code(o), o.client, o.deceased, o.phone, o.type, o.team?.name]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  )
  return (
    <>
      <Heading
        title={isContracts ? 'Договоры' : 'Заявки'}
        sub={
          isContracts
            ? 'Оформленные документы с зафиксированным составом и стоимостью.'
            : 'Обращения семей, сметы и ход работы по каждому заказу.'
        }
        action={<NewButton onClick={newOrder} />}
      />
      <section className="panel">
        <div className="table-tools">
          <Input
            allowClear
            prefix={<SearchOutlined />}
            aria-label="Поиск по журналу"
            placeholder="Имя, номер, телефон или бригада"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Select
            aria-label="Фильтр по статусу"
            value={status}
            onChange={setStatus}
            options={[
              { value: 'all', label: 'Все статусы' },
              ...Object.entries(STATUS)
                .filter(([k]) => !isContracts || ['issued', 'done'].includes(k))
                .map(([value, label]) => ({ value, label })),
            ]}
          />
        </div>
        <OrderRows orders={orders} state={state} contracts={isContracts} />
      </section>
    </>
  )
}
export function Detail({ o, state, edit, act, commit }) {
  const retail = o.type === RETAIL
  const draft = ['new', 'work'].includes(o.status)
  const pairs = [
    ['Заказчик', o.client],
    ['Телефон', o.phone],
    ['Адрес', o.address],
    ['Источник', o.source],
    ['ФИО усопшего', o.deceased],
    ['Дата рождения', o.born && dateText(o.born)],
    ['Дата ухода', o.died && dateText(o.died)],
    ['Церемония', o.ceremony && dateText(o.ceremony)],
    ['Место', o.place],
    ...(o.type === 'Груз 200'
      ? [
          ['Откуда', o.origin],
          ['Куда', o.destination],
        ]
      : []),
    ['Комментарий', o.note],
  ]
  return (
    <>
      <a className="back" href={retail ? '#stock' : '#orders'}>
        <LeftOutlined />
        {retail ? 'На склад' : 'Все заявки'}
      </a>
      <Heading
        title={(retail ? 'Продажа ' : 'Заявка ') + code(o)}
        sub={o.type + ' · Создана ' + dateText(o.created)}
        action={pill(o.status)}
      />
      <div className="action-strip">
        {draft && (
          <button className="button" onClick={edit}>
            <EditOutlined />
            Редактировать
          </button>
        )}
        {o.status === 'new' && (
          <button className="button" onClick={() => act('work')}>
            Взять в работу
          </button>
        )}
        {draft && (
          <Popconfirm
            title="Оформить договор?"
            description="Товары из сметы будут списаны со склада."
            okText="Оформить"
            cancelText="Отмена"
            onConfirm={() => act('issue')}
          >
            <button className="button primary">
              <FileTextOutlined />
              Оформить договор
            </button>
          </Popconfirm>
        )}
        {o.contract && (
          <a className="button" href={'#document/' + o.id}>
            <FileTextOutlined />
            Открыть договор
          </a>
        )}
        {o.status === 'issued' && (
          <Popconfirm
            title="Завершить заказ и начислить зарплату?"
            description={
              o.team &&
              'Ставки и проценты будут зафиксированы для ответственного и бригады «' +
                o.team.name +
                '».'
            }
            okText="Завершить"
            cancelText="Отмена"
            onConfirm={() => act('finish')}
          >
            <button className="button primary">
              <CheckOutlined />
              Завершить заказ
            </button>
          </Popconfirm>
        )}
        {draft && (
          <Popconfirm
            title="Отменить заявку?"
            okText="Да, отменить"
            cancelText="Вернуться"
            onConfirm={() => act('cancel')}
          >
            <button className="text-button">Отменить заявку</button>
          </Popconfirm>
        )}
      </div>
      {!retail && <OrderTrip order={o} state={state} commit={commit} />}
      <div className="detail-layout">
        <section className="panel">
          <div className="panel-head">
            <h2>{retail ? 'Карточка продажи' : 'Карточка заявки'}</h2>
          </div>
          <dl className="detail-pairs">
            {(retail ? pairs.filter(([, v]) => v) : pairs).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v || '—'}</dd>
              </div>
            ))}
          </dl>
        </section>
        <div className="detail-right">
          <section className="amount-card">
            <span>Сумма заказа</span>
            <strong>{money(net(o.lines, o.discount))}</strong>
            <small>Скидка {o.discount} %</small>
          </section>
          <section className="panel compact">
            <h3>Ответственный</h3>
            <p>{state.staff.find((p) => p.id === o.staff)?.name}</p>
            {o.pay && (
              <>
                <h3>Начислено ответственному</h3>
                <p>{money(o.pay.flat + o.pay.bonus)}</p>
              </>
            )}
          </section>
          {!retail && <AssignedCrew state={state} order={o} commit={commit} />}
        </div>
      </div>
      <OrderProfit order={o} state={state} commit={commit} />
      <section className="panel">
        <div className="panel-head">
          <h2>Смета</h2>
        </div>
        <GridTable
          headers={['Позиция', 'Количество', 'Цена', 'Сумма']}
          empty="Добавьте товары или услуги в карточке заявки."
          rows={o.lines.map((l) => (
            <tr key={l.sku}>
              <td>{l.name}</td>
              <td>
                {l.qty} {l.unit}
              </td>
              <td>{money(l.price)}</td>
              <td className="numeric">{money(l.price * l.qty)}</td>
            </tr>
          ))}
        />
        {!!o.lines.length && (
          <div className="invoice-total">
            До скидки {money(gross(o.lines))}
            <strong>Итого {money(net(o.lines, o.discount))}</strong>
          </div>
        )}
      </section>
    </>
  )
}
export function Contract({ o, notify }) {
  const d = documentData(o)
  const save = async () => {
    try {
      download(await wordFile(o), 'Договор ' + code(o) + '.docx')
    } catch (e) {
      notify(e.message)
    }
  }
  return (
    <>
      <div className="screen-only">
        <a className="back" href="#contracts">
          <LeftOutlined />
          Реестр договоров
        </a>
        <Heading
          title={d.title}
          sub={o.type}
          action={
            <div className="action-strip">
              <button className="button" onClick={() => window.print()}>
                <PrinterOutlined />
                Печать / PDF
              </button>
              <button className="button primary" onClick={save}>
                <FileWordOutlined />
                Скачать Word
              </button>
            </div>
          }
        />
      </div>
      <article className="contract-paper">
        <div className="paper-brand">
          Мемория <span>Демонстрационный образец</span>
        </div>
        <h2>{d.title}</h2>
        <p>
          {d.subtitle} от {d.date}
        </p>
        <dl>
          {d.details.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <h3>Состав заказа</h3>
        <table>
          <thead>
            <tr>
              {d.headers.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {d.rows.map((r, i) => (
              <tr key={i}>
                {r.map((cell, j) => (
                  <td key={j}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="paper-total">
          <span>
            До скидки {d.subtotal} · Скидка {d.discount}
          </span>
          <b>Итого к оплате {d.total}</b>
        </div>
        <p>{d.terms}</p>
        {d.note && <p>Комментарий — {d.note}</p>}
        <div className="signatures">
          {d.signatures.map((s) => (
            <span key={s}>{s}</span>
          ))}
        </div>
      </article>
      <a className="back screen-only" href={'#order/' + o.id}>
        Перейти к заявке {code(o)}
      </a>
    </>
  )
}
