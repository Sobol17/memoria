import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { App as AntApp, ConfigProvider } from 'antd'
import ru from 'antd/locale/ru_RU'
import { MenuOutlined, CloseOutlined, LeftOutlined } from '@ant-design/icons'
import { useStore } from './store.js'
import { code } from './model.js'
import { nav, go } from './ui.jsx'
import { Overview, Analytics } from './Dashboard.jsx'
import { Journal, Detail, Contract } from './Orders.jsx'
import { Stock } from './Operations.jsx'
import Dispatch from './Dispatch.jsx'
import Teams from './Teams.jsx'
import Payroll from './Payroll.jsx'
import OrderForm from './OrderForm.jsx'
import mark from '../../site/mark.svg'
import './style.css'
import './workforce.css'
import './management.css'

const routeNow = () => location.hash.slice(1) || 'overview'
function Workspace() {
  const [state, commit] = useStore(),
    [route, setRoute] = useState(routeNow),
    [drawer, setDrawer] = useState(false),
    [form, setForm] = useState(null)
  const { message } = AntApp.useApp()
  useEffect(() => {
    const change = () => {
      setRoute(routeNow())
      setDrawer(false)
      setForm(null)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  const [path, id] = route.split('/'),
    order = state.orders.find((o) => o.id === Number(id)),
    current =
      path === 'order' ? 'orders' : path === 'document' ? 'contracts' : path
  const name = nav.find(([k]) => k === current)?.[1] || 'Раздел не найден'
  useEffect(() => {
    document.title = name + ' · Мемория CRM'
  }, [name])
  useEffect(() => {
    if (!drawer) return
    const close = (e) => {
      if (e.key === 'Escape') setDrawer(false)
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [drawer])
  const newOrder = () => setForm({ order: null }),
    notify = (text) => message.error(text)
  async function act(type) {
    try {
      await commit({ type, id: order.id, rev: order.rev })
      message.success(
        {
          work: 'Заявка принята в работу',
          issue: 'Договор оформлен. Товары списаны со склада.',
          finish: 'Заказ завершён. Зарплата начислена.',
          cancel: 'Заявка отменена',
        }[type],
      )
    } catch (e) {
      notify(e.message)
    }
  }
  async function save(data) {
    const previous = form.order
    const next = await commit(
      previous
        ? { type: 'edit', id: previous.id, rev: previous.rev, data }
        : { type: 'create', data },
    )
    if (!previous) go('order/' + next.orders[0].id)
    message.success(previous ? 'Изменения сохранены' : 'Заявка создана')
  }
  let page
  if (path === 'overview') page = <Overview state={state} newOrder={newOrder} />
  else if (['orders', 'contracts'].includes(path))
    page = (
      <Journal
        key={path}
        state={state}
        isContracts={path === 'contracts'}
        newOrder={newOrder}
      />
    )
  else if (path === 'order' && order)
    page = (
      <Detail
        key={order.id}
        commit={commit}
        o={order}
        state={state}
        edit={() => setForm({ order })}
        act={act}
      />
    )
  else if (path === 'document' && order?.contract)
    page = <Contract o={order} notify={notify} />
  else if (path === 'stock') page = <Stock state={state} commit={commit} />
  else if (path === 'dispatch')
    page = <Dispatch key={id} state={state} commit={commit} initialDate={id} />
  else if (path === 'teams') page = <Teams state={state} commit={commit} />
  else if (path === 'payroll' && (!id || state.teams.some((t) => t.id === id)))
    page = <Payroll teamId={id} state={state} commit={commit} notify={notify} />
  else if (path === 'analytics') page = <Analytics state={state} />
  else
    page = (
      <div className="panel compact">
        <h1>Запись не найдена</h1>
        <a href="#orders">Вернуться к заявкам</a>
      </div>
    )
  return (
    <div className="shell">
      {drawer && (
        <button
          className="scrim"
          aria-label="Закрыть меню"
          onClick={() => setDrawer(false)}
        ></button>
      )}
      <aside id="sidebar" className={'sidebar' + (drawer ? ' open' : '')}>
        <a href="#overview" className="brand" onClick={() => setDrawer(false)}>
          <img src={mark} width="38" height="38" alt="" />
          <span className="brand-name">
            <small>CRM</small> Мемория
          </span>
        </a>
        <button
          className="mobile-close"
          aria-label="Закрыть меню"
          onClick={() => setDrawer(false)}
        >
          <CloseOutlined />
        </button>
        <div className="workspace-label">Рабочее пространство</div>
        <nav aria-label="Разделы CRM">
          {nav.map(([key, label, Icon]) => (
            <a
              key={key}
              href={'#' + key}
              onClick={() => setDrawer(false)}
              className={current === key ? 'active' : ''}
              aria-current={current === key ? 'page' : undefined}
            >
              <Icon />
              {label}
            </a>
          ))}
        </nav>
        <div className="side-foot">
          <a href="../#trial">Тарифы CRM</a>
          <a href="../">
            <LeftOutlined />
            На лендинг
          </a>
          <small>
            Демоданные хранятся
            <br />в вашем браузере
          </small>
        </div>
      </aside>
      <main className="work-main">
        <header className="topline">
          <button
            className="menu-toggle"
            aria-label="Открыть меню"
            aria-controls="sidebar"
            aria-expanded={drawer}
            onClick={() => setDrawer(true)}
          >
            <MenuOutlined />
          </button>
          <span className="breadcrumb">
            <a href="#overview">Рабочее пространство</a>
            <i>/</i>
            {name}
            {order && (
              <>
                <i>/</i>
                {code(order)}
              </>
            )}
          </span>
          <span className="demo-label">Демо CRM</span>
        </header>
        <div className="page-body">{page}</div>
      </main>
      {form && (
        <OrderForm
          state={state}
          order={form.order}
          close={() => setForm(null)}
          save={save}
        />
      )}
    </div>
  )
}
class StorageBoundary extends React.Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <main className="storage-error">
        <h1>Не удалось открыть демо</h1>
        <p>
          Проверьте доступ к локальному хранилищу браузера или откройте демо в
          другом профиле.
        </p>
        <a href="../">Вернуться на лендинг</a>
      </main>
    ) : (
      this.props.children
    )
  }
}
createRoot(document.getElementById('root')).render(
  <ConfigProvider
    locale={ru}
    theme={{
      token: {
        colorPrimary: '#613647',
        colorText: '#292426',
        borderRadius: 7,
        fontFamily: 'Onest, Arial, sans-serif',
        fontSize: 15,
        controlHeight: 39,
      },
    }}
  >
    <AntApp>
      <StorageBoundary>
        <Workspace />
      </StorageBoundary>
    </AntApp>
  </ConfigProvider>,
)
