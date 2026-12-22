// Chapter 3. Transactions and concurrency (21 minutes, 100K rows).
//
// Almost every picture here is a timeline: who reads, writes, waits and holds
// a lock, from left to right. The same two buyers and the same stock row stay
// on screen from the lost update to its three fixes. The connection pool is
// drawn as its 100 slots, in a normal second and with the Orders table locked.

import { CASE, code, fmt, seg } from './case.js';

const cell = (t, tone, sub) => ({ t, tone, sub });
const dot = (at, text, tone) => ({ at, text, tone });
const EARLIER_LATER = [{ at: 5, text: 'earlier' }, { at: 95, text: 'later' }];

// ---------- Three writes, with and without a transaction ----------
const writes = (a, b, c) => [
  ['INSERT the order', a],
  ['INSERT its line', b],
  ['UPDATE the stock: one less', c],
];
const THREE_WRITES = {
  kind: 'cells', text: true, head: ['Write', 'In the database afterwards'], side: ['Orders', 'OrderLines', 'Stock'],
  label: 'Placing an order is three writes. If the server stops after the second write, the first two stay without a transaction and are undone with one. A commit keeps all three.',
  views: [
    {
      label: 'Crash, no transaction', rows: writes(cell('saved', 'soft'), cell('saved', 'soft'), cell('never ran', 'bad')),
      say: 'The server stops after the second write. An order exists, and the mug is still counted as in stock.',
    },
    {
      label: 'Crash, in a transaction', rows: writes(cell('undone', 'gone'), cell('undone', 'gone'), cell('never ran', 'empty')),
      say: 'On restart the database undoes the first two writes. As far as the data shows, nothing happened.',
    },
    {
      label: 'Commit', rows: writes(cell('saved', 'hit'), cell('saved', 'hit'), cell('saved', 'hit')),
      say: 'COMMIT makes all three permanent in one step.',
    },
  ],
};

// ---------- Two buyers, one stock row ----------
const mugRow = (...segs) => ({ label: 'Stock row', sub: 'Thermal Mug', segs });
const buyers = (a, b) => [{ label: 'Buyer A', sub: 'checkout', ...a }, { label: 'Buyer B', sub: 'checkout', ...b }];
const race = (at) => ({
  kind: 'lanes', at, ticks: EARLIER_LATER,
  label: 'Two buyers and one stock row over time. Both read a quantity of 1, both write 0, and both get an order.',
  views: [
    {
      label: '1. Arrive',
      lanes: [...buyers({ dots: [dot(18, 'checkout starts', 'dim')] }, { dots: [dot(30, 'checkout starts', 'dim')] }), mugRow(seg(0, 100, 'Qty 1', 'accent'))],
      say: 'Two checkout requests arrive in the same second.',
    },
    {
      label: '2. Both read',
      lanes: [...buyers({ dots: [dot(28, 'reads 1')] }, { dots: [dot(40, 'reads 1')] }), mugRow(seg(0, 100, 'Qty 1', 'accent'))],
      say: 'Each request asks first, then decides. Both see one mug.',
    },
    {
      label: '3. Both write',
      lanes: [...buyers({ dots: [dot(28, 'reads 1', 'dim'), dot(58, 'writes 0')] }, { dots: [dot(40, 'reads 1', 'dim'), dot(70, 'writes 0')] }), mugRow(seg(0, 58, 'Qty 1', 'dim'), seg(58, 100, 'Qty 0', 'accent'))],
      say: 'Each sets the stock to what it read, minus one. The second write puts 0 over 0, and nothing fails.',
    },
    {
      label: '4. Two orders',
      lanes: [...buyers({ dots: [dot(28, 'reads 1', 'dim'), dot(58, 'writes 0', 'dim'), dot(85, 'order placed', 'accent')] }, { dots: [dot(40, 'reads 1', 'dim'), dot(70, 'writes 0', 'dim'), dot(89, 'order placed', 'accent')] }), mugRow(seg(0, 58, 'Qty 1', 'dim'), seg(58, 100, 'Qty 0'))],
      say: 'Two orders for one mug, and no error anywhere.',
    },
  ],
});

// ---------- The same race, fixed three ways ----------
const fix = (at) => ({
  kind: 'lanes', at, ticks: EARLIER_LATER,
  label: 'The same two buyers with each of three fixes. Optimistic: the second save finds a new version and changes nothing. Pessimistic: the second buyer waits for the lock. One statement: the check and the change happen together.',
  views: [
    {
      label: 'Optimistic',
      lanes: [
        ...buyers({ dots: [dot(16, 'reads 1, version 5', 'dim'), dot(52, 'saves: 1 row', 'accent')] }, { dots: [dot(30, 'reads 1, version 5', 'dim'), dot(76, 'saves: 0 rows', 'bad')] }),
        mugRow(seg(0, 52, 'Qty 1, version 5', 'dim'), seg(52, 100, 'Qty 0, version 6')),
      ],
      say: 'B’s update looks for version 5, finds version 6, and changes nothing.',
    },
    {
      label: 'Pessimistic',
      lanes: [
        ...buyers({ segs: [seg(14, 58, 'reads 1, holds the lock, writes 0', 'accent')] }, { segs: [seg(24, 58, 'waiting', 'ghost')], dots: [dot(76, 'reads 0: sold out')] }),
        mugRow(seg(0, 14, 'Qty 1', 'dim'), seg(14, 58, 'locked by A', 'soft'), seg(58, 100, 'Qty 0')),
      ],
      marks: [{ at: 58, text: 'A commits' }],
      say: 'A takes a lock when it reads. B waits until A commits, then reads 0.',
    },
    {
      label: 'One statement',
      lanes: [
        ...buyers({ dots: [dot(34, 'UPDATE: 1 row, sold', 'accent')] }, { dots: [dot(64, 'UPDATE: 0 rows, sold out')] }),
        mugRow(seg(0, 34, 'Qty 1', 'dim'), seg(34, 100, 'Qty 0')),
      ],
      say: 'The check and the change are one step, so there is no gap between reading and writing.',
    },
  ],
});

// ---------- Which fix, for which situation ----------
const WHICH = {
  kind: 'card', list: true,
  label: 'Four situations and the fix that suits each: optimistic locking for forms a person edits, one statement for a rule that fits in an UPDATE, pessimistic locking for several steps that must see the same rows.',
  views: [
    {
      label: 'A customer edits their address', head: 'Optimistic', sub: 'check a version when saving',
      rows: [['Why', 'The form can stay open for minutes, and two edits of one address are rare. Nothing is locked while the user types.'], ['On a clash', 'The second save is refused with 409. The user reloads and decides.']],
    },
    {
      label: 'The last mug in stock', head: 'One statement', sub: 'UPDATE … WHERE Qty > 0',
      rows: [['Why', 'The rule fits inside the statement, so the check and the change cannot be separated.'], ['On a clash', 'The second buyer’s statement changes 0 rows: sold out.']],
    },
    {
      label: 'A page-view counter', head: 'One statement', sub: 'SET Views = Views + 1',
      rows: [['Why', 'The database adds one to whatever is there. Reading the value first is what causes the lost update.'], ['On a clash', 'There is none. Both updates count.']],
    },
    {
      label: 'Move stock between two warehouses', head: 'Pessimistic', sub: 'lock the rows while reading them',
      rows: [['Why', 'Two rows must be read, checked and changed together, in a few milliseconds, and losing is expensive.'], ['Cost', 'Others wait, and waiting can time out or deadlock. Never hold the lock while a person is thinking.']],
    },
  ],
};

// ---------- One long job, and the readers behind it (seconds, left to right) ----------
const SECONDS = [{ at: 1.5, text: '0 s' }, { at: 10, text: '10 s' }, { at: 20, text: '20 s' }, { at: 30, text: '30 s' }, { at: 40, text: '40 s' }];
const reader = (n, more = {}) => ({ label: `Reader ${n}`, sub: 'history page', ...more });
const job = (...segs) => ({ label: 'Archive job', sub: 'one big UPDATE', segs });
const blocking = (at) => ({
  kind: 'lanes', at, span: [0, 44], ticks: SECONDS,
  label: 'An archive job and three readers of the history page, second by second. The job holds its locks until it commits. By default readers wait behind it, and after 30 seconds of waiting a reader times out.',
  views: [
    {
      label: '1. A writer',
      lanes: [job(seg(3, 30, 'rows stay locked until COMMIT', 'accent')), reader(1), reader(2), reader(3)],
      marks: [{ at: 30, text: 'COMMIT' }],
      say: 'A write lock is held until the transaction ends. Until then nobody else can change those rows.',
    },
    {
      label: '2. Readers wait',
      lanes: [job(seg(3, 30, 'rows stay locked until COMMIT', 'accent')), reader(1, { segs: [seg(9, 30, 'waiting', 'ghost')], dots: [dot(34.5, 'answered')] }), reader(2), reader(3)],
      marks: [{ at: 30, text: 'COMMIT' }],
      say: 'SQL Server with default settings: a reader that needs those rows waits for the writer.',
    },
    {
      label: '3. Row versions',
      lanes: [job(seg(3, 30, 'rows stay locked until COMMIT', 'accent')), reader(1, { dots: [dot(12, 'answered at once', 'accent')] }), reader(2), reader(3)],
      marks: [{ at: 30, text: 'COMMIT' }],
      say: 'Azure SQL Database by default: the reader gets the last committed version of each row and carries on.',
    },
    {
      label: '4. A table lock',
      lanes: [
        job(seg(3, 41, 'thousands of rows: one lock on the whole table', 'accent')),
        reader(1, { segs: [seg(7, 41, 'waiting', 'ghost')] }), reader(2, { segs: [seg(13, 41, 'waiting', 'ghost')] }), reader(3, { segs: [seg(22, 41, 'waiting', 'ghost')] }),
      ],
      marks: [{ at: 41, text: 'COMMIT', align: 'right' }],
      say: 'Lock enough rows in one statement and SQL Server may lock the whole table. Every reader queues behind one job.',
    },
    {
      label: '5. 30 seconds',
      lanes: [
        job(seg(0, 44, 'still running', 'accent')),
        reader(1, { segs: [seg(2, 32, 'waiting', 'ghost'), seg(32, 39, 'timeout', 'bad')] }),
        reader(2, { segs: [seg(5, 35, 'waiting', 'ghost'), seg(35, 42, 'timeout', 'bad')] }),
        reader(3, { segs: [seg(20, 44, 'waiting', 'ghost')] }),
      ],
      spans: [{ from: 2, to: 32, text: `${CASE.timeoutS} seconds: the default command timeout` }],
      say: `A reader gives up after exactly ${CASE.timeoutS} seconds of waiting: the same number as the errors in the case file.`,
    },
  ],
});

// ---------- The connection pool: 100 connections, shared by every request ----------
// The pool size and the wait are the .NET defaults (Max Pool Size, Connect
// Timeout). The traffic is an example, and the slide says so.
const POOL = { size: 100, waitS: 15, perSecond: 100, onOrders: 40, queryMs: 50 };
const busy = (perSecond) => Math.round((perSecond * POOL.queryMs) / 1000);   // connections in use at any moment
const emptyAfterS = Math.ceil((POOL.size - busy(POOL.perSecond - POOL.onOrders)) / POOL.onOrders);
const POOLED = {
  kind: 'slots', total: POOL.size, cols: 20,
  label: `A pool of ${POOL.size} connections. In a normal second about ${busy(POOL.perSecond)} are in use. While the Orders table is locked every waiting query keeps its connection, all ${POOL.size} are held within ${emptyAfterS} seconds, and requests that never read Orders fail as well.`,
  note: `Example traffic: ${POOL.perSecond} requests a second, ${POOL.onOrders} of them reading Orders, ${POOL.queryMs} ms a query.`,
  views: [
    {
      label: 'A normal second',
      groups: [{ n: busy(POOL.perSecond), tone: 'hit', text: 'running a query' }],
      say: `A query takes ${POOL.queryMs} ms and its connection goes straight back to the pool. ${POOL.perSecond} requests a second keep about ${busy(POOL.perSecond)} connections busy.`,
    },
    {
      label: 'Orders is locked',
      groups: [{ n: POOL.size, tone: 'bad', text: 'held by a query that waits on the lock' }],
      queue: { n: 14, text: `requests with no connection: they wait ${POOL.waitS} s, then fail` },
      code: {
        after: true, lang: 'text', title: 'In the application log',
        text: `
Timeout expired. The timeout period elapsed prior to obtaining
a connection from the pool. This may have occurred because all
pooled connections were in use and max pool size was reached.`,
      },
      say: `The ${POOL.onOrders} requests a second that read Orders wait on the lock, and each keeps its connection. Within ${emptyAfterS} seconds all ${POOL.size} are held. Every other page then waits for a connection too, the product page included.`,
    },
  ],
};

// ---------- Two sessions, two rows, opposite order ----------
const session = (name, more) => ({ label: `Session ${name}`, sub: 'transaction', ...more });
const row = (n, what, ...segs) => ({ label: `Row ${n}`, sub: what, segs });
const deadlock = (at) => ({
  kind: 'lanes', at, ticks: EARLIER_LATER,
  label: 'Two sessions and two rows over time. Each session locks one row and then asks for the other, so both wait for ever. The database rolls one back. Taking the rows in the same order avoids the cycle.',
  views: [
    {
      label: '1. The cycle',
      lanes: [
        session('A', { segs: [seg(8, 40, 'updates row 1'), seg(40, 100, 'wants row 2: waits', 'ghost')] }),
        session('B', { segs: [seg(18, 52, 'updates row 2'), seg(52, 100, 'wants row 1: waits', 'ghost')] }),
        row(1, 'mug stock', seg(8, 100, 'locked by A', 'soft')),
        row(2, 'lid stock', seg(18, 100, 'locked by B', 'soft')),
      ],
      say: 'A holds row 1 and wants row 2. B holds row 2 and wants row 1. Neither can move.',
    },
    {
      label: '2. A victim',
      lanes: [
        session('A', { segs: [seg(8, 40, 'updates row 1'), seg(40, 68, 'waits', 'ghost'), seg(68, 92, 'gets row 2, commits', 'accent')] }),
        session('B', { segs: [seg(18, 52, 'updates row 2'), seg(52, 68, 'waits', 'ghost'), seg(68, 92, 'rolled back: 1205', 'bad')] }),
        row(1, 'mug stock', seg(8, 92, 'locked by A', 'soft')),
        row(2, 'lid stock', seg(18, 68, 'locked by B', 'soft'), seg(68, 92, 'locked by A', 'soft')),
      ],
      marks: [{ at: 68, text: 'cycle detected' }],
      say: 'The database picks one session, rolls it back with error 1205, and lets the other finish. The application retries the victim.',
    },
    {
      label: '3. Same order',
      lanes: [
        session('A', { segs: [seg(8, 44, 'row 1, then row 2, commits', 'accent')] }),
        session('B', { segs: [seg(18, 44, 'waits for row 1', 'ghost'), seg(44, 80, 'row 1, then row 2, commits')] }),
        row(1, 'mug stock', seg(8, 44, 'locked by A', 'soft'), seg(44, 80, 'locked by B', 'soft')),
        row(2, 'lid stock', seg(26, 44, 'by A', 'soft'), seg(60, 80, 'by B', 'soft')),
      ],
      say: 'Both sessions take row 1 first. B waits a moment, and nobody is rolled back.',
    },
  ],
});

// ---------- What each problem looks like from outside ----------
const requests = (heights, tops = {}) => heights.map((h, i) => ({ label: `${i + 1}`, h, top: tops[i] ?? '', tone: h === 100 ? 'accent' : '' }));
const PATTERNS = {
  kind: 'columns', title: 'Ten requests to the history page, one after another: how long each took',
  label: 'Ten requests in a row. A slow query makes every request take about the same long time. Blocking makes most requests fast and a few in a row hit the 30-second timeout.',
  views: [
    { label: 'A slow query', cols: requests([30, 31, 29, 30, 32, 30, 29, 31, 30, 30], { 0: '9 s' }), say: 'Every request takes about as long. Look at the query and its plan.' },
    { label: 'Blocking', cols: requests([1, 1, 1, 1, 100, 100, 100, 1, 1, 1], { 0: '40 ms', 4: '30 s' }), say: 'Fast, then a burst of timeouts, then fast again. Something is holding a lock.' },
    { label: 'The case file', cols: requests([30, 31, 29, 30, 100, 100, 100, 31, 30, 30], { 0: '9 s', 4: '30 s' }), say: 'The history page shows both patterns, so it has both problems.' },
  ],
};

export const ch3 = [
  {
    chapter: 3, title: 'Transactions',
    slides: [
      {
        kind: 'statement', title: 'All or nothing',
        term: 'Transaction',
        define: 'A group of changes the database treats as one unit: all of them happen, or none do.',
        text: 'A transfer debits one account, the server dies, and the credit never happens. A transaction makes both happen, or neither.',
        refs: ['Pre-watch'],
        notes: 'The pre-watch video covered the bank transfer, so one sentence is enough. Move straight to the Orders version.',
      },
      {
        title: 'Placing an order is three writes',
        term: 'BEGIN, COMMIT, ROLLBACK',
        define: 'BEGIN TRANSACTION opens the unit. COMMIT makes all its changes permanent together. ROLLBACK undoes them all. A crash before COMMIT counts as a rollback.',
        text: 'The order, its line, and the stock. All three, or none.',
        viz: THREE_WRITES,
        code: {
          title: 'T-SQL', hl: [1, 8],
          text: `
BEGIN TRANSACTION;
INSERT INTO Orders (CustomerId, TotalAmount)
VALUES (42, 14.50);
INSERT INTO OrderLines (OrderId, ProductId, Qty, UnitPrice)
VALUES (@orderId, 1001, 1, 14.50);
UPDATE Stock SET Qty = Qty - 1
WHERE ProductId = 1001;
COMMIT;      -- or ROLLBACK: none of it happened`,
        },
        notes: 'Three buttons. First: no transaction, and the server stops after the second write. The order and its line exist, and the stock was never reduced: the data contradicts itself. Second: the same crash inside a transaction. On restart the database undoes the first two writes. Third: COMMIT keeps all three. In EF Core this is what one SaveChanges call does: chapter 5.',
      },
      {
        title: 'ACID in four plain lines',
        term: 'ACID',
        define: 'The four guarantees of a transaction: Atomicity, Consistency, Isolation, Durability. The transaction log, also called the write-ahead log, makes atomic and durable possible: every change is written there before it is applied.',
        text: 'The transaction log does more than survive a crash: replicas and backups are built on it.',
        table: {
          rows: [
            ['Atomic', 'All three writes, or none.'],
            ['Consistent', 'The rules still hold afterwards: every order line still points at an order.'],
            ['Isolated', 'Others never see half-finished work.'],
            ['Durable', 'Once committed, it survives a power cut: it is written to the transaction log first.'],
          ],
        },
        notes: 'Do not linger: the audience watched the ACID video. The one new thing is the transaction log, because chapters 6 and 8 build on it.',
      },
    ],
  },
  {
    chapter: 3, title: 'Concurrency',
    slides: [
      {
        title: 'One mug left. Two buyers.',
        term: 'Concurrency: race condition',
        define: 'Concurrency: several transactions run at the same moment. A race condition: the result depends on which one happens to go first.',
        text: 'Two checkout requests arrive in the same second.',
        live: 'L2-buyer-A.sql · L2-buyer-B.sql', steps: 'part 1',
        viz: race(0),
        notes: 'LIVE L2, part one. Read the picture left to right: one lane per buyer, and the stock row under them. Then switch to SSMS: two query windows side by side, A on the left, B on the right. Run reset first if unsure. Follow the step order in the scripts: A1, B1, A2, B2. Come back here after the result. If it does not work within 30 seconds, step through these four slides.',
      },
      {
        title: 'Both read the stock: 1',
        text: 'Each request asks first, then decides. Both see one mug.',
        vote: 'Who gets the mug: A, B, both or neither?',
        viz: race(1),
        notes: 'Stop here and ask for the chat vote before running step 2 in either window. Read out a few answers.',
      },
      {
        title: 'Both write: one less',
        text: 'Each sets the stock to what it read, minus one.',
        viz: race(2),
        notes: 'The second write does not fail. It overwrites 0 with 0. Nothing looks wrong from inside either request.',
      },
      {
        title: 'Two orders, one mug',
        term: 'Lost update',
        define: 'Two transactions read the same value, each changes it, and the second write silently overwrites the first. No error is raised.',
        text: 'Nobody broke a rule. This is called a lost update.',
        figure: { value: 2, label: 'orders for 1 mug' },
        viz: race(3),
        notes: 'Answer to the vote: both. In production this is the oversold item and the apology email. Three ways to stop it follow, on the same timeline.',
      },
      {
        title: 'Fix one: notice the clash',
        script: 'X6-row-version.sql', steps: 'whole file', expect: 'Select nothing and press F5. Step 3 changes 0 rows and prints Conflict.',
        term: 'Optimistic locking',
        define: 'Also called optimistic concurrency. Take no lock. Keep a version on the row and update only if the version is still the one that was read. If someone else changed the row first, nothing is updated and the caller is told.',
        text: 'A version stamp changes on every update. B’s update finds a new stamp and changes nothing.',
        viz: fix(0),
        code: { text: `
UPDATE Stock SET Qty = 0
WHERE ProductId = 1001
  AND RowVer = @versionIRead;
-- 0 rows changed: someone got there first` },
        notes: 'Assume clashes are rare, detect them when they happen. SQL Server has a rowversion column type that changes by itself on every update. The picture calls the two values version 5 and version 6 to keep it readable. Demo script X6 shows it, if someone asks.',
      },
      {
        title: 'The API answers 409 Conflict',
        term: 'Conflict: HTTP 409',
        define: 'The failed version check reaches the application as a concurrency exception. The API answers 409 Conflict, and the user reloads and decides.',
        text: 'EF Core raises a concurrency exception. The UI needs something to say: “this record changed, reload?”',
        refs: ['BW-03'],
        viz: fix(0),
        code: { lang: 'cs', text: `
try { await db.SaveChangesAsync(); }
catch (DbUpdateConcurrencyException)
{
    return Conflict();   // HTTP 409
}` },
        notes: 'The dark dot on B’s lane is this exception. Frontend: a 409 means the user was looking at stale data, so sending the same request again will not help. Show the new values and let them decide. Fits edit forms, where clashes are rare.',
      },
      {
        title: 'Fix two: lock the row first',
        term: 'Pessimistic locking',
        define: 'Lock the row while reading it, so nobody else can change it until the transaction ends. Others wait their turn.',
        text: 'A takes an update lock when it reads. B waits until A commits, then sees 0.',
        live: 'L2-buyer-A.sql · L2-buyer-B.sql', steps: 'part 2',
        viz: fix(1),
        code: { text: `
SELECT Qty FROM Stock WITH (UPDLOCK, ROWLOCK)
WHERE ProductId = 1001;` },
        notes: 'LIVE L2, part two. Same two windows. After A1, run B1: window B hangs on "Executing query". Let it hang for a few seconds so everyone sees it, then commit in A. The dashed bar on B’s lane is that hang. Use it for short, hotly contested operations such as stock. The cost is waiting, and waiting can time out.',
      },
      {
        title: 'Often the best fix: one statement',
        script: 'L2-buyer-A.sql · L2-buyer-B.sql', steps: 'part 3', expect: 'Same two windows. Nobody waits, there is one sale, and B gets Sold out.',
        term: 'Atomic update',
        define: 'Check and change in a single statement. The lock lasts for that one statement, so there is no gap between reading and writing.',
        text: 'No gap between reading and writing to fall into. Then check that one row changed.',
        viz: fix(2),
        code: { text: `
UPDATE Stock SET Qty = Qty - 1
WHERE ProductId = 1001 AND Qty > 0;
-- 1 row: sold.   0 rows: sold out.` },
        notes: 'L2, part three in the script. The database checks and changes in one step, under one short lock. When a rule can be written into the statement, do that before reaching for either of the other two.',
      },
    ],
  },
  {
    chapter: 3, title: 'Optimistic or pessimistic',
    slides: [
      {
        title: 'Which fix, when',
        term: 'Optimistic and pessimistic locking',
        define: 'Two ways to stop a lost update. Optimistic: take no lock, and refuse a save if the row changed since it was read. Pessimistic: lock the row when reading it, so others wait.',
        text: 'All three stop the lost update. Choose by how often two requests really clash, and how long the work takes.',
        viz: WHICH,
        notes: 'About one minute. Click two or three of the situations. Optimistic means hoping there is no clash and checking at the end: nothing is locked while the user has the form open, which can be minutes, so it is the only choice for anything a person edits on a screen. Pessimistic means expecting a clash and locking up front: right when the work takes a few milliseconds inside one transaction and losing is expensive. Never hold a pessimistic lock while waiting for a user. A rule that fits in one UPDATE needs neither. Many systems use all three: optimistic for edit screens, a single statement for counters and stock, pessimistic where several rows must change together. EF Core supports optimistic out of the box with a row version property; pessimistic needs a transaction and a locking hint in raw SQL.',
      },
    ],
  },
  {
    chapter: 3, title: 'Locks and blocking',
    slides: [
      {
        title: 'A writer locks the rows it changes',
        term: 'Row locks',
        define: 'A lock marks a row, a page or a whole table as in use by one transaction. A write lock is held until that transaction commits or rolls back.',
        text: 'Until it commits, nobody else can change those rows.',
        viz: blocking(0),
        notes: 'This is what made window B wait a moment ago. The timeline now runs in seconds, and the job is the nightly archive job of the Orders system. A lock is held to the end of the transaction, not the end of the statement.',
      },
      {
        title: 'Do readers wait too? It depends',
        term: 'Isolation level',
        define: 'The isolation level decides how much one transaction sees of another that has not finished, and whether readers wait for writers. The usual default is read committed. With row versioning (read committed snapshot in SQL Server, MVCC in PostgreSQL) readers get the last committed version and do not wait.',
        text: 'SQL Server with default settings: readers wait. Azure SQL Database: they read the last committed version and carry on.',
        viz: blocking(1),
        notes: 'Switch between buttons 2 and 3 to compare. We run both kinds, so know which one a system is on. The setting is called read committed snapshot. It is on by default in Azure SQL Database and off by default in SQL Server. The case-file database is SQL Server with default settings.',
      },
      {
        title: 'One long job can queue a whole site',
        script: 'X5-blocking.sql', steps: 'three windows', expect: 'Copy the WINDOW 2 and WINDOW 3 blocks into two new windows first. Window 2 hangs, and window 3 names window 1 as the blocker.',
        term: 'Blocking and lock escalation',
        define: 'Blocking: a transaction waits for a lock that another one holds. Lock escalation: when one statement holds thousands of row locks, SQL Server may replace them with a single table lock. The head blocker is the first in the queue that is not itself waiting.',
        text: 'The archive job marks thousands of old orders in one UPDATE. The job is the head blocker, and everything behind it is a symptom.',
        viz: blocking(3),
        notes: 'This is called lock escalation. The first one in the queue that is not itself waiting is the head blocker. Demo script X5 shows this with three windows, if there is time or a question. In rehearsal its archive job changed 162,984 rows and ended up holding one lock: the whole table.',
      },
      {
        title: 'Waiting ends at 30 seconds',
        term: 'Command timeout',
        define: 'How long the client library waits for a statement before giving up: 30 seconds by default in .NET. It is set in the application, not in the database.',
        text: 'The default command timeout is 30 seconds. A page that fails at exactly that number was waiting, which points at blocking.',
        figure: { value: CASE.timeoutS, unit: 's', label: 'default command timeout' },
        viz: blocking(4),
        notes: 'A slow query takes 9 seconds, or 14, or 22. A request that dies at exactly 30 was not working: it was waiting. The bracket under the lanes is reader 1’s wait. The timeout belongs to the client library, not the database.',
      },
      {
        title: 'Waiting queries use up the connections',
        term: 'Connection pool',
        define: `A set of open database connections that the application keeps and reuses, because opening one is slow. .NET allows ${POOL.size} in a pool by default. A request that finds none free waits up to ${POOL.waitS} seconds, then fails.`,
        text: 'The application reaches the database through a fixed number of connections. Blocking can use all of them, and then pages that never touch the locked table fail too.',
        figure: { value: POOL.size, label: 'connections in a .NET pool by default' },
        viz: POOLED,
        notes: `About 45 seconds. ${POOL.size} and ${POOL.waitS} seconds are the .NET defaults, Max Pool Size and Connect Timeout; the traffic is an example. On a normal day nobody notices the pool, because a ${POOL.queryMs} ms query returns its connection at once. During blocking each waiting query holds its connection for up to ${CASE.timeoutS} seconds, the pool empties, and requests that have nothing to do with Orders queue for a connection, so one locked table can take the whole site down. The error in the log names the pool, which sends people to raise Max Pool Size. That only moves the limit. The cause is whatever holds the connections: blocking, slow queries, or code that never gives a connection back because it does not dispose it. DevOps: a pool belongs to one process and one connection string, so ten instances of the API can open ${fmt(POOL.size * 10)} connections, and the database has a limit of its own. PostgreSQL: each connection is a process on the server, the default limit is 100, and a pooler such as PgBouncer usually sits in front. If asked: DbContext pooling in EF Core reuses context objects and is a separate setting.`,
      },
    ],
  },
  {
    chapter: 3, title: 'Deadlock',
    slides: [
      {
        title: 'Deadlock: each holds what the other wants',
        script: 'X7-deadlock-A.sql · X7-deadlock-B.sql', steps: 'A1, B1, A2, B2', expect: 'Two windows side by side. B2 fails with error 1205 after about 4 seconds, then A2 finishes.',
        term: 'Deadlock',
        define: 'Two transactions each hold a lock the other needs, so neither can continue. Ordinary blocking ends when the blocker commits. A deadlock never ends by itself.',
        text: 'A holds row 1 and wants row 2. B holds row 2 and wants row 1.',
        aside: 'Two developers, each waiting for the other to approve their pull request first.',
        viz: deadlock(0),
        notes: 'The top two lanes are the sessions, the bottom two are the rows and who holds them. Ordinary blocking ends when the blocker commits. This never ends by itself. The joke is optional.',
      },
      {
        title: 'The database picks a victim',
        term: 'Deadlock victim',
        define: 'The database detects the cycle and rolls one transaction back (error 1205 in SQL Server) so the other can finish. The application retries the victim.',
        text: 'One session gets error 1205 and is rolled back. The other continues.',
        viz: deadlock(1),
        notes: 'SQL Server checks for these cycles every few seconds. Press 3 for the prevention: touch rows in the same order everywhere, and keep transactions short. Demo scripts X7 A and B show a deadlock live, if asked: in rehearsal the victim got error 1205 four seconds after the cycle closed.',
      },
    ],
  },
  {
    chapter: 3, title: 'Suspect check',
    slides: [
      {
        title: 'Second suspect: a long transaction',
        text: 'The failures at exactly 30 seconds are readers queueing behind the archive job.',
        board: { turned: 2, fresh: 1 },
        notes: 'A partner in crime, not the culprit: it explains the timeouts, but not why the page takes 9 seconds when nobody is blocking.',
      },
      {
        title: 'Slow every time: the query. Slow in bursts: blocking.',
        text: 'Ask this first in every incident. And find the head blocker before restarting the app.',
        viz: PATTERNS,
        notes: 'Three views of the same ten requests. This rule of thumb is the first branch of the debugging routine at the end of chapter 4. The heights are example values on a scale of 0 to 30 seconds. Restarting the app kills the waiting readers, not the blocker.',
      },
      {
        kind: 'checkpoint', title: 'Clashes are detected or locked out',
        know: 'Changes are all or nothing. A clash is either detected (optimistic) or locked out (pessimistic). A lock makes others wait.',
        board: { turned: 2 },
        refs: ['BW-06'],
        notes: 'For the roles, if there is time. Frontend: handle 409, and do not blindly retry writes; BW-06 returns to retried writes with duplicate orders. DevOps: look for the head blocker before restarting. Bridge: with nobody blocking, the page is still slow. Planned clock: 0:59.',
      },
    ],
  },
];
