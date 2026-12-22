// Chapter 0. Where we are, and the case file (5 minutes).
//
// Five pictures: one request with today's part marked, six rows of the Orders
// table with what each endpoint reads, response times on one scale, a year in
// which only the page changed, and the slow page itself.

import { CASE, ORDERS, ORDERS_HEAD, code, seg, lit } from './case.js';

// ---------- One request, and the part each session covered ----------
const REQUEST = {
  kind: 'lanes',
  label: 'One request from the browser to the database and back. Earlier sessions covered the network, the endpoint and EF Core. Today covers the time spent in the database.',
  lanes: [
    { label: 'One request', segs: [seg(0, 14, 'network', 'dim'), seg(14, 30, 'endpoint', 'dim'), seg(30, 44, 'EF Core', 'dim'), seg(44, 86, 'the database', 'accent'), seg(86, 100, 'network', 'dim')] },
    { label: 'Covered in', segs: [seg(0, 14, 'BW-01', 'ghost'), seg(14, 30, 'BW-03', 'ghost'), seg(30, 44, 'BW-04', 'ghost'), seg(44, 86, 'BW-05: today', 'soft'), seg(86, 100, 'BW-01', 'ghost')] },
  ],
  spans: [{ from: 44, to: 86, text: 'BW-02: most of the waiting happens here' }],
  say: 'Each earlier session ended with “and then the database answers”.',
};

// ---------- Six rows, and what each endpoint reads ----------
const ENDPOINTS = {
  kind: 'cells', data: true, head: ORDERS_HEAD, rows: ORDERS,
  title: 'The Orders table: six of its rows',
  label: 'Six rows of the Orders table. One endpoint reads a single row by its key. The other reads every row of one customer.',
  views: [
    { label: 'GET /orders/1004', hlRow: 3, say: 'One order, found by its key.' },
    { label: 'GET /customers/7/orders', rows: lit(ORDERS, (r) => r[1] === '7', 'hit', 'out'), say: 'Every order of one customer, newest first, 50 to a page.' },
  ],
};

// ---------- Response times, on one scale ----------
const ms = (n) => (n >= 1000 ? `${n / 1000} s` : `${n} ms`);
const bar = (sub, value, tone, label = 'History page') => ({ label, sub, value, show: ms(value), tone });
const page = {
  jan: (tone) => bar('January', CASE.janMs, tone),
  dec: (tone) => bar('December', CASE.decS * 1000, tone),
  cut: (tone) => ({ ...bar('some requests', CASE.timeoutS * 1000, tone), show: `${CASE.timeoutS} s, error` }),
};
const one = (month) => bar(month, CASE.fastMs, 'accent', 'One order by id');
const response = (at) => ({
  kind: 'bars', at, max: CASE.timeoutS * 1000, title: `Response time, all on one scale: 0 to ${CASE.timeoutS} seconds`,
  label: 'Response times as bars on one scale. The history page took 40 ms in January and 9 seconds in December, and some requests stop at 30 seconds. Opening one order took 2 ms in both months.',
  views: [
    { label: 'January', rows: [page.jan('accent')], say: 'Forty milliseconds. On this scale the bar is hard to see.' },
    { label: 'December', rows: [page.jan(), page.dec('accent')], say: 'The same page, eleven months later: more than two hundred times slower.' },
    { label: 'Some requests', rows: [page.jan(), page.dec(), page.cut('accent')], say: `Some requests are cut off at exactly ${CASE.timeoutS} seconds, never 29 or 31.` },
    { label: 'The other endpoint', rows: [page.jan(), page.dec(), page.cut(), one('January'), one('December')], say: 'Same table, same server, same year, and still 2 ms.' },
  ],
});

// ---------- A year in which only the page changed ----------
const YEAR = {
  kind: 'lanes', ticks: [{ at: 4, text: 'January' }, { at: 50, text: 'June' }, { at: 95, text: 'December' }],
  label: 'From January to December the code, the queries and the server stayed the same. The history page went from 40 ms to 9 seconds.',
  lanes: [
    { label: 'Code', segs: [seg(0, 100, 'the same release all year')] },
    { label: 'Queries', segs: [seg(0, 100, 'the same SQL')] },
    { label: 'Server', segs: [seg(0, 100, 'the same machine, the same settings')] },
    { label: 'History page', dots: [{ at: 6, text: `${CASE.janMs} ms` }, { at: 94, text: `${CASE.decS} s`, tone: 'accent' }] },
  ],
  say: 'Three things stayed the same for eleven months. The page did not.',
};

// ---------- The slow page itself ----------
const PAGE_ROWS = [
  ['1006', '15 Dec 2026', '1 line', '29.00', 'new'],
  ['1005', '12 Dec 2026', '1 line', '9.00', 'sale,new'],
  ['1003', '9 Dec 2026', '2 lines', '33.50', 'red,sale'],
  ['…', '…', '…', '…', '…'],
];
const PAGE = {
  kind: 'cells', text: true, head: ['Order', 'Date', 'Lines', 'Total', 'Tags'], rows: PAGE_ROWS,
  title: 'Order history, customer 7, page 1',
  label: 'The order history page as the user sees it: one customer’s orders, newest first, 50 to a page, each with its number of lines, and an optional filter on a tag.',
  views: [
    { label: 'Newest first', hlCol: 1, say: 'One customer’s orders, sorted by date, newest at the top.' },
    { label: '50 per page', rows: lit(PAGE_ROWS, () => true, 'soft'), say: `${CASE.page} orders to a page. Later pages are fetched with ${code('OFFSET')}.` },
    { label: 'Line counts', hlCol: 2, say: 'Each row shows the order and how many lines it has.' },
    { label: 'Tag filter', hlCol: 4, say: `An optional filter, ${code('?tag=sale')}, keeps the orders that carry that tag.` },
  ],
};

export const ch0 = [
  {
    chapter: 0, title: 'Where we are',
    slides: [
      {
        kind: 'title', eyebrow: 'BW-05 · Backend Track · All-Stack Engineering Programme',
        title: 'Database Design & Data Fundamentals',
        text: 'From one table to a billion rows.',
        byline: ['MD ABS Jabed', 'Senior Software Engineer II, Core Engineering Team, Astha IT', '22 December 2026'],
        notes: 'Welcome. Housekeeping: 2.5 hours, one 10-minute break after chapter 4, questions in Meet chat at any time. I will ask you to type guesses in chat several times: please do, it is the interactive part. Keys: arrows move, 1 to 9 switch a picture between its cases, O shows all slides, N shows these notes.',
      },
      {
        title: 'Four sessions stopped at the database door',
        text: 'Today is about that answer. BW-06 and BW-07 build on it: caching, queues and scaling.',
        viz: REQUEST,
        notes: 'One line per earlier session, no more. Read the top bar left to right: the request crosses the network (BW-01), reaches an endpoint that pages and filters (BW-03), goes through the repository and EF Core (BW-04), and then waits for the database. BW-02 said most backend time is spent in that wait. Every session so far ended with "and then the database answers". Today is about the wide part of the bar.',
      },
    ],
  },
  {
    chapter: 0, title: 'The case file',
    slides: [
      {
        title: 'Two endpoints read one table',
        text: `${code('GET /orders/{id}')} opens one order. ${code('GET /customers/{id}/orders')} lists a customer’s history.`,
        viz: ENDPOINTS,
        notes: 'The same Orders domain as the BW-02 sample endpoint and the BW-04 sample solution. Press 1 and 2, or click the buttons: the first endpoint needs one row, the second needs every row of one customer. Both read the same table. These six rows come back all session; customer 7 has the most orders here, as in the real data.',
      },
      {
        title: 'January: the history page is fast',
        figure: { value: CASE.janMs, unit: 'ms', label: 'order history page' },
        viz: response(0),
        notes: 'Nobody complains. Nobody looks at it. The scale of the picture runs to 30 seconds, so 40 ms is a sliver. The next three slides add one bar each.',
      },
      {
        title: 'December: the same page takes 9 seconds',
        figure: { value: CASE.decS, unit: 's', label: 'the same page, eleven months later' },
        viz: response(1),
        notes: `From ${CASE.janMs} ms to ${CASE.decS} s is more than two hundred times slower. Ask: has anyone here seen a page age like this?`,
      },
      {
        title: 'Sometimes it stops at exactly 30 seconds',
        text: 'The request is cut off, and the user gets an error.',
        figure: { value: CASE.timeoutS, unit: 's', label: 'then an error' },
        viz: response(2),
        notes: 'The exactness is a clue: never 29, never 31. Keep it in mind; chapter 3 explains it.',
      },
      {
        title: 'The other endpoint never slowed down',
        text: 'Same table, same server, same year.',
        figure: { value: CASE.fastMs, unit: 'ms', label: 'GET /orders/{id}, January and December' },
        viz: response(3),
        notes: 'An overloaded server would slow both endpoints. Something is different about the second query. Chapter 4 answers why this one stays fast.',
      },
      {
        title: 'And nothing was deployed',
        text: 'Same code, same queries, same server. Who did it?',
        figure: { value: 0, label: 'deployments between January and December', roll: false },
        viz: YEAR,
        notes: 'This is the case file for the whole session. Mostly solved by the break, closed in the last ten minutes. Leave the question open: three lanes are flat, and one thing changed anyway.',
      },
      {
        title: 'The slow page, exactly',
        text: 'Every verdict today depends on six facts. Four are on the page itself.',
        points: [
          'The database is SQL Server, with default settings.',
          'The schema was written by hand years ago. Nobody owns it.',
        ],
        viz: PAGE,
        notes: 'Go through the four buttons quickly and do not explain them yet. Each fact comes back as evidence: paging in chapter 4, line counts in chapter 4, the tag filter in chapter 2, default settings in chapter 3, no owner in chapter 5.',
      },
      {
        title: 'Six suspects',
        text: 'Each chapter questions one or two. A card turns when the evidence is in.',
        board: { turned: 0 },
        notes: 'Do not explain the suspects. Let the names sit. Optional: ask people to type their prime suspect in chat now, and check at the break who was right.',
        vote: 'Who is your prime suspect?',
      },
      {
        kind: 'checkpoint', title: 'Two acts, eight stops',
        know: 'The case, and the route for today. The strip at the top always shows where we are.',
        goal: '<b>Read a database design</b>, and <b>explain why a query is slow</b>.',
        notes: 'Act 1 before the break: why is it slow. Act 2 after: change it, grow it, choose where it lives. The counter beside the strip shows how big the Orders table is at each stop: 1K, 10K, 100K, 10M, 1B.',
      },
    ],
  },
];
