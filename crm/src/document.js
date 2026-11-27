import { code, dateText, gross, money } from './model.js'

export function documentData(o) {
  const typeTitle = {
    'Комплекс услуг': 'на организацию погребения',
    Кремация: 'на организацию кремации',
    'Груз 200': 'на перевозку груза 200',
  }[o.type]
  return {
    title: 'Договор № ' + code(o),
    subtitle: typeTitle,
    date: dateText(o.contract.date),
    details: [
      ['Исполнитель', 'Демонстрационное бюро «Мемория»'],
      ['Заказчик', o.client],
      ['Телефон', o.phone],
      ['Адрес заказчика', o.address],
      ['ФИО усопшего', o.deceased],
      ['Дата рождения', o.born && dateText(o.born)],
      ['Дата ухода', o.died && dateText(o.died)],
      ['Дата церемонии', o.ceremony && dateText(o.ceremony)],
      [
        o.type === 'Кремация' ? 'Крематорий или зал' : 'Место церемонии',
        o.place,
      ],
      ...(o.type === 'Груз 200'
        ? [
            ['Пункт отправления', o.origin],
            ['Пункт назначения', o.destination],
          ]
        : []),
    ].filter(([, v]) => v),
    headers: ['Наименование', 'Кол-во', 'Цена', 'Сумма'],
    rows: o.lines.map((l) => [
      l.name,
      l.qty + ' ' + l.unit,
      money(l.price),
      money(l.price * l.qty),
    ]),
    subtotal: money(gross(o.lines)),
    discount: o.discount + ' %',
    total: money(o.contract.total),
    terms:
      'Бюро предоставляет перечисленные товары и услуги на согласованную сумму. Заказчик принимает заказ по указанному составу и стоимости.',
    signatures: [
      'Исполнитель __________________',
      'Заказчик __________________',
    ],
    note: o.note,
  }
}
const xml = (s) =>
  String(s)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
export async function wordFile(o) {
  const { default: JSZip } = await import('jszip')
  const zip = new JSZip(),
    d = documentData(o)
  const paragraph = (
    value,
    { size = 22, bold = false, title = false, after = 65 } = {},
  ) =>
    '<w:p><w:pPr>' +
    (title ? '<w:pStyle w:val="Title"/>' : '') +
    '<w:spacing w:after="' +
    after +
    '"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/>' +
    (bold ? '<w:b/>' : '') +
    '<w:sz w:val="' +
    size +
    '"/></w:rPr><w:t xml:space="preserve">' +
    xml(value) +
    '</w:t></w:r></w:p>'
  const widths = [3920, 1200, 1700, 1900]
  const row = (cells, heading = false) =>
    '<w:tr><w:trPr><w:cantSplit/>' +
    (heading ? '<w:tblHeader/>' : '') +
    '</w:trPr>' +
    cells
      .map(
        (v, i) =>
          '<w:tc><w:tcPr><w:tcW w:w="' +
          widths[i] +
          '" w:type="dxa"/>' +
          (heading ? '<w:shd w:fill="EBE7E6"/>' : '') +
          '</w:tcPr>' +
          paragraph(v, { bold: heading, after: 65, size: 20 }) +
          '</w:tc>',
      )
      .join('') +
    '</w:tr>'
  const table =
    '<w:tbl><w:tblPr><w:tblW w:w="8720" w:type="dxa"/><w:tblBorders><w:bottom w:val="single" w:sz="6" w:color="BBBBBB"/><w:insideH w:val="single" w:sz="4" w:color="DDDDDD"/></w:tblBorders><w:tblCellMar><w:top w:w="65" w:type="dxa"/><w:left w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>' +
    widths.map((w) => '<w:gridCol w:w="' + w + '"/>').join('') +
    '</w:tblGrid>' +
    row(d.headers, true) +
    d.rows.map((r) => row(r)).join('') +
    '</w:tbl>'
  const body = [
    paragraph('Мемория   /   Демонстрационный образец', {
      size: 18,
      after: 180,
    }),
    paragraph(d.title, { title: true, bold: true, size: 36 }),
    paragraph(d.subtitle + ' от ' + d.date, { after: 170 }),
    ...d.details.map(([k, v]) => paragraph(k + ' — ' + v)),
    paragraph('Состав заказа', { bold: true, size: 24, after: 80 }),
    table,
    paragraph(
      'Сумма до скидки — ' + d.subtotal + '     Скидка — ' + d.discount,
    ),
    paragraph('Итого к оплате — ' + d.total, {
      bold: true,
      size: 25,
      after: 130,
    }),
    paragraph(d.terms),
    ...(d.note ? [paragraph('Комментарий — ' + d.note)] : []),
    paragraph(d.signatures.join('       '), { after: 0 }),
  ].join('')
  const ns = 'http://schemas.openxmlformats.org/'
  zip.file(
    '[Content_Types].xml',
    '<Types xmlns="' +
      ns +
      'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>',
  )
  zip.file(
    '_rels/.rels',
    '<Relationships xmlns="' +
      ns +
      'package/2006/relationships"><Relationship Id="rId1" Type="' +
      ns +
      'officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  )
  zip.file(
    'word/_rels/document.xml.rels',
    '<Relationships xmlns="' +
      ns +
      'package/2006/relationships"><Relationship Id="rId1" Type="' +
      ns +
      'officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
  )
  zip.file(
    'word/styles.xml',
    '<w:styles xmlns:w="' +
      ns +
      'wordprocessingml/2006/main"><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/></w:style></w:styles>',
  )
  zip.file(
    'word/document.xml',
    '<w:document xmlns:w="' +
      ns +
      'wordprocessingml/2006/main"><w:body>' +
      body +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1050" w:right="1350" w:bottom="1050" w:left="1350"/></w:sectPr></w:body></w:document>',
  )
  return zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    mimeType:
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  })
}
export function download(blob, name) {
  const url = URL.createObjectURL(blob),
    a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 15000)
}
