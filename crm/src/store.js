import { useEffect, useState } from 'react'
import { apply, seed } from './model.js'
const KEY = 'memoria.demo.v1'

function read() {
  const raw = localStorage.getItem(KEY)
  if (raw) {
    const data = JSON.parse(raw)
    if (data.version !== 1 || !Array.isArray(data.orders))
      throw new Error('Эта версия сохранённых данных не поддерживается.')
    return data
  }
  const data = seed()
  localStorage.setItem(KEY, JSON.stringify(data))
  return data
}
export function useStore() {
  const [state, setState] = useState(read)
  useEffect(() => {
    function update(event) {
      if (!event.key || event.key === KEY) setState(read())
    }
    window.addEventListener('storage', update)
    return () => window.removeEventListener('storage', update)
  }, [])
  async function commit(action) {
    function write() {
      const next = apply(read(), action)
      localStorage.setItem(KEY, JSON.stringify(next))
      setState(next)
      return next
    }
    return navigator.locks ? navigator.locks.request(KEY, write) : write()
  }
  return [state, commit]
}
