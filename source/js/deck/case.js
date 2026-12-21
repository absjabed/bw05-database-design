// Shared by every chapter: the session's chapters, the suspects of the case
// file, the numbers the slides quote, and the helper that makes a diagram.

import { createDiagramScene } from '../engine/diagram.js';

// ---------- The session ----------
// `rows` is the size of the Orders table at that point of the story.
// `ends` is the planned clock offset at which the chapter should be finished.
export const CHAPTERS = [
  { n: 0, act: 1, short: 'Case file', title: 'Where we are, and the case file', rows: '', ends: '0:05' },
  { n: 1, act: 1, short: 'Basics', title: 'Relational basics', rows: '1K', ends: '0:15' },
  { n: 2, act: 1, short: 'Design', title: 'Designing tables', rows: '10K', ends: '0:31' },
  { n: 3, act: 1, short: 'Transactions', title: 'Transactions and concurrency', rows: '100K', ends: '0:51' },
  { n: 4, act: 1, short: 'Indexes', title: 'Indexes, plans and debugging', rows: '10M', ends: '1:14' },
  { n: 5, act: 2, short: 'EF Core', title: 'From code to database: EF Core', rows: '10M', ends: '1:46' },
  { n: 6, act: 2, short: 'Scale', title: 'When data outgrows one server', rows: '1B', ends: '1:56' },
  { n: 7, act: 2, short: 'Stores', title: 'Search, and choosing a database', rows: '1B', ends: '2:14' },
  { n: 8, act: 2, short: 'Your job', title: 'How this shows up in your job', rows: '1B', ends: '2:24' },
];

// ---------- The case file ----------
// Cards are turned in this order: `board: { turned: n }` shows the first n face up.
export const SUSPECTS = [
  { name: 'The table design', verdict: 'Accomplice', why: 'Tags squeezed into one text column, searched with <code>LIKE \'%sale%\'</code>' },
  { name: 'A long transaction', verdict: 'Accomplice', why: 'A bulk archive job blocks every reader: the 30-second timeouts' },
  { name: 'A missing index', verdict: 'Guilty', why: 'No index on <code>CustomerId</code>: the whole table is read, and the table grows' },
  { name: 'N+1 queries', verdict: 'Accomplice', why: '51 statements per page multiply every other delay' },
  { name: 'OFFSET paging', verdict: 'Accomplice', why: 'Deep pages read thousands of rows and throw them away' },
  { name: 'Unbounded growth', verdict: 'Motive', why: 'Nothing is ever archived' },
];

// Numbers of the story. Every slide takes them from here, so picture, words
// and big figure cannot disagree.
export const CASE = {
  fastMs: 2,            // GET /orders/{id}, January and December
  janMs: 40,            // GET /customers/{id}/orders, January
  decS: 9,              // the same page, December
  timeoutS: 30,         // default command timeout
  page: 50,             // orders per page
  statements: 51,       // 1 query for the page + 1 per order for its lines
  bigCustomer: 180000,  // orders held by the largest customer
  ordinary: 48,         // orders held by an ordinary customer (id 4242 in the demo)
};

// What the demo database should show. These are estimates until the kit has
// been run once; the slides that quote them say so on screen.
export const DEMO = {
  rows: 5000000,
  scanReads: 90000,     // logical reads to find one customer's orders with no index
  seekReads: 150,       // the same after CREATE INDEX on CustomerId
};
export const ESTIMATE = 'Expected figures. Measured ones from the demo database replace them after rehearsal.';

export const fmt = (n) => n.toLocaleString('en-US');

// ---------- Pictures ----------
/** A boxes-and-arrows picture for one section. `label` describes it in one sentence for screen readers. */
export const diagram = (label) => (el, slides) => createDiagramScene(el, slides, {
  label, pad: { x: 46, top: 96, bottom: 44 }, maxZoom: 2.2,
});
