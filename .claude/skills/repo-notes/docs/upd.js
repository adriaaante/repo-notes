// УПД (универсальный передаточный документ), статус «2» — передаточный документ (акт): Исполнитель на УСН, без НДС,
// счёт-фактуру не выставляет. Делать ВМЕСТО акта, когда бухгалтерия клиента просит именно УПД (закрывает счета месяца).
// Форма — письмо ФНС от 21.10.2013 № ММВ-20-3/96@ (с графами 1, 1а, 5а, 10–11 действующей редакции). Лист А4 альбомный,
// одна страница. Номер — из next-number.py; после сборки: check-docx.py "<файл>" --logo, docx-pdf.sh, finance-log, crm.js sync.
const fs = require('fs');
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, BorderStyle, VerticalAlign, PageOrientation } = require('docx');
const L = require('./lib.js');
const C = L.CLIENT;
const CFG = Object.assign({
  num: C.prefix + '00_', date: '__.__.2026', dateText: '«__» ________ 2026 г.',
  items: [{ name: 'Услуги по продвижению за ________ 2026 г.', price: '120 000,00' }],
  total: '120 000,00',
  basis: C.contract,
  out: 'УПД №' + C.prefix + '00_ ________ 2026 (120 000).docx',
}, process.env.FF_DOC_CFG ? JSON.parse(process.env.FF_DOC_CFG) : {});   // CRM FutureFlow передаёт CFG сюда (тот же макет)
const INN_KPP = (() => { const n = String(C.inn_kpp).match(/\d{9,12}/g) || []; return `${n[0] || '—'} / ${n[1] || '—'}`; })();   // у ИП КПП нет
const BUYER = C.full && C.full !== C.short ? C.full.replace(/\s*\(.*$/, '') + ` (${C.short})` : C.short;
const W = 15700;                                   // полоса набора: А4 альбомный (16838) минус поля по 567
const F = L.F, S = 15;                             // 7,5 pt — как в типовой форме
const TB = { style: BorderStyle.SINGLE, size: 4, color: '000000' }, NO = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const run = (text, o = {}) => new TextRun({ text, font: F, size: o.size || S, bold: !!o.bold });
const par = (text, o = {}) => new Paragraph({ alignment: o.align || AlignmentType.LEFT, spacing: { before: o.before || 0, after: o.after || 0, line: 185 },
  children: String(text).split('\n').map((s, i) => new TextRun({ text: s, font: F, size: o.size || S, bold: !!o.bold, break: i ? 1 : 0 })) });
const cell = (content, w, o = {}) => new TableCell({
  width: { size: w, type: WidthType.DXA }, columnSpan: o.span, rowSpan: o.rows, verticalAlign: o.top ? VerticalAlign.TOP : VerticalAlign.CENTER,
  margins: { top: 15, bottom: 15, left: 50, right: 50 },
  borders: o.none ? { top: NO, bottom: NO, left: NO, right: o.rightLine ? TB : NO } : { top: TB, bottom: TB, left: TB, right: TB },
  children: Array.isArray(content) ? content : [par(content, { align: o.align || AlignmentType.CENTER, bold: o.bold, size: o.size })],
});
const table = (rows, widths) => new Table({ width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA }, columnWidths: widths, rows });
const line = (label, value, code) => new Paragraph({ spacing: { after: 0, line: 185 }, children: [run(label + ' '), run(value, { bold: true }), run('  ' + code)] });

// ── шапка: слева статус, справа реквизиты счёта-фактуры ──
const LW = 2300, RW = W - LW;
const head = table([new TableRow({ children: [
  cell([par('Универсальный передаточный документ', { bold: true, size: 17, after: 80 }), par('Статус: 2', { bold: true, size: 18, after: 80 }),
    par('1 — счёт-фактура и передаточный документ (акт)\n2 — передаточный документ (акт)', { size: 13 })], LW, { none: true, rightLine: true, top: true }),
  cell([
    new Paragraph({ spacing: { after: 0, line: 185 }, children: [run('Счёт-фактура № ', { size: 17 }), run(CFG.num, { bold: true, size: 17 }), run(' от ', { size: 17 }), run(CFG.dateText, { bold: true, size: 17 }), run('  (1)')] }),
    line('Исправление №', '— от —', '(1а)'),
    line('Продавец:', 'Индивидуальный предприниматель Зайдель Адриан Патрик', '(2)'),
    line('Адрес:', '115407, г. Москва, ул. Затонная, д. 5, корп. 4, кв. 27', '(2а)'),
    line('ИНН/КПП продавца:', '772590578053 / —', '(2б)'),
    line('Грузоотправитель и его адрес:', '—', '(3)'),
    line('Грузополучатель и его адрес:', '—', '(4)'),
    line('К платёжно-расчётному документу №', '— от —', '(5)'),
    line('Документ об отгрузке: № п/п 1 №', `${CFG.num} от ${CFG.date} г.`, '(5а)'),
    line('Покупатель:', BUYER, '(6)'),
    line('Адрес:', C.address, '(6а)'),
    line('ИНН/КПП покупателя:', INN_KPP, '(6б)'),
    line('Валюта: наименование, код', 'Российский рубль, 643', '(7)'),
    line('Идентификатор государственного контракта, договора (соглашения) (при наличии):', '—', '(8)'),
  ], RW, { none: true, top: true }),
] })], [LW, RW]);

// ── таблица услуг ──
const cols = [900, 500, 4300, 700, 500, 800, 700, 1100, 1300, 800, 800, 900, 1300, 500, 700];   // сумма = W − 0
const fix = W - cols.reduce((a, b) => a + b, 0); cols[2] += fix;
const H = ['Код товара/ работ, услуг', '№ п/п', 'Наименование товара (описание выполненных работ, оказанных услуг), имущественного права', 'Код вида товара',
  'Единица измерения', null, 'Коли-чество (объём)', 'Цена (тариф) за единицу измерения', 'Стоимость товаров (работ, услуг), имущественных прав без налога — всего',
  'В том числе сумма акциза', 'Нало-говая ставка', 'Сумма налога, предъяв-ляемая покупателю', 'Стоимость товаров (работ, услуг), имущественных прав с налогом — всего',
  'Страна происхождения товара', null];
const goods = table([
  new TableRow({ tableHeader: true, children: [
    cell(H[0], cols[0], { rows: 2, size: 13 }), cell(H[1], cols[1], { rows: 2, size: 13 }), cell(H[2], cols[2], { rows: 2, size: 13 }), cell(H[3], cols[3], { rows: 2, size: 13 }),
    cell(H[4], cols[4] + cols[5], { span: 2, size: 13 }), cell(H[6], cols[6], { rows: 2, size: 13 }), cell(H[7], cols[7], { rows: 2, size: 13 }), cell(H[8], cols[8], { rows: 2, size: 13 }),
    cell(H[9], cols[9], { rows: 2, size: 13 }), cell(H[10], cols[10], { rows: 2, size: 13 }), cell(H[11], cols[11], { rows: 2, size: 13 }), cell(H[12], cols[12], { rows: 2, size: 13 }),
    cell(H[13], cols[13] + cols[14], { span: 2, size: 13 })] }),
  new TableRow({ tableHeader: true, children: [cell('код', cols[4], { size: 13 }), cell('условное обозна-чение', cols[5], { size: 13 }), cell('код', cols[13], { size: 13 }), cell('краткое наиме-нование', cols[14], { size: 13 })] }),
  new TableRow({ children: ['А', '1', '1а', '1б', '2', '2а', '3', '4', '5', '6', '7', '8', '9', '10', '10а'].map((x, i) => cell(x, cols[i], { size: 13 })) }),
  ...CFG.items.map((it, n) => new TableRow({ children: ['—', String(n + 1), it.name, '—', '—', '—', '1', it.price, it.price, 'без акциза', 'без НДС', 'без НДС', it.price, '—', '—']
    .map((x, i) => cell(x, cols[i], { align: i === 2 ? AlignmentType.LEFT : [7, 8, 12].includes(i) ? AlignmentType.RIGHT : AlignmentType.CENTER })) })),
  new TableRow({ children: [
    cell('Всего к оплате (9)', cols.slice(0, 8).reduce((a, b) => a + b, 0), { span: 8, align: AlignmentType.LEFT, bold: true }),
    cell(CFG.total, cols[8], { align: AlignmentType.RIGHT, bold: true }), cell('Х', cols[9] + cols[10], { span: 2 }), cell('без НДС', cols[11], { bold: true }),
    cell(CFG.total, cols[12], { align: AlignmentType.RIGHT, bold: true }), cell('', cols[13] + cols[14], { span: 2 })] }),
], cols);

// ── подписи счёта-фактуры (при статусе 2 подписывает только предприниматель) ──
const third = Math.floor(W / 3);
const sf = table([new TableRow({ children: [
  cell([par('Руководитель организации\nили иное уполномоченное лицо   ____________   ____________', { size: 14 }), par('                                                           (подпись)            (ф. и. о.)', { size: 11 })], third, { none: true, top: true }),
  cell([par('Главный бухгалтер\nили иное уполномоченное лицо   ____________   ____________', { size: 14 }), par('                                                           (подпись)            (ф. и. о.)', { size: 11 })], third, { none: true, top: true }),
  cell([par('Индивидуальный предприниматель\nили иное уполномоченное лицо   ____________   Зайдель А. П.', { size: 14 }), par('ОГРНИП 325774600319981', { size: 13 })], W - 2 * third, { none: true, top: true }),
] })], [third, third, W - 2 * third]);

// ── передаточная часть ──
const half = Math.floor(W / 2);
const row = (a, b) => new TableRow({ children: [cell(a, half, { none: true, rightLine: true, top: true }), cell(b, W - half, { none: true, top: true })] });
const lab = (text, code) => new Paragraph({ spacing: { before: 30, after: 0, line: 185 }, children: [run(text + ' '), run(code)] });
const val = (text) => par(text, { bold: true });
const sub = (text) => par(text, { size: 11 });
const lower = table([
  row([lab('Товар (груз) передал / услуги, результаты работ, права сдал', '[10]'), val('Индивидуальный предприниматель   ______________   Зайдель А. П.'), sub('(должность)                                                   (подпись)                 (ф. и. о.)'),
       lab('Дата отгрузки, передачи (сдачи)', '[11]'), val(CFG.dateText),
       lab('Иные сведения об отгрузке, передаче', '[12]'), val('Услуги оказаны полностью и в срок.'),
       lab('Ответственный за правильность оформления факта хозяйственной жизни', '[13]'), val('Индивидуальный предприниматель   ______________   Зайдель А. П.'), sub('(должность)                                                   (подпись)                 (ф. и. о.)'),
       lab('Наименование экономического субъекта — составителя документа (в т. ч. комиссионера / агента)', '[14]'), val('ИП Зайдель Адриан Патрик, ИНН 772590578053')],
      [lab('Товар (груз) получил / услуги, результаты работ, права принял', '[15]'), val('______________________   ______________   ______________________'), sub('(должность)                                         (подпись)                 (ф. и. о.)'),
       lab('Дата получения (приёмки)', '[16]'), val('«____» ______________ 20___ г.'),
       lab('Иные сведения о получении, приёмке', '[17]'), val('Претензий по объёму, качеству и срокам оказания услуг нет.'),
       lab('Ответственный за правильность оформления факта хозяйственной жизни', '[18]'), val('______________________   ______________   ______________________'), sub('(должность)                                         (подпись)                 (ф. и. о.)'),
       lab('Наименование экономического субъекта — составителя документа', '[19]'), val(`${C.short}, ИНН/КПП ${INN_KPP}`),
       par('М.П.', { before: 60 })]),
], [half, W - half]);

const doc = new Document({ sections: [{
  properties: { page: { size: { orientation: PageOrientation.LANDSCAPE, width: 11906, height: 16838 }, margin: { top: 567, right: 567, bottom: 567, left: 567 } } },
  children: [
    L.logo(),
    head, par('', { after: 60 }), goods, par('', { after: 80 }), sf,
    new Paragraph({ spacing: { before: 100, after: 20, line: 185 }, children: [run('Основание передачи (сдачи) / получения (приёмки): '), run(CFG.basis, { bold: true }), run('  [8]')] }),
    new Paragraph({ spacing: { after: 60, line: 185 }, children: [run('Данные о транспортировке и грузе: '), run('—', { bold: true }), run('  [9]')] }),
    lower,
  ],
}] });
Packer.toBuffer(doc).then((b) => { fs.writeFileSync(CFG.out, b); console.log('ok', CFG.out); });
