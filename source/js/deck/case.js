// Shared by every chapter: the session's chapters, the suspects of the case
// file, the numbers the slides quote, and the sample rows the pictures show.

// ---------- The session ----------
// `rows` is the size of the Orders table at that point of the story.
// `ends` is the planned clock offset at which the chapter should be finished.
// `question` is what the chapter checks. It is shown twice, in the same words:
// as "Next we check" on the slide that closes the chapter before, and above
// the title of the chapter's own first slide.
export const CHAPTERS = [
  { n: 0, act: 1, short: 'Case file', title: 'Where we are, and the case file', rows: '', ends: '0:05' },
  { n: 1, act: 1, short: 'Basics', title: 'Relational basics', rows: '1K', ends: '0:18', question: 'What is in the database, and how do we ask it?' },
  { n: 2, act: 1, short: 'Design', title: 'Designing tables', rows: '10K', ends: '0:36', question: 'Were the tables designed well?' },
  { n: 3, act: 1, short: 'Transactions', title: 'Transactions and concurrency', rows: '100K', ends: '0:57', question: 'What happens when two people change the same row at once?' },
  { n: 4, act: 1, short: 'Indexes', title: 'Indexes, plans and debugging', rows: '10M', ends: '1:20', question: 'Why does one query read the whole table?' },
  { n: 5, act: 2, short: 'EF Core', title: 'From code to database: EF Core', rows: '10M', ends: '1:52', question: 'How does the fix reach production, and how is it undone?' },
  { n: 6, act: 2, short: 'Scale', title: 'When data outgrows one server', rows: '1B', ends: '2:02', question: 'What happens when one server is not enough?' },
  { n: 7, act: 2, short: 'Stores', title: 'Search, and choosing a database', rows: '1B', ends: '2:20', question: 'When does a system need a second kind of database?' },
  { n: 8, act: 2, short: 'Your job', title: 'How this shows up in your job', rows: '1B', ends: '2:30', question: 'What does this change in your job?' },
];

// ---------- The case file ----------
// Cards are turned in this order: `board: { turned: n }` shows the first n face up.
export const SUSPECTS = [
  { name: 'The table design', verdict: 'Partner in crime', why: 'Tags squeezed into one text column, searched with <code>LIKE \'%sale%\'</code>' },
  { name: 'A long transaction', verdict: 'Partner in crime', why: 'A bulk archive job blocks every reader: the 30-second timeouts' },
  { name: 'A missing index', verdict: 'Guilty', why: 'No index on <code>CustomerId</code>: the whole table is read, and the table grows' },
  { name: 'N+1 queries', verdict: 'Partner in crime', why: '51 statements per page multiply every other delay' },
  { name: 'OFFSET paging', verdict: 'Partner in crime', why: 'Deep pages read thousands of rows and throw them away' },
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

// What the demo database shows. Measured on 21 December 2026 by running every
// demo script against the kit (SQL Server 2022, 5,000,000 orders). The seed data
// is the same on every run, so scans repeat exactly. Seeks that go back to the
// table (seekReads, bigPageReads) are the in-memory figures: the first run after
// an index is built can read a few dozen pages more.
export const DEMO = {
  rows: 5000000,
  scanReads: 93363,       // L3: customer 4242's 48 orders with no index (whole table read)
  seekReads: 159,         // L3: the same after CREATE INDEX on CustomerId
  pkReads: 3,             // L3: one order by its primary key
  indexSeconds: 4,        // L3: time to build the index on CustomerId
  bigForcedReads: 551712, // X2: customer 7 forced through the CustomerId index
  bigPageReads: 166,      // X2: customer 7, newest 50, index on customer and date
  bigCoveringReads: 3,    // X2: the same with the displayed columns in the index
  offsetReads: 1103,      // X3: OFFSET 150,000, 50 rows returned
  keysetReads: 4,         // X3: the same 50 rows by keyset
};
export const MEASURED = 'Measured on the demo database: 5 million orders, SQL Server 2022.';

export const fmt = (n) => n.toLocaleString('en-US');

// ---------- Sample rows ----------
// Wherever a slide shows data, it shows these rows. Six orders stand for the
// whole table: customer 7 holds three of them, as the large customer of the
// case file holds the most. Act 2 uses orders 1001 and 1002 with the same values.
export const CUSTOMERS = [['7', 'Kazi Traders'], ['15', 'Imran Hossain'], ['42', 'Nadia Rahman']];
export const ORDERS_HEAD = ['OrderId', 'CustomerId', 'OrderDate', 'TotalAmount'];
export const ORDERS = [
  ['1001', '42', '2026-12-01', '1,250.00'],
  ['1002', '42', '2026-12-09', '480.00'],
  ['1003', '7', '2026-12-09', '33.50'],     // a lamp and a notebook
  ['1004', '15', '2026-12-12', '58.00'],    // two lamps
  ['1005', '7', '2026-12-12', '9.00'],      // two notebooks
  ['1006', '7', '2026-12-15', '29.00'],     // a lamp
];
export const PRODUCTS = [['501', 'Desk Lamp', '29.00'], ['502', 'Notebook', '4.50']];
export const LINES = [['1003', '501', '1', '29.00'], ['1003', '502', '1', '4.50'], ['1004', '501', '2', '29.00'], ['1005', '502', '2', '4.50']];

// Small helpers for the pictures.
export const code = (text) => `<code>${text}</code>`;
export const seg = (from, to, text, tone) => ({ from, to, text, tone });
/** The rows of a grid with one tone on the rows (or cells) that `pick(row, i, j)` accepts, and `rest` on the others. */
export const lit = (rows, pick, tone = 'hit', rest = '') => rows.map((r, i) => r.map((t, j) => {
  const on = pick(r, i, j);
  return on || rest ? { t, tone: on ? tone : rest } : t;
}));
