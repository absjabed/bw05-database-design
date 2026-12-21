// Chapter 4. Indexes, execution plans and debugging (23 minutes, 10M rows).

import { CASE, DEMO, MEASURED, fmt, diagram } from './case.js';
import { rowsScene } from './rows-scene.js';

// ---------- Picture 1: a table, and a sorted copy of one column ----------
// Eight orders stand for ten million. The number on a block is its CustomerId.
const ARRIVAL = [17, 42, 8, 42, 93, 5, 42, 61];
const SORTED = [5, 8, 17, 42, 42, 42, 61, 93];
const POINTS_AT = [5, 2, 0, 1, 3, 6, 7, 4];   // index entry i -> position of its row
const WANTED = [1, 3, 6];                     // where customer 42's orders are in the table
const ENTRIES = [3, 4, 5];                    // where they are in the index
const scanAndSeek = rowsScene({
  label: 'A shelf of order rows in arrival order and, in front of it, an index: the same customer numbers sorted, each pointing at its row',
  rows: { caption: 'Orders, in arrival order', values: ARRIVAL },
  index: { caption: 'Index on CustomerId, sorted', values: SORTED, to: POINTS_AT },
});

// ---------- Picture 2: the shape of an index ----------
const query = (o = {}) => ({ x: -2.5, y: 0, title: 'Query', sub: 'OrderId = 1001', tone: 'a', ...o });
const root = (o = {}) => ({ x: 0, y: 0, title: 'Root', sub: '1 page', tone: 'c', ...o });
const branch = (o = {}) => ({ x: 0, y: 2.5, title: 'Branch', sub: 'hundreds of pages', tone: 'c', ...o });
const leaf = (o = {}) => ({ x: 2.5, y: 2.5, title: 'Leaf', sub: 'the order itself', tone: 'd', ...o });
const walk = { ask: { from: 'query', to: 'root', flow: true }, down: { from: 'root', to: 'branch', flow: true }, land: { from: 'branch', to: 'leaf', flow: true } };

// ---------- Picture 3: one customer's orders, newest first ----------
const MONTHS = ['Dec', 'Nov', 'Oct', 'Sep', 'Aug', 'Jul', 'Jun', 'May'];
const paging = rowsScene({
  label: 'One customer’s orders on a shelf, newest first',
  rows: { caption: 'Customer 7, newest first', values: MONTHS },
});
const DEEP = 150000;   // rows skipped to reach a deep page of the large customer

export const ch4 = [
  {
    chapter: 4, title: 'Scan and seek',
    createScene: scanAndSeek,
    slides: [
      {
        title: 'Ten million orders, in the order they arrived',
        text: 'We want customer 42’s orders. Nothing says where they are.',
        state: { say: { at: 7, text: '10M rows' } },
        notes: 'Eight blocks stand for ten million rows. The number on each block is the CustomerId. Ask people to spot the 42s: easy with eight, not with ten million.',
      },
      {
        title: 'No index: read every row',
        term: 'Table scan',
        define: 'Reading every row of a table to find the ones that match. The cost grows with the size of the table.',
        text: 'To be sure it has them all, the database reads the whole table. This is a scan.',
        state: { read: 'all', hits: WANTED, say: { at: 6, text: '8 read, 3 kept' } },
        notes: 'Like finding every mention of "Kestrel" in a book by reading every page. And the cost grows with the table, not with the answer: this is the case file. 40 ms in January, 9 seconds in December, same query.',
      },
      {
        title: 'An index is a sorted copy',
        term: 'Index',
        define: 'A separate, sorted structure on one or more columns, where each entry points at its row. In SQL Server the table itself is normally stored in primary key order: that is the clustered index. Every other index is nonclustered.',
        text: 'One column, sorted, each entry pointing at its row. The list at the back of the book.',
        state: { index: true, say: { on: 'index', at: 4, text: 'sorted' } },
        notes: 'It is a second structure the database keeps beside the table. Sorted means the three 42s sit next to each other.',
      },
      {
        title: 'Seek: go straight to 42',
        term: 'Index seek',
        define: 'Using the sort order of an index to jump straight to the matching entries. The cost grows with the size of the answer.',
        text: 'Jump to the first 42, read the three entries, follow three pointers. Nothing else is touched.',
        state: { index: true, ixHits: ENTRIES, hits: WANTED, say: { at: 6, text: '3 read, 3 kept' } },
        notes: 'This is a seek. Its cost grows with the size of the answer, not the size of the table. Next: how the database jumps to "the first 42" without reading the index from the start.',
      },
    ],
  },
  {
    chapter: 4, title: 'B-tree index',
    createScene: diagram('A query walking down an index tree: root page, branch page, leaf page'),
    slides: [
      {
        title: 'An index is a tree',
        term: 'B-tree',
        define: 'The structure of an index: a balanced tree of pages. The top page points at pages below it, down to the leaf pages that hold the entries. Every lookup walks the same small number of levels.',
        text: 'Each level narrows the search. Three page reads find one order among ten million.',
        figure: { value: 3, label: 'page reads to find one order' },
        state: { nodes: { query: query(), root: root({ tag: 'read 1' }), branch: branch({ tag: 'read 2' }), leaf: leaf({ cls: 'is-found', tag: 'read 3: found', tagTone: 'accent' }) }, links: walk },
        notes: `Picture level only: no page internals. Each page holds a few hundred keys, so each level multiplies the reach by a few hundred. Measured: the demo database’s ${fmt(DEMO.rows)} orders sit in a three-level tree, and the last block of L3 reads one order in ${DEMO.pkReads} page reads.`,
        caveat: 'Round numbers. Real trees are three to four levels at this size.',
      },
      {
        title: 'A billion rows adds one level',
        text: 'This is why GET /orders/{id} still takes 2 ms. The primary key is an index. Half the case file is answered.',
        figure: { value: 4, label: 'page reads at a billion rows' },
        state: { nodes: { query: query(), root: root({ tag: 'read 1' }), branch: branch({ tag: 'reads 2 and 3' }), leaf: leaf({ cls: 'is-found', tag: 'read 4: found', tagTone: 'accent' }) }, links: walk },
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
        live: 'L3-scan-vs-seek.sql',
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
        notes: `LIVE L3. Switch to SSMS. Turn on Include Actual Execution Plan (Ctrl+M). Ask for the chat vote first. Run the query: read out the logical reads from the Messages tab and show the scan in the plan. Create the index, run again: a seek, a handful of reads. Leave the plan on screen: the next slides read it. The demo table holds ${fmt(DEMO.rows)} orders; the story says ten million. Numbers to expect, measured in rehearsal: ${fmt(DEMO.scanReads)} logical reads before the index, between ${DEMO.seekReads} and about 210 after (run it twice: the second run settles at ${DEMO.seekReads}), and about ${DEMO.indexSeconds} seconds to build the index. On a warm laptop the scan still returns in a fraction of a second, so read out the page reads, not the time. If it does not work within 30 seconds, use the next slide.`,
      },
      {
        title: 'Same answer, a fraction of the work',
        text: 'Measure page reads, not seconds: reads do not depend on what else the server is doing.',
        table: {
          head: ['', 'No index', 'With the index'],
          rows: [
            ['Plan', 'Scan: the whole table', `Seek, then ${CASE.ordinary} lookups`],
            ['Page reads', fmt(DEMO.scanReads), `about ${Math.round(DEMO.seekReads / 10) * 10}`],
            ['Grows with', 'The table', 'The answer'],
          ],
          hl: 1,
        },
        aside: 'Before the index: “It works on my 10 rows.”',
        caveat: MEASURED,
        notes: `Fallback for L3, and the numbers to remember. Both figures were measured on the demo database. ${fmt(DEMO.scanReads)} pages is the whole table, read to find ${CASE.ordinary} rows: that number is the same on every run. With the index it is ${DEMO.seekReads} once the pages are in memory: a walk down the index plus ${CASE.ordinary} trips back to the table. The very first run after creating the index can show up to about 210, because some pages come from disk. Either way, nearly 600 times less work.`,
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
            ['Estimated', 'The route it would take, with guessed row counts', 'SSMS: <code>Ctrl+L</code>. Runs nothing.'],
            ['Actual', 'The route it took, with real row counts', 'SSMS: <code>Ctrl+M</code>, then run'],
            ['PostgreSQL', 'The same idea', '<code>EXPLAIN (ANALYZE)</code>'],
            ['MongoDB', 'The same idea', '<code>.explain()</code>'],
          ],
          hl: 1,
        },
        notes: 'Use the actual plan when it is safe to run the query, because the gap between guessed and real row counts is the most useful thing on it.',
      },
      {
        title: 'Five things to look for',
        text: 'Read the plan from right to left.',
        table: {
          rows: [
            ['1 · Scan', 'On a large table, where a seek was expected'],
            ['2 · Thick arrows', 'Many rows flowing when the screen shows 20'],
            ['3 · Estimate far from actual', 'The database was guessing wrongly'],
            ['4 · Yellow warnings', 'Type conversions, sorts that ran out of memory'],
            ['5 · The most expensive box', 'Fix that one first'],
          ],
          note: 'The green “missing index” hint is a suggestion to weigh, not to accept blindly.',
        },
        notes: 'Point at each of the five on the plan still open in SSMS from L3. The missing-index hint knows about one query only; it does not know what the extra index costs every write.',
      },
    ],
  },
  {
    chapter: 4, title: 'Index design',
    slides: [
      {
        title: 'The big customer breaks the fix',
        term: 'Selectivity and key lookups',
        define: 'Selectivity is the share of rows a filter keeps: the smaller, the more an index helps. Each index entry needs a key lookup, a trip back to the table for the other columns. With very many matches a scan is cheaper, and the optimizer chooses it.',
        text: 'Every index hit is a trip back to the table. With this many trips the database may decide a scan is cheaper.',
        figure: { value: CASE.bigCustomer, label: 'orders for one customer' },
        notes: `This is the customer the SQL tour found in chapter 1. An index on CustomerId alone is not enough for them. Demo script X2 shows it. Measured: with that index in place SQL Server still scans the table (${fmt(DEMO.scanReads)} page reads). Forced to use the index it reads ${fmt(DEMO.bigForcedReads)} pages, about six times worse than the scan.`,
      },
      {
        title: 'Sort the index the way the page reads',
        term: 'Composite and covering index',
        define: 'A composite index has several columns: sorted by the first, then by the next, so column order matters. A covering index also contains every column the query returns, so no trip back to the table is needed.',
        text: 'Customer, then date: the newest orders sit next to each other. And fetch one page, not everything.',
        code: { title: 'T-SQL', hl: [2, 4], text: `
CREATE INDEX IX_Orders_Customer_Date
ON dbo.Orders (CustomerId, OrderDate DESC);

SELECT TOP (50) OrderId, OrderDate, TotalAmount
FROM dbo.Orders
WHERE CustomerId = 7
ORDER BY OrderDate DESC;` },
        notes: `The index answers the filter and the sort together, so the database reads 50 entries and stops. Measured in X2: ${DEMO.bigPageReads} page reads for the newest 50 orders of the large customer, down from ${fmt(DEMO.scanReads)}. A covering index, which also holds the displayed columns, brings it to ${DEMO.bigCoveringReads}. Covering indexes are in the handout.`,
      },
      {
        title: 'Indexes are not free',
        term: 'Index maintenance cost',
        define: 'Every insert, update and delete must also update each index, and each index takes space. Indexes make reads faster and writes slower.',
        text: 'Index what you filter, join and sort by. Nothing more.',
        points: [
          'Each index is one more sorted copy.',
          'Every insert, update and delete must maintain all of them.',
          'Ten indexes on Orders means slow writes on sale day.',
        ],
        notes: 'Unused indexes are a real cost. SQL Server keeps usage counts per index; DevOps can ask for the ones nobody reads.',
      },
    ],
  },
  {
    chapter: 4, title: 'Sargable queries',
    slides: [
      {
        title: 'A or B: orders from 2026',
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
        code: [
          { title: 'A · scan', text: `SELECT COUNT(*) FROM dbo.Orders\nWHERE YEAR(OrderDate) = 2026;` },
          { title: 'B · seek', hl: [2, 3], text: `SELECT COUNT(*) FROM dbo.Orders\nWHERE OrderDate >= '2026-01-01'\n  AND OrderDate <  '2027-01-01';` },
        ],
        notes: 'Rule: leave the indexed column bare on one side of the comparison. Demo script X1 has all three pairs with page reads. Measured: A reads 12,563 pages, the whole index. B reads 2,397, only the 2026 part. Same answer: 964,088 orders.',
      },
      {
        title: 'A or B: find an email',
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
        code: [
          { title: 'A · seek', hl: [2], text: `SELECT * FROM dbo.Customers\nWHERE Email LIKE 'jab%';` },
          { title: 'B · scan', text: `SELECT * FROM dbo.Customers\nWHERE Email LIKE '%jab%';` },
        ],
        notes: 'This is the first suspect again: the tag filter runs LIKE \'%sale%\'. Chapter 7 shows what "contains" needs instead. Measured in X1: A reads 41 pages, B reads 892, the whole index. The tag filter in the same script also matches "wholesale": slow and wrong.',
      },
      {
        title: 'A or B: a reference number',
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
        code: [
          { title: 'A · scan, with a warning', text: `SELECT * FROM dbo.Orders\nWHERE LegacyRef = 1234567;` },
          { title: 'B · seek', hl: [2], text: `SELECT * FROM dbo.Orders\nWHERE LegacyRef = '1234567';` },
        ],
        notes: 'In application code this happens when a parameter is sent with the wrong type. It is number four on the five-things list. Measured in X1: A reads 15,756 pages, B reads 3.',
      },
    ],
  },
  {
    chapter: 4, title: 'N+1 queries',
    slides: [
      {
        title: 'One page, 51 statements',
        term: 'N+1 query problem',
        define: 'One query fetches a list of N rows, then one more query runs for each row. The fix is to fetch the related data in the same query.',
        text: 'One query for the page, then one more per order for its lines. Each is a network round trip.',
        refs: ['BW-01'],
        figure: { value: CASE.statements, label: 'statements for one page' },
        code: { title: 'C# · EF Core', lang: 'cs', hl: [6, 7, 8], text: `
var orders = await db.Orders
    .Where(o => o.CustomerId == id)
    .OrderByDescending(o => o.OrderDate)
    .Take(50).ToListAsync();                   // 1 query

foreach (var o in orders)
    o.LineCount = await db.OrderLines
        .CountAsync(l => l.OrderId == o.OrderId);   // + 1 each` },
        notes: 'Each statement is fast. Fifty-one of them are not, and anything that slows one statement now costs 51 times as much. The application log shows it as the same SELECT repeated with a different id. Demo script X4 shows 51 against 1.',
      },
      {
        title: 'Ask once',
        text: 'One statement brings the page and its line counts. Frontend: calling /orders/{id} fifty times from the UI is the same mistake.',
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
    createScene: paging,
    slides: [
      {
        title: 'A page is a slice of a sorted list',
        text: 'The history page shows 50 orders at a time, newest first.',
        refs: ['BW-03'],
        state: { say: { at: 0, text: 'page 1 starts here' } },
        notes: 'BW-03 showed paging in the API. This is what it costs inside the database. Eight blocks stand for the large customer\'s 180,000 orders.',
      },
      {
        title: 'OFFSET reads rows to throw them away',
        term: 'Offset pagination',
        define: 'Skip N rows, return the next page. Simple, and it can jump to any page, but the database reads and discards every skipped row, so deep pages are slow.',
        text: `A deep page of the large customer: ${fmt(DEEP + CASE.page)} rows read, ${CASE.page} returned.`,
        code: { text: `
ORDER BY OrderDate DESC
OFFSET ${DEEP} ROWS
FETCH NEXT ${CASE.page} ROWS ONLY;` },
        state: { read: [0, 1, 2, 3, 4, 5], hits: [6, 7], say: { at: 5, text: 'read, then discarded' } },
        notes: `The database cannot jump to row 150,000: it has to count its way there. Page 1 is fast, page 3,000 is slow, and search engines have the same problem. Measured in X3, with the best index in place: page 1 costs 3 page reads, this page ${fmt(DEMO.offsetReads)}.`,
      },
      {
        title: 'Keyset: start after the last one seen',
        term: 'Keyset pagination',
        define: 'Also called seek or cursor pagination. The client sends the last value it saw and the query continues after it with an index seek. Every page costs the same, but there is no jumping to page 37.',
        text: 'The client says where it stopped. The index seeks there. Every page costs the same.',
        code: { text: `
WHERE CustomerId = 7
  AND OrderDate < @lastSeenDate
ORDER BY OrderDate DESC   -- TOP (50)` },
        state: { hits: [6, 7], say: { at: 6, text: 'seek to here' } },
        notes: `Needs the index on customer and date from a few slides ago. Fits infinite scroll and "load more"; it cannot jump to "page 37". Real code adds OrderId as a tie-breaker for equal dates: demo script X3. Measured there: the same 50 rows as the OFFSET query, in ${DEMO.keysetReads} page reads instead of ${fmt(DEMO.offsetReads)}.`,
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
        text: 'Do not guess. Ask the database.',
        refs: ['BW-06'],
        table: {
          rows: [
            ['1 · Is it the database?', 'Compare time in the database with the whole request, from logs or traces'],
            ['2 · Every time, or in bursts?', 'Every time: a query or its plan. Bursts with timeouts: blocking'],
            ['3 · Find the query', 'Ask for the most expensive queries: Query Store keeps the history'],
            ['4 · Read its plan', 'With real values. The five things'],
            ['5 · Who waits on whom?', 'Find the head blocker'],
            ['6 · What changed?', 'Data size, a deployment, a dropped index'],
            ['7 · Fix the smallest thing', 'Measure reads and duration again. Bigger hardware comes last'],
          ],
        },
        notes: 'This one slide is the whole of Act 1 as a procedure. "Nothing was deployed" does not mean nothing changed: the data did. Query Store is on by default in Azure SQL and in SQL Server 2022 for new databases; demo script X8 reads it. In rehearsal it listed a blocked reader at 23 seconds with 3 page reads: long duration with few reads means waiting, not working. The same routine for PostgreSQL, MongoDB, Cassandra and Redis is in the handout.',
      },
      {
        kind: 'checkpoint', title: 'Act 1 is done: we know why it is slow',
        know: 'Why a query is slow, and how to prove it: the index, the plan, the routine.',
        board: { turned: 5 },
        notes: 'For the roles, if there is time. Frontend: check the Network tab for N calls where one would do, and ask for paged endpoints. DevOps: next time a database is “slow”, run the routine before scaling up. Bridge: the fix is a schema change, and it has to reach production. Planned clock: 1:14. Then the break.',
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
