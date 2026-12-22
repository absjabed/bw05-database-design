// Chapter 6. When data outgrows one server (10 minutes, 1B rows).
//
// Four pictures: a staircase of the five steps, the Orders table as one drawer
// per month, a timeline of a primary and its replica, and three shards drawn
// as columns that fill with rows.

import { CASE, fmt } from './case.js';

const c = (s) => `<code>${s}</code>`;
const seg = (from, to, text, tone) => ({ from, to, text, tone });

// ---------- The five steps, as a staircase ----------
// Each column is as tall as what the step adds to run and pay for.
const STEPS = [
  { label: '1. Fix queries', sub: 'and indexes', h: 14, say: 'No new hardware. Act 1 did this, and it is always the first step.' },
  { label: '2. Bigger server', h: 32, say: 'More memory and CPU. It buys time, and it has a ceiling.' },
  { label: '3. Partition', sub: 'and archive', h: 50, say: 'Less data in the way of each query. Still one server.' },
  { label: '4. Read replicas', h: 74, say: 'Copies that take the reads. More machines to run.' },
  { label: '5. Shard', h: 100, say: 'Several databases, each with part of the rows. It adds write capacity and is the hardest step to undo.' },
];
const STAIRS = {
  kind: 'columns', title: 'What each step adds to run and pay for', note: 'The heights show the order of cost only.',
  label: 'Five steps drawn as a staircase. Each is taller than the one before because it adds more to run and pay for.',
  views: STEPS.map((step, i) => ({
    label: `Step ${i + 1}`,
    cols: STEPS.map((s, j) => ({ label: s.label, sub: s.sub, h: s.h, tone: j === i ? 'accent' : j > i ? 'dim' : '' })),
    say: step.say,
  })),
};

// ---------- One table, one drawer per month ----------
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const drawers = (toneOf) => [0, 6].map((from) => MONTHS.slice(from, from + 6).map((m) => ({ t: m, sub: '2026', tone: toneOf(m) })));
const DRAWERS = {
  kind: 'cells', text: true, title: 'Orders, one piece per month (twelve of them shown)',
  label: 'The Orders table as twelve drawers, one per month. Without a date filter all are read; with one, only March; and January can be removed whole.',
  views: [
    { label: 'No date filter', rows: drawers(() => 'soft'), say: 'Without a date in the WHERE clause, every month is read.' },
    {
      label: 'March only', rows: drawers((m) => (m === 'Mar' ? 'hit' : 'out')),
      say: 'A filter on the order date opens one drawer. The other eleven stay shut.',
      note: `${c("WHERE OrderDate >= '2026-03-01' AND OrderDate < '2026-04-01'")}`,
    },
    {
      label: 'Remove January', rows: drawers((m) => (m === 'Jan' ? 'gone' : '')),
      say: 'A whole month is archived or dropped as one piece, in an instant.',
      note: 'Deleting the same rows one by one is a long job that holds locks.',
    },
  ],
};

// ---------- A primary and its replica, over time ----------
const EARLIER_LATER = [{ at: 6, text: 'earlier' }, { at: 94, text: 'later' }];
const replica = (at) => ({
  kind: 'lanes', at, ticks: EARLIER_LATER,
  label: 'A primary database and its replica over time. The replica shows each change a moment later, which is the lag, and it can take over when the primary fails.',
  views: [
    {
      label: '1. Copy',
      lanes: [
        { label: 'Primary', sub: 'takes every write', dots: [14, 38, 62, 86].map((x, i) => ({ at: x, text: `order ${i + 1}` })) },
        { label: 'Replica', sub: 'read-only copy', dots: [21, 45, 69, 93].map((x, i) => ({ at: x, text: `order ${i + 1}`, tone: 'soft' })) },
      ],
      say: 'The replica replays the primary’s transaction log a moment later. Lists and reports read from it.',
    },
    {
      label: '2. Lag',
      lanes: [
        { label: 'Primary', segs: [seg(0, 38, 'old address', 'dim'), seg(38, 100, 'new address', 'accent')] },
        { label: 'Replica', segs: [seg(0, 60, 'old address', 'dim'), seg(60, 100, 'new address')] },
        { label: 'The next page', sub: 'reads the replica', dots: [{ at: 49, text: 'shows the old address', tone: 'bad' }] },
      ],
      marks: [{ at: 38, text: 'user saves' }],
      spans: [{ from: 38, to: 60, text: 'lag' }],
      say: 'A page that loads straight after a save can show the old value.',
      note: 'The gap is drawn wide so that it can be seen.',
    },
    {
      label: '3. Failover',
      lanes: [
        { label: 'Primary', segs: [seg(0, 60, 'taking writes'), seg(60, 100, 'down', 'dim')] },
        { label: 'Replica', segs: [seg(0, 66, 'copying, slightly behind'), seg(66, 100, 'promoted: takes the writes', 'accent')] },
      ],
      marks: [{ at: 60, text: 'primary fails' }],
      spans: [{ from: 52, to: 60, text: 'not copied yet: lost', side: 'left' }],
      say: 'A replica is promoted and the app follows it. Writes it had not copied yet are lost.',
      note: 'Copying that waits for the replica loses nothing, and slows every write.',
    },
  ],
});

const CAPACITY = {
  kind: 'bars', max: 5,
  label: 'With one, two or four replicas, the number of servers that can answer a read grows. The number that can accept a write stays at one.',
  say: 'Each replica adds read capacity. Every write still goes through the one primary.',
  views: [1, 2, 4].map((n) => ({
    label: n === 1 ? '1 replica' : `${n} replicas`,
    rows: [
      { label: 'Servers that answer reads', value: n + 1 },
      { label: 'Servers that accept writes', value: 1, tone: 'accent' },
    ],
  })),
};

// ---------- Three shards, as columns that fill with rows ----------
const shardCols = (a, b, cc) => [
  { label: 'Shard A', sub: 'customers A to H', ...a },
  { label: 'Shard B', sub: 'customers I to P', ...b },
  { label: 'Shard C', sub: 'customers Q to Z', ...cc },
];
const shards = (at) => ({
  kind: 'columns', at, title: 'Rows held by each shard',
  label: 'Three shard databases as columns. One customer lives on one shard; a question about all customers asks every shard; one very large customer fills one shard far more than the others.',
  views: [
    {
      label: '1. One customer',
      cols: shardCols({ h: 56 }, { h: 52, tone: 'accent', top: 'Nadia’s orders are here' }, { h: 54 }),
      say: 'One customer’s request goes to one shard, and each shard takes its own writes.',
    },
    {
      label: '2. All customers',
      cols: shardCols({ h: 56, tone: 'accent', top: 'asked' }, { h: 52, tone: 'accent', top: 'asked' }, { h: 54, tone: 'accent', top: 'asked' }),
      say: 'Revenue per category, across all customers: every shard is asked and the answers are merged.',
      note: 'No joins and no transactions across shards.',
    },
    {
      label: '3. One big customer',
      cols: shardCols({ h: 100, tone: 'accent', top: `${fmt(CASE.bigCustomer)} orders from one customer` }, { h: 40 }, { h: 44 }),
      say: 'Splitting by customer spreads the rows unevenly. One shard takes most of the load.',
    },
  ],
});

export const ch6 = [
  {
    chapter: 6, title: 'Scaling',
    slides: [
      {
        title: 'Five steps, cheapest first',
        term: 'Scaling up and scaling out',
        define: 'Vertical scaling (up): a bigger server. Horizontal scaling (out): more servers, as replicas or shards.',
        text: 'Take the next step only when the one below is used up. Each step adds something to run and pay for.',
        viz: STAIRS,
        notes: 'The counter now reads one billion rows. Press 1 to 5 to walk up the stairs, or click the buttons. Step one was Act 1: it is done, and it was the cheapest. Step two, a bigger server, is a real answer and often the right one: say so, then move on. Every step above it adds machines, and each machine is one more thing to run and pay for. The heights are drawn to show the order; they are not measured. Optional chat prompt: which step is your current system on? Database side only today: BW-06 covers caching, stateless services and scaling services.',
      },
    ],
  },
  {
    chapter: 6, title: 'Partitioning',
    slides: [
      {
        title: 'Partition: one table, many drawers',
        term: 'Table partitioning',
        define: 'One table stored as several pieces, split by a key such as the month. A query that filters on the key touches only the matching pieces (partition elimination), and a whole piece can be archived or dropped at once.',
        text: `${c('Orders')} is split by month. To the application it is still one table.`,
        viz: DRAWERS,
        notes: 'Three views: press 1, 2, 3. First, a query with no date in it: the database has to open every drawer. Second, the same query with a date range: one drawer. The date filter is what lets the database leave the others shut, so the queries must carry one, written as a range the way chapter 4 showed. Third, removing a whole drawer is a quick change to the table’s bookkeeping. Deleting a hundred million rows is one long job that holds locks, and chapter 3 showed what a long change does to every reader.',
      },
      {
        title: 'Sixth suspect: nothing was archived',
        term: 'Data retention and archiving',
        define: 'A retention rule says how long data stays in the live table. Archiving moves older rows elsewhere, so the live table stops growing.',
        text: 'Every order ever placed is still in the live table. The table can only grow.',
        board: { turned: 6, fresh: 1 },
        notes: `The verdict is motive. Growth alone does not slow a well-indexed query, but it is what made every other suspect visible: the scan, the ${CASE.statements} statements, the deep pages. If someone asks about the archive job from chapter 3: it only marks old orders, it never moves them out. All six cards are now turned. The case is closed in chapter 8.`,
      },
    ],
  },
  {
    chapter: 6, title: 'Replication',
    slides: [
      {
        title: 'A replica is a copy that takes the reads',
        term: 'Read replica',
        define: 'A copy of the database kept up to date by replaying the transaction log of the primary. It serves reads only.',
        text: 'Partitioned or not, every read and write still lands on one machine: the primary. A replica is a second machine holding a copy.',
        refs: ['BW-04'],
        viz: replica(0),
        notes: 'Partitioning made the table manageable and added no capacity. The database that takes the writes is called the primary. Read the picture left to right: each order appears on the primary, and a moment later on the replica. The log is the one from the ACID slide in chapter 3: the primary writes every change there first, and the replica replays it. The app gets a second, read-only connection string, often through the read-only DbContext from chapter 5. This is the BW-04 split again: commands to the primary, queries to a replica.',
      },
      {
        title: 'The catch is lag',
        term: 'Lag: eventual consistency',
        define: 'A replica runs slightly behind the primary: replication lag. Asynchronous replication is fast but can lose the last seconds in a failover. Synchronous replication loses nothing and slows every write. Reads that may be slightly old are called eventually consistent.',
        text: 'A user saves a new address. The next page reads the replica, and the old address appears.',
        points: [
          'Read your own writes from the primary.',
          'Update the screen from the save response, without fetching again.',
        ],
        viz: replica(1),
        notes: 'That bug report arrives at the frontend team, so the two remedies on screen are for them. Follow the dashed line: the user saves, the primary has the new address at once, the replica gets it a moment later. A page that loads in between reads the replica and shows the old one. Nothing is broken. It is the price of reading from a copy, and it has a name: eventual consistency.',
      },
      {
        title: 'A replica can take over',
        term: 'Failover: high availability',
        define: 'Failover: when the primary fails, a replica is promoted to take its place. Keeping a database available this way is called high availability.',
        text: 'If the primary dies, a replica is promoted. Azure SQL does this for us. On SQL Server it is set up as an availability group.',
        viz: replica(2),
        notes: 'The second job has nothing to do with speed. A replica that is already running and nearly up to date takes over, and the app’s traffic follows it. The bracket shows what the lag costs here: writes the replica had not copied yet are gone. A replica that confirms each write before the user sees "saved" loses nothing, but slows every write. One that catches up afterwards is fast, and can lose the last few seconds. On Azure SQL the platform does the promotion. On SQL Server we set it up ourselves as an availability group. Chapter 8 comes back to this: a replica is not a backup.',
      },
      {
        title: 'There is no write replica',
        term: 'Single primary',
        define: 'In primary-replica replication only the primary accepts writes. Replicas add read capacity and availability, never write capacity.',
        text: 'More replicas, more places to read from. The writes still queue at one door.',
        viz: CAPACITY,
        notes: 'Press 1, 2, 3: one, two, four replicas. The top bar grows, the bottom bar never moves. When writes are the limit, replicas do not help, and that needs the last step.',
      },
    ],
  },
  {
    chapter: 6, title: 'Sharding',
    slides: [
      {
        title: 'Shard: split the rows by a key',
        term: 'Sharding',
        define: 'Also called horizontal partitioning across servers. The rows are split over several independent databases by a shard key. This is the step that adds write capacity.',
        text: 'Several databases, each holding some customers’ rows. A router in front sends each request to the right one.',
        viz: shards(0),
        notes: 'Each column is a separate database, and its height is the rows it holds. Each one is smaller, and writes spread out: this is the step that adds write capacity, which replicas could not. The key here is the customer; a tenant is another common choice. A public example: Notion split PostgreSQL by workspace, as described in its 2021 engineering post.',
      },
      {
        title: 'Some questions must ask every shard',
        term: 'Cross-shard query',
        define: 'A query that is not limited to one shard key goes to every shard and the results are merged (scatter and gather). There are no joins and no transactions across shards.',
        text: 'A question about one customer is as fast as before. A question across all customers goes to each shard.',
        viz: shards(1),
        notes: 'Revenue per category waits for the slowest shard and then for the merge. The all or nothing of chapter 3 holds inside one shard only.',
      },
      {
        title: 'One big customer makes a shard hot',
        term: 'Shard key and hot shard',
        define: 'The shard key decides where each row lives. Uneven values put most of the load on one shard: a hot shard. Changing the key later means moving the data.',
        text: 'Moving data between shards later is painful, so the key is the least reversible decision in this chapter.',
        aside: 'A shard key is like a house’s foundation: easy to choose, very hard to change once people live upstairs.',
        viz: shards(2),
        notes: `The clue from chapter 1 comes back: one customer holds ${fmt(CASE.bigCustomer)} orders, so splitting by customer spreads the rows unevenly. The costs together: questions that ask every shard, no joins or transactions across shards, painful moves, hot shards. That is why this is the last step. The joke is optional.`,
      },
    ],
  },
  {
    chapter: 6, title: 'Sharding, built in',
    slides: [
      {
        title: 'Some databases shard for you',
        term: 'Distributed database',
        define: 'A database that spreads data over many machines by a key, as a built-in feature. Many of them trade strict consistency for availability: two nodes may briefly disagree.',
        skip: true,
        text: 'MongoDB and Cassandra spread data across machines by a key, as a built-in feature.',
        points: [
          'Cassandra: every node accepts writes, so there is no single primary to lose.',
          'The price: two nodes can briefly disagree.',
          'Caching, queues and scaling services: BW-06.',
        ],
        refs: ['BW-06'],
        notes: 'This is one of the main reasons to choose them, and it leads into chapter 7. Cassandra has no primary at all: any node takes a write and passes it on, so for a moment two nodes can give different answers. Today was the database side of scaling. BW-06 picks up the rest: caching, queues and scaling the services.',
      },
      {
        kind: 'checkpoint', title: 'Every step has a price',
        know: 'The steps: partition, replicate, shard, and what each one costs.',
        board: { turned: 6 },
        notes: 'Six of six suspects are turned. For the roles, if there is time. Frontend: design for lag after a save. DevOps: know which step each system you run is on. Bridge: some questions do not fit a relational database at any size. Planned clock: 2:02.',
      },
    ],
  },
];
