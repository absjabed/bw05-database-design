// Chapter 0. Where we are, and the case file (5 minutes).

import { CASE, diagram } from './case.js';

// The cast of the case file: one request path, three boxes.
const browser = (o = {}) => ({ x: -2.5, y: 0, title: 'Browser', sub: 'order history', tone: 'c', ...o });
const api = (o = {}) => ({ x: 0, y: 0, title: 'Orders API', sub: '.NET', tone: 'a', ...o });
const db = (o = {}) => ({ x: 2.5, y: 0, title: 'SQL Server', sub: 'Orders table', tone: 'd', ...o });
const path = (flow) => ({ ask: { from: 'browser', to: 'api', flow }, query: { from: 'api', to: 'db', flow } });

export const ch0 = [
  {
    chapter: 0, title: 'Where we are',
    slides: [
      {
        kind: 'title', eyebrow: 'BW-05 · Backend Track · All-Stack Engineering Programme',
        title: 'Database Design & Data Fundamentals',
        text: 'From one table to a billion rows.',
        byline: ['MD ABS Jabed', 'Senior Software Engineer II, Core Engineering Team, Astha IT', '22 December 2026'],
        notes: 'Welcome. Housekeeping: 2.5 hours, one 10-minute break after chapter 4, questions in Meet chat at any time. I will ask you to type guesses in chat several times: please do, it is the interactive part. Keys: arrows move, O shows all slides, N shows these notes.',
      },
      {
        title: 'Four sessions stopped at the database door',
        text: 'Today we open it.',
        table: {
          head: ['Session', 'It said', 'Today'],
          rows: [
            ['BW-01', 'A request travels until “the server sends the answer”', 'Where the answer comes from'],
            ['BW-02', 'Most backend time is spent waiting on databases', 'What it is waiting for'],
            ['BW-03', 'REST endpoints page and filter', 'What paging costs inside the database'],
            ['BW-04', 'Repository and Unit of Work sit on EF Core', 'What is underneath'],
            ['BW-05', '<b>How data is stored</b>', '<b>You are here</b>'],
            ['BW-06, 07', 'Architecture and system design', 'Next: caching, queues, scaling services'],
          ],
          hl: 4,
        },
        notes: 'One line per earlier session, no more. The point: every session so far ended with "and then the database answers". Today is about that answer.',
      },
    ],
  },
  {
    chapter: 0, title: 'The case file',
    createScene: diagram('A browser calling the Orders API, which queries the Orders table in SQL Server'),
    slides: [
      {
        title: 'Two endpoints read one table',
        text: '<code>GET /orders/{id}</code> opens one order. <code>GET /customers/{id}/orders</code> lists a customer’s history.',
        state: { nodes: { browser: browser(), api: api({ tag: '2 endpoints' }), db: db() }, links: path(false) },
        notes: 'The same Orders domain as the BW-02 sample endpoint and the BW-04 sample solution. Both endpoints read the same table.',
      },
      {
        title: 'January: the history page is fast',
        figure: { value: CASE.janMs, unit: 'ms', label: 'order history page' },
        state: { nodes: { browser: browser(), api: api(), db: db({ cls: 'is-active', tag: `${CASE.janMs} ms`, tagTone: 'accent' }) }, links: path(true) },
        notes: 'Nobody complains. Nobody looks at it.',
      },
      {
        title: 'December: the same page takes 9 seconds',
        figure: { value: CASE.decS, unit: 's', label: 'the same page, eleven months later' },
        state: { nodes: { browser: browser(), api: api(), db: db({ cls: 'is-active', tag: `${CASE.decS} seconds`, tagTone: 'accent' }) }, links: path(true) },
        notes: `From ${CASE.janMs} ms to ${CASE.decS} s is more than two hundred times slower. Ask: has anyone here seen a page age like this?`,
      },
      {
        title: 'Sometimes it stops at exactly 30 seconds',
        text: 'Not 29, not 31. The request is cut off.',
        figure: { value: CASE.timeoutS, unit: 's', label: 'then an error' },
        state: { nodes: { browser: browser(), api: api({ cls: 'is-active', tag: 'timeout', tagTone: 'accent' }), db: db() }, links: { ask: { from: 'browser', to: 'api', flow: true }, query: { from: 'api', to: 'db', dashed: true } } },
        notes: 'The exactness is a clue. Keep it in mind; chapter 3 explains it.',
      },
      {
        title: 'The other endpoint never slowed down',
        text: 'Same table, same server, same year.',
        figure: { value: CASE.fastMs, unit: 'ms', label: 'GET /orders/{id}, January and December' },
        state: { nodes: { browser: browser(), api: api(), db: db({ cls: 'is-found', tag: `still ${CASE.fastMs} ms`, tagTone: 'accent' }) }, links: path(true) },
        notes: 'So the server is not simply overloaded. Something is different about the second query. Chapter 4 answers why this one stays fast.',
      },
      {
        title: 'And nothing was deployed',
        text: 'Same code, same queries, same server. Who did it?',
        figure: { value: 0, label: 'deployments between January and December', roll: false },
        state: { nodes: { browser: browser(), api: api({ cls: 'is-active', tag: 'same code', tagTone: 'accent' }), db: db() }, links: path(true) },
        notes: 'This is the case file for the whole session. Mostly solved by the break, closed in the last ten minutes.',
      },
    ],
  },
  {
    chapter: 0, title: 'The case file',
    slides: [
      {
        title: 'The slow page, exactly',
        text: 'Every verdict today depends on these six facts.',
        table: {
          rows: [
            ['Shows', 'One customer’s orders, newest first'],
            ['Paging', `${CASE.page} per page, using <code>OFFSET</code>`],
            ['Each row', 'The order, plus how many lines it has'],
            ['Filter', 'Optional <code>?tag=sale</code>'],
            ['Database', 'SQL Server, default settings'],
            ['Schema', 'Written by hand years ago. Nobody owns it.'],
          ],
        },
        notes: 'Read these quickly, do not explain them yet. Each line comes back as evidence: paging in chapter 4, line counts in chapter 4, the tag filter in chapter 2, default settings in chapter 3, no owner in chapter 5.',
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
        mondayLabel: 'You leave able to',
        monday: '<b>Read a database design</b>, and <b>explain why a query is slow</b>.',
        next: 'What does this data look like, and how do we ask it anything?',
        notes: 'Act 1 before the break: why is it slow. Act 2 after: change it, grow it, choose where it lives. The counter beside the strip shows how big the Orders table is at each stop: 1K, 10K, 100K, 10M, 1B.',
      },
    ],
  },
];
