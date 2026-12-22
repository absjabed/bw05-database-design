// Chapter 4. Indexes, execution plans and debugging (23 minutes, 10M rows).
//
// Pictures: sixteen orders read with and without an index, a walk down an
// index tree, measured page reads as bars, an execution plan written as a
// table, the order of index entries, round trips on a timeline, pages of a
// long list, and the debugging routine as seven steps.

import { CASE, DEMO, MEASURED, fmt, code, seg } from './case.js';

const cell = (t, tone, sub) => ({ t, tone, sub });

// ---------- Sixteen orders, with and without an index ----------
// The number on a cell is the order's CustomerId. Sixteen stand for ten million.
const ARRIVAL = [17, 42, 8, 42, 23, 5, 42, 61, 12, 70, 42, 3, 88, 29, 55, 9];
const WANTED = 42;
const SORTED = ARRIVAL.map((customer, i) => ({ customer, row: i + 1 })).sort((a, b) => a.customer - b.customer || a.row - b.row);
const twoRows = (cellsOf) => [cellsOf.slice(0, 8), cellsOf.slice(8)];
const shelf = (toneOf) => ({
  name: 'Orders', sub: 'in the order they arrived. The number is the CustomerId.',
  rows: twoRows(ARRIVAL.map((customer, i) => cell(String(customer), toneOf(customer), `row ${i + 1}`))),
});
const index = (toneOf) => ({
  name: 'Index on CustomerId', sub: 'the same numbers, sorted, each entry pointing at its row',
  rows: twoRows(SORTED.map(({ customer, row }) => cell(String(customer), toneOf(customer), `→ row ${row}`))),
});
const hits = ARRIVAL.filter((customer) => customer === WANTED).length;
const scanAndSeek = (at) => ({
  kind: 'tables', at, grid: 'minmax(0, 1fr)',
  label: 'Sixteen orders in arrival order. Without an index all sixteen are read to find the four of customer 42. With an index, which is a sorted copy of the customer numbers, only four entries and four rows are read.',
  views: [
    { label: '1. Find 42', tables: [shelf(() => '')], say: `We want customer ${WANTED}’s orders. Nothing says where they are.` },
    {
      label: '2. Scan', tables: [shelf((customer) => (customer === WANTED ? 'hit' : 'soft'))],
      say: `${ARRIVAL.length} rows read to keep ${hits}. With ten million rows, ten million are read.`,
    },
    { label: '3. An index', tables: [shelf(() => ''), index(() => '')], say: 'An index is a second structure: one column, sorted, each entry pointing at its row.' },
    {
      label: '4. Seek', tables: [{ ...shelf((customer) => (customer === WANTED ? 'hit' : 'out')), order: 1 }, index((customer) => (customer === WANTED ? 'hit' : 'out'))],
      say: `${hits} entries read, ${hits} rows fetched. The other ${ARRIVAL.length - hits} are never touched.`,
    },
  ],
});

// ---------- A walk down the index tree ----------
const level = (...texts) => texts.map((t) => (t.startsWith('*') ? cell(t.slice(1), 'hit') : cell(t, 'out')));
const tree = (at) => ({
  kind: 'cells', at,
  label: 'An index as a tree of pages. Each page lists where ranges of keys begin. Finding one order among ten million takes three page reads; among a billion it takes four.',
  note: 'Four entries are drawn on each page. A real page holds dozens to hundreds.',
  views: [
    {
      label: '10 million rows', title: 'Find order 6,204,117',
      side: ['Read 1<small>root page</small>', 'Read 2<small>branch page</small>', 'Read 3<small>leaf page</small>'],
      rows: [
        level('from 1', 'from 6,150,000', '*from 6,180,000', 'from 6,210,000'),
        level('from 6,204,000', 'from 6,204,050', '*from 6,204,100', 'from 6,204,150'),
        level('6,204,116', '*6,204,117', '6,204,118', '6,204,119'),
      ],
      say: 'Each page narrows the search. Three page reads find one order among ten million.',
    },
    {
      label: '1 billion rows', title: 'Find order 620,411,700',
      side: ['Read 1<small>root page</small>', 'Read 2<small>branch page</small>', 'Read 3<small>branch page</small>', 'Read 4<small>leaf page</small>'],
      rows: [
        level('from 1', 'from 610,000,000', '*from 620,000,000', 'from 630,000,000'),
        level('from 620,350,000', '*from 620,400,000', 'from 620,450,000', 'from 620,500,000'),
        level('from 620,411,600', 'from 620,411,650', '*from 620,411,700', 'from 620,411,750'),
        level('*620,411,700', '620,411,701', '620,411,702', '620,411,703'),
      ],
      say: 'A hundred times more rows adds one level: four page reads.',
    },
  ],
});

// ---------- Page reads, measured ----------
const READS = {
  kind: 'bars', title: `Pages read to find one customer’s ${CASE.ordinary} orders`,
  label: `Without an index the query reads ${fmt(DEMO.scanReads)} pages. With an index on CustomerId it reads about ${DEMO.seekReads}. One order by its primary key takes ${DEMO.pkReads}.`,
  rows: [
    { label: 'No index', sub: 'scan: the whole table', value: DEMO.scanReads },
    { label: 'Index on CustomerId', sub: `seek, then ${CASE.ordinary} lookups`, value: DEMO.seekReads, tone: 'accent' },
    { label: 'One order by its key', sub: 'the primary key is an index', value: DEMO.pkReads },
  ],
  say: `The same ${CASE.ordinary} rows, for nearly 600 times less work.`,
  note: 'The scan grows with the table. The seek grows with the answer.',
};

// ---------- An execution plan, written as a table ----------
const PLAN_HEAD = ['Step', 'Estimated rows', 'Actual rows', 'Cost', 'Warning'];
const PLAN_ROWS = [
  ['SELECT', '50', '50', '0%', 'type conversion'],
  ['Sort: newest 50', '48', '180,000', '18%', ''],
  ['Scan: Orders, whole table', '48', '180,000', '82%', ''],
];
const mark = (...at) => PLAN_ROWS.map((r, i) => r.map((t, j) => (at.some(([x, y]) => x === i && y === j) ? cell(t, 'hit') : t)));
const PLAN = {
  kind: 'cells', text: true, head: PLAN_HEAD,
  title: 'A plan, written as a table. SSMS draws the same steps as boxes, read from right to left.',
  label: 'An execution plan as three steps with estimated rows, actual rows, cost and warnings. Five things to look for are lit one at a time: a scan, many rows between steps, an estimate far from the actual count, a warning, and the most expensive step.',
  note: 'An example made to show all five at once. The green “missing index” hint is a suggestion to weigh.',
  views: [
    { label: '1. A scan', rows: mark([2, 0]), say: 'A scan on a large table, where a seek was expected.' },
    { label: '2. Thick arrows', rows: mark([1, 2], [2, 2]), say: '180,000 rows flow between steps when the screen shows 50. SSMS draws that as a thick arrow.' },
    { label: '3. A wrong guess', rows: mark([2, 1], [2, 2]), say: 'The database expected 48 rows and got 180,000. It chose the route for a different trip.' },
    { label: '4. A warning', rows: mark([0, 4]), say: 'A yellow triangle: a type conversion, or a sort that ran out of memory.' },
    { label: '5. The cost', rows: mark([2, 3]), say: 'Fix the most expensive step first.' },
  ],
};

// ---------- The large customer ----------
const BIG = {
  kind: 'bars', title: 'Pages read to fetch all of customer 7’s orders',
  label: `For the large customer, a scan of the table reads ${fmt(DEMO.scanReads)} pages. Forcing the index on CustomerId reads ${fmt(DEMO.bigForcedReads)}.`,
  rows: [
    { label: 'Scan the whole table', value: DEMO.scanReads },
    { label: 'Forced through the index', sub: `${fmt(CASE.bigCustomer)} trips back to the table`, value: DEMO.bigForcedReads, tone: 'accent' },
  ],
  say: 'With this many matches the index costs about six times more than a scan, so the database scans.',
  note: MEASURED,
};

// ---------- The order of index entries ----------
const entries = (list) => [list.map(([customer, date, tone]) => cell(customer, tone, date))];
const ORDER_OF_ENTRIES = {
  title: 'Index entries, in the order they are stored',
  label: 'Entries of two indexes. Sorted by customer only, the dates are not in the index and every entry needs a trip to the table. Sorted by customer and then date, the newest orders of a customer are the first entries.',
  views: [
    {
      label: 'By customer', kind: 'cells',
      rows: entries([['5', 'date: in the table', 'out'], ['7', 'date: in the table', 'soft'], ['7', 'date: in the table', 'soft'], ['7', 'date: in the table', 'soft'], ['7', 'date: in the table', 'soft'], ['8', 'date: in the table', 'out']]),
      say: `The index knows the customer and nothing else. To find the newest ${CASE.page}, all ${fmt(CASE.bigCustomer)} rows are fetched and sorted.`,
    },
    {
      label: 'By customer, then date', kind: 'cells',
      rows: entries([['5', '2026-11-30', 'out'], ['7', '2026-12-15', 'hit'], ['7', '2026-12-12', 'hit'], ['7', '2026-12-09', 'out'], ['7', '2026-12-08', 'out'], ['8', '2026-12-14', 'out']]),
      say: `Customer first, then date, newest first. The page is the first ${CASE.page} entries: read them and stop.`,
    },
    {
      label: 'Measured', kind: 'bars', title: `Pages read for the newest ${CASE.page} orders of customer 7`,
      rows: [
        { label: 'Index on CustomerId', sub: 'the database scans the table', value: DEMO.scanReads },
        { label: 'Customer, then date', value: DEMO.bigPageReads, tone: 'accent' },
        { label: 'The same, covering', sub: 'the shown columns are in the index', value: DEMO.bigCoveringReads, tone: 'accent' },
      ],
      say: `From ${fmt(DEMO.scanReads)} page reads to ${DEMO.bigPageReads}, and to ${DEMO.bigCoveringReads} when the index also holds the displayed columns.`,
      note: MEASURED,
    },
  ],
};

// ---------- What one INSERT has to write ----------
const structures = (n) => [[cell('Orders', 'hit', 'the table'), ...Array.from({ length: 10 }, (_, i) => cell(`IX ${i + 1}`, i < n ? 'soft' : 'empty'))]];
const UPKEEP = {
  kind: 'cells', title: 'What one new order has to write',
  label: 'One INSERT writes the table and every index on it. With ten indexes that is eleven structures.',
  views: [
    { label: 'No extra index', rows: structures(0), say: 'One new order, one structure to write.' },
    { label: '3 indexes', rows: structures(3), say: 'One new order, four structures to write.' },
    { label: '10 indexes', rows: structures(10), say: 'One new order, eleven structures to write. Every insert, update and delete pays this.' },
  ],
};

// ---------- A or B: measured ----------
const versus = (a, b, winner, say) => ({
  kind: 'bars', title: 'Pages read',
  label: `Query A reads ${fmt(a.value)} pages and query B reads ${fmt(b.value)}.`,
  rows: [{ label: 'A', ...a, tone: winner === 'A' ? 'accent' : '' }, { label: 'B', ...b, tone: winner === 'B' ? 'accent' : '' }],
  say, note: MEASURED,
});

// ---------- Round trips ----------
const trips = (at) => ({
  kind: 'lanes', at, title: 'Trips to the database for one page',
  label: `Loading one page with one query for the orders and one more per order takes ${CASE.statements} trips to the database. Asking for the line counts in the same query takes one.`,
  views: [
    {
      label: 'One per order',
      lanes: [
        { label: 'The page', sub: '1 statement', segs: [seg(0, 2.5, '')] },
        { label: 'Line counts', sub: '1 per order', segs: Array.from({ length: CASE.page }, (_, i) => seg(3 + i * 1.94, 3 + i * 1.94 + 1.3, '')) },
      ],
      say: `${CASE.statements} statements, one after another. Anything that slows one of them now costs ${CASE.statements} times as much.`,
    },
    {
      label: 'Ask once',
      lanes: [
        { label: 'The page', sub: 'with its line counts', segs: [seg(0, 3.5, '', 'accent')] },
        { label: 'Line counts', sub: 'no longer needed' },
      ],
      say: 'One statement brings the page and its line counts.',
    },
  ],
});

// ---------- Pages of a long list ----------
const DEEP = 150000;   // rows skipped to reach a deep page of the large customer
const PAGES = ['1', '2', '3', '…', '2,999', '3,000', '3,001', '3,002', '…', '3,600'];
const TARGET = 6;
const strip = (toneOf) => [PAGES.map((t, i) => cell(t, toneOf(i)))];
const paging = (at) => ({
  at, title: `Customer 7: ${fmt(CASE.bigCustomer)} orders, newest first, ${CASE.page} to a page`,
  label: 'The pages of a long sorted list. OFFSET reads every page before the one it wants and throws those rows away. Keyset paging seeks straight to the page.',
  views: [
    { label: 'Page 1', kind: 'cells', side: ['Page'], rows: strip((i) => (i === 0 ? 'hit' : '')), say: `The first page is the first ${CASE.page} entries of the sorted list.` },
    {
      label: 'OFFSET', kind: 'cells', side: ['Page'], rows: strip((i) => (i === TARGET ? 'hit' : i < TARGET ? 'soft' : 'out')),
      say: `To show page 3,001 the database reads ${fmt(DEEP + CASE.page)} rows and returns ${CASE.page}. It has to count its way there.`,
    },
    {
      label: 'Keyset', kind: 'cells', side: ['Page'], rows: strip((i) => (i === TARGET ? 'hit' : 'out')),
      say: `The client says where it stopped. The index seeks there and reads ${CASE.page} rows.`,
    },
    {
      label: 'Measured', kind: 'bars', title: `Pages read to return the same ${CASE.page} rows`,
      rows: [{ label: `OFFSET ${fmt(DEEP)}`, value: DEMO.offsetReads }, { label: 'Keyset', value: DEMO.keysetReads, tone: 'accent' }],
      say: 'Every keyset page costs the same, however deep it is.',
      note: `${MEASURED} Both use the index on customer and date.`,
    },
  ],
});

// ---------- The debugging routine ----------
const step = (label, head, look, found) => ({ label, head, rows: [['Look at', look], ['In the case file', found]] });
const ROUTINE = {
  kind: 'card', list: true,
  label: 'Seven steps for a database that is slow, each with where to look and what it showed in the case file.',
  views: [
    step('1. Is it the database?', 'Compare two times', 'Time spent in the database against the whole request, from logs or traces.', `Almost all of the ${CASE.decS} seconds is spent waiting for the query.`),
    step('2. Every time, or in bursts?', 'Read the pattern', 'Every time: a query or its plan. Bursts with timeouts: blocking.', `Both: ${CASE.decS} seconds every time, and ${CASE.timeoutS} seconds in bursts.`),
    step('3. Find the query', 'Ask for the most expensive', 'Query Store keeps the history: the top queries by duration and by page reads.', `The history query, and the same small SELECT repeated ${CASE.page} times.`),
    step('4. Read its plan', 'With real values', 'The actual plan, and the five things.', 'A scan of the whole Orders table.'),
    step('5. Who waits on whom?', 'Find the head blocker', 'The list of running requests shows who each one is waiting for.', 'Readers queue behind the archive job.'),
    step('6. What changed?', 'Data, code or indexes', 'Table sizes, deployments, a dropped index.', 'No deployment. The table grew.'),
    step('7. Fix the smallest thing', 'Then measure again', 'Page reads and duration, before and after. Bigger hardware comes last.', `One index: ${fmt(DEMO.scanReads)} page reads become ${DEMO.seekReads}.`),
  ],
};

export const ch4 = [
  {
    chapter: 4, title: 'Scan and seek',
    slides: [
      {
        title: 'Ten million orders, in the order they arrived',
        text: 'We want customer 42’s orders. Nothing says where they are.',
        viz: scanAndSeek(0),
        notes: 'Sixteen cells stand for ten million rows. The number in each cell is the CustomerId. Ask people to spot the 42s: easy with sixteen, not with ten million.',
      },
      {
        title: 'No index: read every row',
        term: 'Table scan',
        define: 'Reading every row of a table to find the ones that match. The cost grows with the size of the table.',
        text: 'To be sure it has them all, the database reads the whole table. This is a scan.',
        viz: scanAndSeek(1),
        notes: 'Like finding every mention of "Kestrel" in a book by reading every page. And the cost grows with the table, not with the answer: this is the case file. 40 ms in January, 9 seconds in December, same query.',
      },
      {
        title: 'An index is a sorted copy',
        term: 'Index',
        define: 'A separate, sorted structure on one or more columns, where each entry points at its row. In SQL Server the table itself is normally stored in primary key order: that is the clustered index. Every other index is nonclustered.',
        text: 'One column, sorted, each entry pointing at its row. The list at the back of the book.',
        viz: scanAndSeek(2),
        notes: 'It is a second structure the database keeps beside the table. Sorted means the four 42s sit next to each other, at the start of the second row, and each entry says which row it came from.',
      },
      {
        title: 'Seek: go straight to 42',
        term: 'Index seek',
        define: 'Using the sort order of an index to jump straight to the matching entries. The cost grows with the size of the answer.',
        text: 'Jump to the first 42, read the four entries, fetch four rows. Nothing else is touched.',
        viz: scanAndSeek(3),
        notes: 'This is a seek. Its cost grows with the size of the answer, not the size of the table. Switch between buttons 2 and 4 to compare. Next: how the database jumps to "the first 42" without reading the index from the start.',
      },
    ],
  },
  {
    chapter: 4, title: 'B-tree index',
    slides: [
      {
        title: 'An index is a tree',
        term: 'B-tree',
        define: 'The structure of an index: a balanced tree of pages. The top page points at pages below it, down to the leaf pages that hold the entries. Every lookup walks the same small number of levels.',
        text: 'Each level narrows the search. Three page reads find one order among ten million.',
        figure: { value: 3, label: 'page reads to find one order' },
        viz: tree(0),
        notes: `Picture level only: no page internals. Read it top to bottom: the root page says which branch page covers the key, the branch page says which leaf page, and the leaf page holds the order. Each page holds a few hundred keys, so each level multiplies the reach by a few hundred. Measured: the demo database’s ${fmt(DEMO.rows)} orders sit in a three-level tree, and the last block of L3 reads one order in ${DEMO.pkReads} page reads.`,
        caveat: 'Round numbers. Real trees are three to four levels at this size.',
      },
      {
        title: 'A billion rows adds one level',
        text: `This is why ${code('GET /orders/{id}')} still takes 2 ms. The primary key is an index. Half the case file is answered.`,
        figure: { value: 4, label: 'page reads at a billion rows' },
        viz: tree(1),
        notes: `One endpoint walks a tree: ${CASE.fastMs} ms in January, ${CASE.fastMs} ms in December. The other reads the whole table, and the table grew. Now prove it live.`,
        caveat: 'Round numbers. Real trees are three to four levels at this size.',
      },
    ],
  },
  {
    chapter: 4, title: 'Scan versus seek',
    slides: [
      {
        title: 'The same query, before and after',
        term: 'Logical reads',
        define: 'One logical read is one 8 KB page read by the query. SET STATISTICS IO ON prints the count. It measures work done and does not change with server load.',
        live: 'L3-scan-vs-seek.sql', steps: 'steps 1 to 5',
        vote: `How many pages will it read to find ${CASE.ordinary} orders?`,
        code: [
          { title: 'An ordinary customer', hl: [4], text: `
SET STATISTICS IO ON;
SELECT OrderId, OrderDate, TotalAmount
FROM dbo.Orders
WHERE CustomerId = 4242;` },
          { title: 'Then the fix', text: `
CREATE INDEX IX_Orders_CustomerId
ON dbo.Orders (CustomerId);` },
        ],
        notes: `LIVE L3. Switch to SSMS. Turn on Include Actual Execution Plan (Ctrl+M). Ask for the chat vote first. Run the query: read out the logical reads from the Messages tab and show the scan in the plan. Create the index, run again: a seek, a handful of reads. Leave the plan on screen: the next slides read it. The demo table holds ${fmt(DEMO.rows)} orders; the story says ten million. Numbers to expect, measured in rehearsal: ${fmt(DEMO.scanReads)} logical reads before the index, between ${DEMO.seekReads} and about 210 after (run it twice: the second run settles at ${DEMO.seekReads}), and about ${DEMO.indexSeconds} seconds to build the index. On a warm laptop the scan still returns in a fraction of a second, so read out the page reads. If it does not work within 30 seconds, use the next slide.`,
      },
      {
        title: 'Same answer, a fraction of the work',
        text: 'Compare page reads. Seconds change with whatever else the server is doing.',
        viz: READS,
        aside: 'Before the index: “It works on my 10 rows.”',
        caveat: MEASURED,
        notes: `Fallback for L3, and the numbers to remember. All three figures were measured on the demo database. ${fmt(DEMO.scanReads)} pages is the whole table, read to find ${CASE.ordinary} rows: that number is the same on every run. With the index it is ${DEMO.seekReads} once the pages are in memory: a walk down the index plus ${CASE.ordinary} trips back to the table. The very first run after creating the index can show up to about 210, because some pages come from disk. Either way, nearly 600 times less work. The third bar is the walk down the tree from two slides ago.`,
      },
      {
        title: 'Third suspect: guilty',
        text: 'The database indexes the primary key by itself. Every other index exists because someone asked for it.',
        board: { turned: 3, fresh: 1 },
        notes: 'Nobody asked. The schema was written by hand years ago and has no owner; chapter 5 comes back to that. This is the culprit: it is the only suspect whose cost grows with the table.',
      },
    ],
  },
  {
    chapter: 4, title: 'Execution plans',
    slides: [
      {
        kind: 'statement', title: 'An execution plan is a route',
        term: 'Execution plan',
        define: 'The steps the database chose for a query: which indexes, in what order, joined how. The query optimizer picks them using statistics, its estimates of how the data is distributed.',
        text: 'The database chooses how to answer a query the way a maps app chooses a road: from statistics about the data. A wrong estimate gives a bad route.',
        notes: 'Statistics are its traffic data: how many rows it expects at each step. Stale or missing statistics are the usual reason for a bad plan.',
      },
      {
        title: 'Two plans: before and after driving',
        term: 'Estimated and actual plan',
        define: 'The estimated plan is the choice made before running. The actual plan adds what really happened, with true row counts. A large gap between estimated and actual rows means the optimizer guessed wrongly.',
        text: 'Every database has this under another name.',
        table: {
          head: ['Plan', 'What it shows', 'How to get it'],
          rows: [
            ['Estimated', 'The route it would take, with guessed row counts', `SSMS: ${code('Ctrl+L')}. Runs nothing.`],
            ['Actual', 'The route it took, with real row counts', `SSMS: ${code('Ctrl+M')}, then run`],
            ['PostgreSQL', 'The same idea', code('EXPLAIN (ANALYZE)')],
            ['MongoDB', 'The same idea', code('.explain()')],
          ],
          hl: 1,
        },
        notes: 'Use the actual plan when it is safe to run the query, because the gap between guessed and real row counts is the most useful thing on it.',
      },
      {
        title: 'Five things to look for',
        text: 'In SSMS, read the plan from right to left. In this table that is bottom to top.',
        viz: PLAN,
        notes: 'Keys 1 to 5 light the five things, one at a time. Then point at the same five on the plan still open in SSMS from L3. The table is an example built to show all five at once: the page query for the large customer, with a plan made for an ordinary one. The missing-index hint knows about one query only; it does not know what the extra index costs every write.',
      },
    ],
  },
  {
    chapter: 4, title: 'Index design',
    slides: [
      {
        title: 'The big customer breaks the fix',
        script: 'X2-large-customer.sql', steps: 'steps 1 to 4', expect: '93,363 page reads, 551,712 when the index is forced, then 166, then 3. The two indexes take about 7 and 12 seconds to build.',
        term: 'Selectivity and key lookups',
        define: 'Selectivity is the share of rows a filter keeps: the smaller, the more an index helps. Each index entry needs a key lookup, a trip back to the table for the other columns. With very many matches a scan is cheaper, and the optimizer chooses it.',
        text: 'Every index hit is a trip back to the table. With this many trips the database decides a scan is cheaper.',
        figure: { value: CASE.bigCustomer, label: 'orders for one customer' },
        viz: BIG,
        notes: `This is the customer the SQL tour found in chapter 1. An index on CustomerId alone is not enough for them. Demo script X2 shows it. Measured: with that index in place SQL Server still scans the table (${fmt(DEMO.scanReads)} page reads). Forced to use the index it reads ${fmt(DEMO.bigForcedReads)} pages, about six times worse than the scan.`,
      },
      {
        title: 'Sort the index the way the page reads',
        term: 'Composite and covering index',
        define: 'A composite index has several columns: sorted by the first, then by the next, so column order matters. A covering index also contains every column the query returns, so no trip back to the table is needed.',
        text: 'Customer, then date: the newest orders sit next to each other. The query asks for one page of 50.',
        viz: ORDER_OF_ENTRIES,
        code: { title: 'T-SQL', hl: [2, 4], text: `
CREATE INDEX IX_Orders_Customer_Date
ON dbo.Orders (CustomerId, OrderDate DESC);

SELECT TOP (50) OrderId, OrderDate, TotalAmount
FROM dbo.Orders
WHERE CustomerId = 7
ORDER BY OrderDate DESC;` },
        notes: `Three buttons. First: an index on the customer alone knows nothing about dates. Second: with the date as the second column, the index answers the filter and the sort together, so the database reads 50 entries and stops. Third, measured in X2: ${DEMO.bigPageReads} page reads for the newest 50 orders of the large customer, down from ${fmt(DEMO.scanReads)}. A covering index, which also holds the displayed columns, brings it to ${DEMO.bigCoveringReads}. Covering indexes are in the handout.`,
      },
      {
        title: 'Indexes are not free',
        term: 'Index maintenance cost',
        define: 'Every insert, update and delete must also update each index, and each index takes space. Indexes make reads faster and writes slower.',
        text: 'Index the columns you filter, join and sort by, and stop there.',
        points: [
          'Each index is one more sorted copy to keep up to date.',
          'An index nobody reads costs as much as one in use.',
        ],
        viz: UPKEEP,
        notes: 'Three buttons: no extra index, three, ten. Ten indexes on Orders means slow writes on sale day. Unused indexes are a real cost. SQL Server keeps usage counts per index; DevOps can ask for the ones nobody reads.',
      },
    ],
  },
  {
    chapter: 4, title: 'Sargable queries',
    slides: [
      {
        title: 'A or B: orders from 2026',
        script: 'X1-defeat-an-index.sql', steps: 'steps 1A, 1B', expect: 'Run step 0 once. 12,563 against 2,397 page reads.',
        text: 'OrderDate has an index. Which query can use it?',
        vote: 'A or B?',
        code: [
          { title: 'A', text: `SELECT COUNT(*) FROM dbo.Orders\nWHERE YEAR(OrderDate) = 2026;` },
          { title: 'B', text: `SELECT COUNT(*) FROM dbo.Orders\nWHERE OrderDate >= '2026-01-01'\n  AND OrderDate <  '2027-01-01';` },
        ],
        notes: 'Chat vote, then next slide. Keep these three pairs brisk: about 30 seconds each.',
      },
      {
        title: 'B: a function hides the column',
        term: 'Sargable predicate',
        define: 'Sargable (from search argument) means a filter can be answered with an index seek. Wrapping the indexed column in a function or a calculation makes it non-sargable: the value must be computed for every row.',
        text: 'A must compute YEAR() for every row before it can compare. B names a range, and a sorted index is built for ranges.',
        codeFirst: true,
        code: [
          { title: 'A · scan', text: `SELECT COUNT(*) FROM dbo.Orders\nWHERE YEAR(OrderDate) = 2026;` },
          { title: 'B · seek', hl: [2, 3], text: `SELECT COUNT(*) FROM dbo.Orders\nWHERE OrderDate >= '2026-01-01'\n  AND OrderDate <  '2027-01-01';` },
        ],
        viz: versus({ sub: 'the whole index', value: 12563 }, { sub: 'only the 2026 part', value: 2397 }, 'B', 'Same answer from both: 964,088 orders.'),
        notes: 'Rule: leave the indexed column bare on one side of the comparison. Demo script X1 has all three pairs with page reads. Measured: A reads 12,563 pages, the whole index. B reads 2,397, only the 2026 part. Same answer: 964,088 orders.',
      },
      {
        title: 'A or B: find an email',
        script: 'X1-defeat-an-index.sql', steps: 'steps 2A, 2B', expect: '41 against 892 page reads.',
        text: 'Email has an index.',
        vote: 'A or B?',
        code: [
          { title: 'A', text: `SELECT * FROM dbo.Customers\nWHERE Email LIKE 'jab%';` },
          { title: 'B', text: `SELECT * FROM dbo.Customers\nWHERE Email LIKE '%jab%';` },
        ],
        notes: 'Chat vote, then next slide.',
      },
      {
        title: 'A: sorted lists help with beginnings',
        term: 'Leading wildcard',
        define: 'LIKE with the wildcard at the end is a range and can seek. A wildcard at the start cannot, because the index is sorted by the beginning of the value.',
        text: 'A phone book finds everyone whose name starts with “Jab”. It cannot find everyone whose name contains it.',
        codeFirst: true,
        code: [
          { title: 'A · seek', hl: [2], text: `SELECT * FROM dbo.Customers\nWHERE Email LIKE 'jab%';` },
          { title: 'B · scan', text: `SELECT * FROM dbo.Customers\nWHERE Email LIKE '%jab%';` },
        ],
        viz: versus({ sub: 'starts with', value: 41 }, { sub: 'contains: the whole index', value: 892 }, 'A', 'B has to look at every entry.'),
        notes: 'This is the first suspect again: the tag filter runs LIKE \'%sale%\'. Chapter 7 shows what "contains" needs instead. Measured in X1: A reads 41 pages, B reads 892, the whole index. The tag filter in the same script also matches "wholesale": slow and wrong.',
      },
      {
        title: 'A or B: a reference number',
        script: 'X1-defeat-an-index.sql', steps: 'steps 3A, 3B', expect: '15,756 against 3 page reads.',
        skip: true,
        text: 'LegacyRef is a text column with an index.',
        vote: 'A or B?',
        code: [
          { title: 'A', text: `SELECT * FROM dbo.Orders\nWHERE LegacyRef = 1234567;` },
          { title: 'B', text: `SELECT * FROM dbo.Orders\nWHERE LegacyRef = '1234567';` },
        ],
        notes: 'Chat vote, then next slide. The only difference is the quotes.',
      },
      {
        title: 'B: compare like with like',
        term: 'Implicit conversion',
        define: 'Comparing a column with a value of a different type makes the database convert the column in every row first, so the index cannot be used for a seek.',
        skip: true,
        text: 'A compares text with a number, so every row is converted first. The plan shows it as a yellow warning.',
        codeFirst: true,
        code: [
          { title: 'A · scan, with a warning', text: `SELECT * FROM dbo.Orders\nWHERE LegacyRef = 1234567;` },
          { title: 'B · seek', hl: [2], text: `SELECT * FROM dbo.Orders\nWHERE LegacyRef = '1234567';` },
        ],
        viz: versus({ sub: 'text compared with a number', value: 15756 }, { sub: 'text compared with text', value: 3 }, 'B', 'Two quote marks are the whole difference.'),
        notes: 'In application code this happens when a parameter is sent with the wrong type. It is number four on the five-things list. Measured in X1: A reads 15,756 pages, B reads 3.',
      },
    ],
  },
  {
    chapter: 4, title: 'N+1 queries',
    slides: [
      {
        title: 'One page, 51 statements',
        script: 'X4-n-plus-one.sql', steps: 'steps 1, 2', expect: 'Switch the execution plan off first (Ctrl+M). 51 statements, then 1, with the same 50 rows.',
        term: 'N+1 query problem',
        define: 'One query fetches a list of N rows, then one more query runs for each row. The fix is to fetch the related data in the same query.',
        text: 'One query for the page, then one more per order for its lines. Each is a network round trip.',
        refs: ['BW-01'],
        figure: { value: CASE.statements, label: 'statements for one page' },
        viz: trips(0),
        code: { title: 'C# · EF Core', lang: 'cs', hl: [6, 7, 8], text: `
var orders = await db.Orders
    .Where(o => o.CustomerId == id)
    .OrderByDescending(o => o.OrderDate)
    .Take(50).ToListAsync();                   // 1 query

foreach (var o in orders)
    o.LineCount = await db.OrderLines
        .CountAsync(l => l.OrderId == o.OrderId);   // + 1 each` },
        notes: 'Each tick on the second lane is one trip to the database. Each statement is fast. Fifty-one of them are not, and anything that slows one statement now costs 51 times as much. The application log shows it as the same SELECT repeated with a different id. Demo script X4 shows 51 against 1.',
      },
      {
        title: 'Ask once',
        text: `One statement brings the page and its line counts. Frontend: calling ${code('/orders/{id}')} fifty times from the UI is the same mistake.`,
        viz: trips(1),
        code: { title: 'C# · EF Core', lang: 'cs', hl: [5, 6, 7], text: `
var page = await db.Orders
    .Where(o => o.CustomerId == id)
    .OrderByDescending(o => o.OrderDate)
    .Take(50)
    .Select(o => new {
        o.OrderId, o.OrderDate, o.TotalAmount,
        LineCount = o.Lines.Count() })
    .ToListAsync();                            // 1 statement` },
        notes: 'N+1 did not cause the growth: it was there in January too. It is a partner in crime because it multiplies every other delay.',
      },
    ],
  },
  {
    chapter: 4, title: 'Pagination',
    slides: [
      {
        title: 'A page is a slice of a sorted list',
        text: 'The history page shows 50 orders at a time, newest first.',
        refs: ['BW-03'],
        viz: paging(0),
        notes: 'BW-03 showed paging in the API. This is what it costs inside the database. Ten cells stand for the large customer\'s 3,600 pages.',
      },
      {
        title: 'OFFSET reads rows to throw them away',
        script: 'X3-paging.sql', steps: 'steps 1 to 3', expect: '3, then 1,103, then 4 page reads. Steps 2 and 3 return the same 50 rows.',
        term: 'Offset pagination',
        define: 'Skip N rows, return the next page. Simple, and it can jump to any page, but the database reads and discards every skipped row, so deep pages are slow.',
        text: `A deep page of the large customer: ${fmt(DEEP + CASE.page)} rows read, ${CASE.page} returned.`,
        viz: paging(1),
        code: { text: `
ORDER BY OrderDate DESC
OFFSET ${DEEP} ROWS
FETCH NEXT ${CASE.page} ROWS ONLY;` },
        notes: `The database cannot jump to row 150,000: it has to count its way there. Page 1 is fast, page 3,001 is slow, and search engines have the same problem. Measured in X3, with the best index in place: page 1 costs 3 page reads, this page ${fmt(DEMO.offsetReads)}.`,
      },
      {
        title: 'Keyset: start after the last one seen',
        term: 'Keyset pagination',
        define: 'Also called seek or cursor pagination. The client sends the last value it saw and the query continues after it with an index seek. Every page costs the same, but there is no jumping to page 37.',
        text: 'The client says where it stopped. The index seeks there. Every page costs the same.',
        viz: paging(2),
        code: { text: `
WHERE CustomerId = 7
  AND OrderDate < @lastSeenDate
ORDER BY OrderDate DESC   -- TOP (50)` },
        notes: `Needs the index on customer and date from a few slides ago. Fits infinite scroll and "load more"; it cannot jump to "page 37". Real code adds OrderId as a tie-breaker for equal dates: demo script X3. Press 4 for the measurement: the same 50 rows as the OFFSET query, in ${DEMO.keysetReads} page reads instead of ${fmt(DEMO.offsetReads)}.`,
      },
    ],
  },
  {
    chapter: 4, title: 'Suspect check',
    slides: [
      {
        title: 'Two more partners in crime',
        text: 'Neither grew the table. Both make every slow moment worse.',
        board: { turned: 5, fresh: 2 },
        notes: 'N+1 multiplies every delay by 51. OFFSET hurts on the large customer\'s deep pages. One suspect is left, and it is the reason any of this got worse over time.',
      },
    ],
  },
  {
    chapter: 4, title: 'The debugging routine',
    slides: [
      {
        title: 'A database is “slow”: seven steps',
        script: 'X8-query-store.sql', steps: 'steps 1 to 3', expect: 'Run it after the other scripts. The scans from L3, X1 and X2 are at the top of both lists.',
        text: 'Each step is a question the database can answer.',
        refs: ['BW-06'],
        viz: ROUTINE,
        notes: 'This one slide is the whole of Act 1 as a procedure. Click through the steps: each shows where to look and what it found in the case file. "Nothing was deployed" does not mean nothing changed: the data did. Query Store is on by default in Azure SQL and in SQL Server 2022 for new databases; demo script X8 reads it. In rehearsal it listed a blocked reader at 23 seconds with 3 page reads: long duration with few reads means waiting, not working. The same routine for PostgreSQL, MongoDB, Cassandra and Redis is in the handout.',
      },
      {
        kind: 'checkpoint', title: 'Act 1 is done: we know why it is slow',
        know: 'Why a query is slow, and how to prove it: the index, the plan, the routine.',
        board: { turned: 5 },
        notes: 'For the roles, if there is time. Frontend: check the Network tab for N calls where one would do, and ask for paged endpoints. DevOps: next time a database is “slow”, run the routine before scaling up. Bridge: the fix is a schema change, and it has to reach production. Planned clock: 1:22. Then the break.',
      },
      {
        title: 'Break: 10 minutes',
        text: 'Five of six suspects checked. After the break: how the fix reaches production.',
        board: { turned: 5 },
        notes: 'Type the "back at" time in Meet chat. Leave this slide on screen. Five cards are turned, one to go. Act 2 is about living with the data: change it, grow it, choose where it lives. Check SSMS is still connected, and run nothing: the indexes from L3 stay for the rest of the session.',
      },
    ],
  },
];
