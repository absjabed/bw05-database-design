// Chapter 3. Transactions and concurrency (20 minutes, 100K rows).

import { CASE, diagram } from './case.js';

// ---------- Picture 1: the last item in stock ----------
// Two buyers arrive from the two upper sides; the stock row sits between them
// and the orders it produces leave to the lower right.
const buyerA = (o = {}) => ({ x: -2.5, y: 0, title: 'Buyer A', sub: 'checkout', tone: 'a', ...o });
const buyerB = (o = {}) => ({ x: 0, y: -2.5, title: 'Buyer B', sub: 'checkout', tone: 'b', ...o });
const stock = (o = {}) => ({ x: 0, y: 0, title: 'Stock row', sub: 'Thermal Mug', tone: 'c', ...o });
const orders = (o = {}) => ({ x: 2.5, y: 0, title: 'Orders', sub: 'new rows', tone: 'd', ...o });
const reads = (a = true, b = true) => ({ a: { from: 'buyerA', to: 'stock', flow: a === true, dashed: a === 'wait' }, b: { from: 'buyerB', to: 'stock', flow: b === true, dashed: b === 'wait' } });
const sold = { sold: { from: 'stock', to: 'orders', flow: true } };

// ---------- Picture 2: who waits for whom ----------
const job = (o = {}) => ({ x: -2.5, y: 0, title: 'Archive job', sub: 'one big UPDATE', tone: 'c', ...o });
const table = (o = {}) => ({ x: 0, y: 0, title: 'Orders', sub: 'table', tone: 'd', ...o });
const reader1 = (o = {}) => ({ x: 0, y: -2.5, title: 'Reader 1', sub: 'history page', tone: 'a', ...o });
const reader2 = (o = {}) => ({ x: 2.5, y: 0, title: 'Reader 2', sub: 'history page', tone: 'a', ...o });
const reader3 = (o = {}) => ({ x: 0, y: 2.5, title: 'Reader 3', sub: 'history page', tone: 'a', ...o });
const waiting = (...ids) => Object.fromEntries(ids.map((id) => [`w${id}`, { from: `reader${id}`, to: 'table', dashed: true }]));

// ---------- Picture 3: deadlock ----------
const sessA = (o = {}) => ({ x: -2.5, y: 0, title: 'Session A', sub: 'transaction', tone: 'a', ...o });
const sessB = (o = {}) => ({ x: 2.5, y: 0, title: 'Session B', sub: 'transaction', tone: 'b', ...o });
const row1 = (o = {}) => ({ x: 0, y: -1.6, title: 'Row 1', sub: 'mug stock', tone: 'c', ...o });
const row2 = (o = {}) => ({ x: 0, y: 1.6, title: 'Row 2', sub: 'lid stock', tone: 'c', ...o });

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
        text: 'The order, its lines, and the stock. All three, or none.',
        code: {
          title: 'T-SQL', hl: [1, 12],
          text: `
BEGIN TRANSACTION;

INSERT INTO Orders (CustomerId, TotalAmount)
VALUES (42, 18.50);

INSERT INTO OrderLines (OrderId, ProductId, Qty, UnitPrice)
VALUES (@orderId, 1001, 1, 18.50);

UPDATE Stock SET Qty = Qty - 1
WHERE ProductId = 1001;

COMMIT;      -- or ROLLBACK: none of it happened`,
        },
        notes: 'If the server dies after the second INSERT, the database undoes the first two on restart. In EF Core this is what one SaveChanges call does: chapter 5.',
      },
      {
        title: 'ACID in four plain lines',
        term: 'ACID',
        define: 'The four guarantees of a transaction: Atomicity, Consistency, Isolation, Durability. The transaction log, also called the write-ahead log, makes atomic and durable possible: every change is written there before it is applied.',
        text: 'The transaction log does more than survive a crash: replicas and backups are built on it.',
        table: {
          rows: [
            ['Atomic', 'All or nothing.'],
            ['Consistent', 'The rules still hold afterwards: stock never goes below zero.'],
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
    createScene: diagram('Two buyers reading and changing one stock row, which produces order rows'),
    slides: [
      {
        title: 'One mug left. Two buyers.',
        term: 'Concurrency: race condition',
        define: 'Concurrency: several transactions run at the same moment. A race condition: the result depends on which one happens to go first.',
        text: 'Two checkout requests arrive in the same second.',
        live: 'L2-buyer-A.sql · L2-buyer-B.sql',
        state: { nodes: { buyerA: buyerA(), buyerB: buyerB(), stock: stock({ cls: 'is-active', tag: 'Qty 1', tagTone: 'accent' }) }, links: reads(false, false) },
        notes: 'LIVE L2, part one. Switch to SSMS: two query windows side by side, A on the left, B on the right. Run reset first if unsure. Follow the step order in the scripts: A1, B1, A2, B2. Come back here after the result. If it does not work within 30 seconds, step through these four slides.',
      },
      {
        title: 'Both read the stock: 1',
        text: 'Each request asks first, then decides. Both see one mug.',
        vote: 'Who gets the mug: A, B, both or neither?',
        state: { nodes: { buyerA: buyerA({ tag: 'sees 1' }), buyerB: buyerB({ tag: 'sees 1' }), stock: stock({ cls: 'is-active', tag: 'Qty 1', tagTone: 'accent' }) }, links: reads() },
        notes: 'Stop here and ask for the chat vote before running step 2 in either window. Read out a few answers.',
      },
      {
        title: 'Both write: one less',
        text: 'Each sets the stock to what it read, minus one.',
        state: { nodes: { buyerA: buyerA({ tag: 'writes 0' }), buyerB: buyerB({ tag: 'writes 0' }), stock: stock({ cls: 'is-active', tag: 'Qty 0', tagTone: 'accent' }) }, links: reads() },
        notes: 'The second write does not fail. It overwrites 0 with 0. Nothing looks wrong from inside either request.',
      },
      {
        title: 'Two orders, one mug',
        term: 'Lost update',
        define: 'Two transactions read the same value, each changes it, and the second write silently overwrites the first. No error is raised.',
        text: 'Nobody broke a rule. This is called a lost update.',
        figure: { value: 2, label: 'orders for 1 mug' },
        state: { nodes: { buyerA: buyerA(), buyerB: buyerB(), stock: stock({ tag: 'Qty 0' }), orders: orders({ cls: 'is-found', tag: '2 orders', tagTone: 'accent' }) }, links: { ...reads(false, false), ...sold } },
        notes: 'Answer to the vote: both. In production this is the oversold item and the apology email. Three ways to stop it follow.',
      },
      {
        title: 'Fix one: notice the clash',
        term: 'Optimistic locking',
        define: 'Also called optimistic concurrency. Take no lock. Keep a version on the row and update only if the version is still the one that was read. If someone else changed the row first, nothing is updated and the caller is told.',
        text: 'A version stamp changes on every update. B’s update finds a new stamp and changes nothing.',
        code: { text: `
UPDATE Stock SET Qty = 0
WHERE ProductId = 1001
  AND RowVer = @versionIRead;
-- 0 rows changed: someone got there first` },
        state: { nodes: { buyerA: buyerA({ tag: 'saved' }), buyerB: buyerB({ cls: 'is-active', tag: '0 rows changed', tagTone: 'accent' }), stock: stock({ tag: 'new version' }), orders: orders({ tag: '1 order' }) }, links: { ...reads(true, 'wait'), ...sold } },
        notes: 'Assume clashes are rare, detect them when they happen. SQL Server has a rowversion column type that changes by itself on every update. Demo script X6 shows it, if someone asks.',
      },
      {
        title: 'The API answers 409 Conflict',
        term: 'Conflict: HTTP 409',
        define: 'The failed version check reaches the application as a concurrency exception. The API answers 409 Conflict, and the user reloads and decides.',
        text: 'EF Core raises a concurrency exception. The UI needs something to say: “this record changed, reload?”',
        refs: ['BW-03'],
        code: { lang: 'cs', text: `
try { await db.SaveChangesAsync(); }
catch (DbUpdateConcurrencyException)
{
    return Conflict();   // HTTP 409
}` },
        state: { nodes: { buyerA: buyerA({ tag: 'saved' }), buyerB: buyerB({ cls: 'is-active', tag: '409 Conflict', tagTone: 'accent' }), stock: stock({ tag: 'new version' }), orders: orders({ tag: '1 order' }) }, links: { ...reads(true, 'wait'), ...sold } },
        notes: 'Frontend: 409 is not a server bug to retry. It means the user was looking at stale data. Show the new values and let them decide. Fits edit forms, where clashes are rare.',
      },
      {
        title: 'Fix two: lock the row first',
        term: 'Pessimistic locking',
        define: 'Lock the row while reading it, so nobody else can change it until the transaction ends. Others wait their turn.',
        text: 'A takes an update lock when it reads. B waits until A commits, then sees 0.',
        live: 'L2, part two',
        code: { text: `
SELECT Qty FROM Stock WITH (UPDLOCK, ROWLOCK)
WHERE ProductId = 1001;` },
        state: { nodes: { buyerA: buyerA({ tag: 'holds the lock' }), buyerB: buyerB({ cls: 'is-active', tag: 'waiting', tagTone: 'accent' }), stock: stock({ tag: 'locked by A' }), orders: orders() }, links: { ...reads(true, 'wait'), sold: { from: 'stock', to: 'orders' } } },
        notes: 'LIVE L2, part two. Same two windows. After A1, run B1: window B hangs on "Executing query". Let it hang for a few seconds so everyone sees it, then commit in A. Use it for short, hotly contested operations such as stock. The cost is waiting, and waiting can time out.',
      },
      {
        title: 'Often the best fix: one statement',
        term: 'Atomic update',
        define: 'Check and change in a single statement. The lock lasts for that one statement, so there is no gap between reading and writing.',
        text: 'No gap between reading and writing to fall into. Then check that one row changed.',
        code: { text: `
UPDATE Stock SET Qty = Qty - 1
WHERE ProductId = 1001 AND Qty > 0;
-- 1 row: sold.   0 rows: sold out.` },
        state: { nodes: { buyerA: buyerA({ tag: '1 row: sold' }), buyerB: buyerB({ tag: '0 rows: sold out' }), stock: stock({ cls: 'is-found', tag: 'Qty > 0 ?', tagTone: 'accent' }), orders: orders({ tag: '1 order' }) }, links: { ...reads(), ...sold } },
        notes: 'L2, part three in the script. The database checks and changes in one step, under one short lock. When a rule can be written into the statement, do that before reaching for either of the other two.',
      },
    ],
  },
  {
    chapter: 3, title: 'Optimistic or pessimistic',
    slides: [
      {
        title: 'Optimistic or pessimistic: which, when',
        term: 'Optimistic and pessimistic locking',
        define: 'Two ways to stop a lost update. Optimistic: take no lock, and refuse a save if the row changed since it was read. Pessimistic: lock the row when reading it, so others wait.',
        text: 'Both stop the lost update. Choose by how often two people really clash.',
        table: {
          head: ['', 'Optimistic', 'Pessimistic'],
          rows: [
            ['How', 'No lock. A version is checked when saving', 'The row is locked when it is read'],
            ['On a clash', 'The second save is refused: <code>409</code>', 'The second request waits its turn'],
            ['Fits when', 'Clashes are rare: edit forms, profiles, settings', 'Clashes are common and short: stock, seats, balances'],
            ['Cost', 'The user reloads and tries again', 'Waiting, timeouts and deadlocks'],
          ],
          hl: 2,
          note: 'A rule that fits in one <code>UPDATE</code> needs neither.',
        },
        notes: 'About one minute. The two fixes side by side. Optimistic means hoping there is no clash and checking at the end: nothing is locked while the user has the form open, which can be minutes, so it is the only choice for anything a person edits on a screen. Pessimistic means expecting a clash and locking up front: right when the work takes a few milliseconds inside one transaction and losing is expensive, as with the last mug. Never hold a pessimistic lock while waiting for a user. Many systems use both: optimistic for edit screens, pessimistic or a single statement for counters and stock. EF Core supports optimistic out of the box with a row version property; pessimistic needs a transaction and a locking hint in raw SQL.',
      },
    ],
  },
  {
    chapter: 3, title: 'Locks and blocking',
    createScene: diagram('An archive job holding locks on the Orders table while three readers wait'),
    slides: [
      {
        title: 'A writer locks the rows it changes',
        term: 'Row locks',
        define: 'A lock marks a row, a page or a whole table as in use by one transaction. A write lock is held until that transaction commits or rolls back.',
        text: 'Until it commits, nobody else can change those rows.',
        state: { nodes: { job: job({ cls: 'is-active', tag: 'not committed yet', tagTone: 'accent' }), table: table({ tag: 'rows locked' }) }, links: { write: { from: 'job', to: 'table', flow: true } } },
        notes: 'This is what made window B wait a moment ago. A lock is held to the end of the transaction, not the end of the statement.',
      },
      {
        title: 'Do readers wait too? It depends',
        term: 'Isolation level',
        define: 'The isolation level decides how much one transaction sees of another that has not finished, and whether readers wait for writers. The usual default is read committed. With row versioning (read committed snapshot in SQL Server, MVCC in PostgreSQL) readers get the last committed version and do not wait.',
        text: 'SQL Server with default settings: readers wait. Azure SQL Database: they read the last committed version and carry on.',
        state: { nodes: { job: job({ tag: 'still open' }), table: table({ tag: 'rows locked' }), reader1: reader1({ cls: 'is-active', tag: 'waits, by default', tagTone: 'accent' }) }, links: { write: { from: 'job', to: 'table', flow: true }, ...waiting(1) } },
        notes: 'We run both kinds, so know which one a system is on. The setting is called read committed snapshot. It is on by default in Azure SQL Database and off by default in SQL Server. The case-file database is SQL Server with default settings.',
      },
      {
        title: 'One long job can queue a whole site',
        term: 'Blocking and lock escalation',
        define: 'Blocking: a transaction waits for a lock that another one holds. Lock escalation: when one statement holds thousands of row locks, SQL Server may replace them with a single table lock. The head blocker is the first in the queue that is not itself waiting.',
        text: 'The archive job marks thousands of old orders in one UPDATE. Lock that many rows and SQL Server may lock the whole table.',
        state: { nodes: { job: job({ cls: 'is-active', tag: 'head blocker', tagTone: 'accent' }), table: table({ tag: 'table lock' }), reader1: reader1(), reader2: reader2(), reader3: reader3() }, links: { write: { from: 'job', to: 'table', flow: true }, ...waiting(1, 2, 3) } },
        notes: 'This is called lock escalation. The first one in the queue that is not itself waiting is the head blocker. Everything behind it is a symptom. Demo script X5 shows this with three windows, if there is time or a question. In rehearsal its archive job changed 162,984 rows and ended up holding one lock: the whole table.',
      },
      {
        title: 'Waiting ends at 30 seconds',
        term: 'Command timeout',
        define: 'How long the client library waits for a statement before giving up: 30 seconds by default in .NET. It is set in the application, not in the database.',
        text: 'That is the default command timeout. It is the exact number in the case file, and it points at blocking.',
        figure: { value: CASE.timeoutS, unit: 's', label: 'default command timeout' },
        state: { nodes: { job: job({ tag: 'head blocker' }), table: table({ tag: 'table lock' }), reader1: reader1(), reader2: reader2({ cls: 'is-active', tag: 'timeout', tagTone: 'accent' }), reader3: reader3() }, links: { write: { from: 'job', to: 'table', flow: true }, ...waiting(1, 2, 3) } },
        notes: 'A slow query takes 9 seconds, or 14, or 22. A request that dies at exactly 30 was not working: it was waiting. The timeout belongs to the client library, not the database.',
      },
    ],
  },
  {
    chapter: 3, title: 'Deadlock',
    createScene: diagram('Two sessions, each holding one row and wanting the row the other holds'),
    slides: [
      {
        title: 'Deadlock: each holds what the other wants',
        term: 'Deadlock',
        define: 'Two transactions each hold a lock the other needs, so neither can continue. Ordinary blocking ends when the blocker commits. A deadlock never ends by itself.',
        text: 'A holds row 1 and wants row 2. B holds row 2 and wants row 1. Neither can move.',
        aside: 'Two developers, each waiting for the other to approve their pull request first.',
        state: {
          nodes: { sessA: sessA({ tag: 'has 1, wants 2' }), sessB: sessB({ tag: 'has 2, wants 1' }), row1: row1(), row2: row2() },
          links: { a1: { from: 'sessA', to: 'row1', flow: true }, b2: { from: 'sessB', to: 'row2', flow: true }, a2: { from: 'sessA', to: 'row2', dashed: true }, b1: { from: 'sessB', to: 'row1', dashed: true } },
        },
        notes: 'Ordinary blocking ends when the blocker commits. This never ends by itself. The joke is optional.',
      },
      {
        title: 'The database picks a victim',
        term: 'Deadlock victim',
        define: 'The database detects the cycle and rolls one transaction back (error 1205 in SQL Server) so the other can finish. The application retries the victim.',
        text: 'One session gets error 1205 and is rolled back. The other continues. The application retries the victim.',
        state: {
          nodes: { sessA: sessA({ tag: 'continues' }), sessB: sessB({ cls: 'is-out', tag: 'victim: error 1205', tagTone: 'accent' }), row1: row1(), row2: row2() },
          links: { a1: { from: 'sessA', to: 'row1', flow: true }, a2: { from: 'sessA', to: 'row2', flow: true }, b2: { from: 'sessB', to: 'row2', dashed: true }, b1: { from: 'sessB', to: 'row1', dashed: true } },
        },
        notes: 'SQL Server checks for these cycles every few seconds. Prevention: touch rows in the same order everywhere, and keep transactions short. Demo scripts X7 A and B show it live, if asked: in rehearsal the victim got error 1205 four seconds after the cycle closed.',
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
        kind: 'statement', title: 'Slow every time: the query. Slow in bursts: blocking.',
        text: 'Ask this first in every incident. And find the head blocker before restarting the app.',
        notes: 'This rule of thumb is the first branch of the debugging routine at the end of chapter 4. Restarting the app kills the waiting readers, not the blocker.',
      },
      {
        kind: 'checkpoint', title: 'Clashes are detected or locked out',
        know: 'Changes are all or nothing. A clash is either detected (optimistic) or locked out (pessimistic). A lock makes others wait.',
        board: { turned: 2 },
        refs: ['BW-06'],
        notes: 'For the roles, if there is time. Frontend: handle 409, and do not blindly retry writes; BW-06 returns to retried writes with duplicate orders. DevOps: look for the head blocker before restarting. Bridge: with nobody blocking, the page is still slow. Planned clock: 0:51.',
      },
    ],
  },
];
