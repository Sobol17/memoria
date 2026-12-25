import { code, dateText, orderAmount } from './model.js'

export async function payrollFile(people, history) {
  const { default: ExcelJS } = await import('exceljs')
  const book = new ExcelJS.Workbook()
  function sheet(name, headers) {
    const ws = book.addWorksheet(name)
    ws.columns = headers.map((header) => ({
      header,
      width: Math.max(16, header.length + 4),
    }))
    ws.getRow(1).font = { bold: true }
    ws.views = [{ state: 'frozen', ySplit: 1 }]
    return ws
  }
  const summary = sheet('Ведомость', [
    'Сотрудник',
    'Заказов',
    'Ставки, ₽',
    'Проценты, ₽',
    'Начислено, ₽',
    'Выплачено, ₽',
    'К выплате, ₽',
  ])
  const detail = sheet('По заказам', [
    'Заказ',
    'Дата завершения',
    'Сотрудник',
    'Бригада',
    'Сумма заказа, ₽',
    'Ставка, ₽',
    'Процент',
    'Премия, ₽',
    'Начислено, ₽',
    'Выплачено, ₽',
    'К выплате, ₽',
  ])
  const payments = sheet('Выплаты', [
    'Дата выплаты',
    'Заказ',
    'Сотрудник',
    'Бригада',
    'Выплачено, ₽',
    'Комментарий',
  ])
  summary.getColumn(1).width = 28
  for (const ws of [detail, payments]) {
    ws.getColumn(3).width = 28
    ws.getColumn(4).width = 24
  }
  payments.getColumn(6).width = 36
  for (const p of people) {
    summary.addRow([
      p.name,
      p.rows.length,
      p.flatTotal,
      p.bonus,
      p.total,
      p.paid,
      p.due,
    ])
    for (const row of p.rows) {
      const o = row.order
      detail.addRow([
        code(o),
        dateText(o.closed),
        p.name,
        row.team?.name || '—',
        orderAmount(o),
        row.flat,
        row.rate,
        row.bonus,
        row.total,
        row.paid,
        row.due,
      ])
    }
  }
  for (const item of history) {
    payments.addRow([
      dateText(item.date),
      code(item.order),
      item.name,
      item.team?.name || '—',
      item.amount,
      item.note,
    ])
  }
  return new Blob([await book.xlsx.writeBuffer()], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}
