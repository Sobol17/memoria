import React from 'react'
import { Empty, Select } from 'antd'
import {
  FileTextOutlined,
  InboxOutlined,
  TeamOutlined,
  CalendarOutlined,
  WalletOutlined,
  BarChartOutlined,
  AppstoreOutlined,
  ProfileOutlined,
  PlusOutlined,
} from '@ant-design/icons'
import { STATUS } from './model.js'

export const nav = [
  ['overview', 'Обзор', AppstoreOutlined],
  ['orders', 'Заявки', ProfileOutlined],
  ['dispatch', 'Диспетчерская', CalendarOutlined],
  ['contracts', 'Договоры', FileTextOutlined],
  ['stock', 'Склад', InboxOutlined],
  ['teams', 'Бригады', TeamOutlined],
  ['payroll', 'Зарплата', WalletOutlined],
  ['analytics', 'Аналитика', BarChartOutlined],
]
export const go = (route) => {
  location.hash = route
}
export const pill = (status) => (
  <span className={'pill ' + status}>{STATUS[status]}</span>
)
export const options = (values) =>
  values.map((value) => ({ value, label: value }))
export function NewButton({ onClick }) {
  return (
    <button className="button primary" onClick={onClick}>
      <PlusOutlined />
      Новая заявка
    </button>
  )
}
export function Heading({ title, sub, action }) {
  return (
    <header className="page-heading">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {action}
    </header>
  )
}
export function NoRows({ text = 'По выбранным условиям записей нет' }) {
  return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={text} />
}
export function Period({ value, onChange }) {
  return (
    <Select
      aria-label="Период отчёта"
      value={value}
      onChange={onChange}
      options={[
        { value: 7, label: 'За 7 дней' },
        { value: 30, label: 'За 30 дней' },
        { value: 90, label: 'За 90 дней' },
        { value: 0, label: 'За всё время' },
      ]}
    />
  )
}
export function Stats({ items }) {
  return (
    <div className="stats">
      {items.map(([label, value, hint, Icon]) => (
        <div className="stat" key={label}>
          <div className="stat-label">
            {label}
            {Icon && <Icon />}
          </div>
          <strong>{value}</strong>
          {hint && <small>{hint}</small>}
        </div>
      ))}
    </div>
  )
}
export function GridTable({ headers, rows, empty }) {
  return rows.length ? (
    <div className="table-scroll">
      <table className="grid-table">
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>{rows}</tbody>
      </table>
    </div>
  ) : (
    <NoRows text={empty} />
  )
}
export const linkToOrder = (o, label) => (
  <a className="row-link" href={'#order/' + o.id}>
    {label}
  </a>
)
