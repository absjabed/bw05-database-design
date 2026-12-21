// Chapter 6. When data outgrows one server (10 minutes, 1B rows).

import { CASE, fmt, diagram } from './case.js';

// One arrow. 'off' draws it dashed (a path not in use), false leaves it still,
// anything else is its flow.
const wire = (from, to, flow = true) => ({ from, to, flow: flow === 'off' ? false : flow, dashed: flow === 'off' });

// ---------- Picture 1: one database growing ----------
// The app stands at the top, the primary below it on the left, the first
// replica on the right, and the log runs between those two. The second replica
// arrives last, at the bottom. It never carries a tag: the app stands directly
// up-screen of it.
const app = (o = {}) => ({ x: -1.25, y: -1.25, title: 'App', sub: 'Orders API', tone: 'a', ...o });
const primary = (o = {}) => ({ x: -1.25, y: 1.25, title: 'Primary', sub: 'SQL Server', tone: 'd', ...o });
const replica1 = (o = {}) => ({ x: 1.25, y: -1.25, title: 'Replica 1', sub: 'read-only copy', tone: 'b', ...o });
const replica2 = (o = {}) => ({ x: 1.25, y: 1.25, title: 'Replica 2', sub: 'read-only copy', tone: 'b', ...o });
const writes = (flow) => ({ writes: wire('app', 'primary', flow) });
const reads = (flow) => ({ reads: wire('app', 'replica1', flow) });
const log1 = (flow) => ({ log1: wire('primary', 'replica1', flow) });
const log2 = { log2: wire('primary', 'replica2') };

// ---------- Picture 2: sharding ----------
// App, router and shard B stand on one line, shards A and C on either side.
// Only the router and shard A carry tags: B and C each have a box up-screen.
const client = (o = {}) => ({ x: -2.5, y: 0, title: 'App', sub: 'Orders API', tone: 'a', ...o });
const router = (o = {}) => ({ x: 0, y: 0, title: 'Router', sub: 'picks a shard', tone: 'c', ...o });
const shardA = (o = {}) => ({ x: 0, y: -2.5, title: 'Shard A', sub: 'customers A to H', tone: 'd', ...o });
const shardB = (o = {}) => ({ x: 2.5, y: 0, title: 'Shard B', sub: 'customers I to P', tone: 'd', ...o });
const shardC = (o = {}) => ({ x: 0, y: 2.5, title: 'Shard C', sub: 'customers Q to Z', tone: 'd', ...o });
const routes = (a, b, c) => ({ ask: wire('client', 'router'), toA: wire('router', 'shardA', a), toB: wire('router', 'shardB', b), toC: wire('router', 'shardC', c) });

export const ch6 = [
  {
    chapter: 6, title: 'Scaling',
    slides: [
      {
        title: 'Scale by climbing one rung at a time',
        term: 'Scaling up and scaling out',
        define: 'Vertical scaling (up): a bigger server. Horizontal scaling (out): more servers, as replicas or shards.',
        text: 'Climb only when the rung below is exhausted. Each rung adds running cost.',
        table: {
          rows: [
            ['1. Fix queries and indexes', 'No new hardware. Always the first rung.'],
            ['2. Bigger server', 'More memory and CPU. Buys time, has a ceiling.'],
            ['3. Archive and partition', 'Less data in the way. Still one server.'],
            ['4. Read replicas', 'Copies that take the reads.'],
            ['5. Shard', 'Several databases, each with part of the rows.'],
          ],
          hl: 0,
        },
        notes: 'The counter now reads one billion rows. Rung one was Act 1: it is done, and it was the cheapest. Rung two, a bigger server, is a real answer and often the right one: say so, then move on. Every rung above it adds machines, and each machine is one more thing to run and pay for. Optional chat prompt: which rung is your current system on? Database side only today: BW-06 covers caching, stateless services and scaling services.',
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
        text: 'Split <code>Orders</code> by month. A query with a date filter opens one drawer.',
        points: [
          'An old drawer is archived or dropped in an instant.',
          'Compare that with deleting a hundred million rows.',
        ],
        notes: 'To the application it is still one table. The date filter is what lets the database leave the other drawers shut, so the queries must carry one. Removing a whole drawer is a quick change to the table’s bookkeeping. Deleting a hundred million rows is one long job that holds locks, and chapter 3 showed what a long change does to every reader.',
      },
      {
        title: 'Sixth suspect: nothing was archived',
        term: 'Data retention and archiving',
        define: 'A retention rule says how long data stays in the live table. Archiving moves older rows elsewhere, so the live table stops growing.',
        text: 'Every order ever placed is still in the live table. The table can only grow.',
        board: { turned: 6, fresh: 1 },
        notes: 'Motive, not culprit. Growth alone does not slow a well-indexed query, but it is what made every other suspect visible: the scan, the 51 statements, the deep pages. If someone asks about the archive job from chapter 3: it only marks old orders, it never moves them out. All six cards are now turned. The case is closed in chapter 8.',
      },
    ],
  },
  {
    chapter: 6, title: 'Replication',
    createScene: diagram('An app writing to one primary database and reading from replicas that copy it'),
    slides: [
      {
        title: 'Partitioned, and still one server',
        text: 'Every read and every write still lands on one machine: the primary. The next rung adds machines.',
        state: { nodes: { app: app(), primary: primary({ cls: 'is-active', tag: 'split by month', tagTone: 'accent' }) }, links: { ...writes() } },
        notes: 'Partitioning made the table manageable. It added no capacity. Every write goes to one database, and that database is called the primary. Rungs four and five are about adding machines beside it.',
      },
      {
        title: 'Job one: a replica takes the reads',
        term: 'Read replica',
        define: 'A copy of the database kept up to date by replaying the transaction log of the primary. It serves reads only.',
        text: 'A replica is a copy that replays the primary’s transaction log. Lists and reports read from it.',
        refs: ['BW-04'],
        state: { nodes: { app: app(), primary: primary({ tag: 'writes' }), replica1: replica1({ cls: 'is-active', tag: 'reads', tagTone: 'accent' }) }, links: { ...writes(), ...reads(), ...log1() } },
        notes: 'The log is the one from the ACID slide in chapter 3: the primary writes every change there first, and the replica replays it. The app gets a second, read-only connection string, often through the read-only DbContext from chapter 5. This is the BW-04 split again: commands to the primary, queries to a replica.',
      },
      {
        title: 'Job two: a replica takes over',
        term: 'Failover: high availability',
        define: 'Failover: when the primary fails, a replica is promoted to take its place. Keeping a database available this way is called high availability.',
        text: 'If the primary dies, a replica is promoted. Azure SQL does this for us. On SQL Server it is an availability group.',
        state: { nodes: { app: app(), primary: primary({ cls: 'is-out', tag: 'down' }), replica1: replica1({ cls: 'is-active', tag: 'promoted', tagTone: 'accent' }) }, links: { ...writes('off'), ...reads(), ...log1('off') } },
        notes: 'The second job has nothing to do with speed. A replica that is already running and nearly up to date takes over, and the app’s traffic follows it. On Azure SQL the platform does the promotion. On SQL Server we set it up ourselves as an availability group. Chapter 8 comes back to this: a replica is not a backup.',
      },
      {
        title: 'The catch is lag',
        term: 'Lag: eventual consistency',
        define: 'A replica runs slightly behind the primary: replication lag. Asynchronous replication is fast but can lose the last seconds in a failover. Synchronous replication loses nothing and slows every write. Reads that may be slightly old are called eventually consistent.',
        text: 'A user saves, the next page reads the replica, and the old value appears.',
        points: [
          'Read your own writes from the primary.',
          'Update the UI from the response, not a re-fetch.',
          'A failover can lose the same few seconds.',
        ],
        caveat: 'The 2 seconds is an illustration, not a measurement.',
        state: { nodes: { app: app(), primary: primary({ tag: 'new value' }), replica1: replica1({ cls: 'is-active', tag: '2 s behind', tagTone: 'accent' }) }, links: { ...writes(), ...reads('back'), ...log1() } },
        notes: 'The picture is back to normal running. That bug report arrives at the frontend team, so the two remedies on screen are for them. The same lag decides what a failover loses. A replica that confirms each write before the user sees "saved" loses nothing, but slows every write. One that catches up afterwards is fast, but can lose the last few seconds. The 2 seconds on screen is an illustration, not a measurement.',
      },
      {
        title: 'There is no write replica',
        term: 'Single primary',
        define: 'In primary-replica replication only the primary accepts writes. Replicas add read capacity and availability, never write capacity.',
        text: 'More replicas add read capacity, never write capacity. Every write still goes through the one primary.',
        state: { nodes: { app: app(), primary: primary({ cls: 'is-active', tag: 'every write', tagTone: 'accent' }), replica1: replica1({ tag: 'reads only' }), replica2: replica2() }, links: { ...writes('rush'), ...reads(), ...log1(), ...log2 } },
        notes: 'A second replica arrives. It is one more copy and one more place to read from. The writes still queue at one door. When writes are the limit, replicas do not help: that needs the last rung.',
      },
    ],
  },
  {
    chapter: 6, title: 'Sharding',
    createScene: diagram('An app asking a router, which sends each request to one of three shard databases'),
    slides: [
      {
        title: 'Shard: split the rows by a key',
        term: 'Sharding',
        define: 'Also called horizontal partitioning across servers. The rows are split over several independent databases by a shard key. This is the step that adds write capacity.',
        text: 'Several databases, each holding some customers’ rows. One customer’s request goes to one shard.',
        state: { nodes: { client: client(), router: router({ cls: 'is-active', tag: 'key: customer', tagTone: 'accent' }), shardA: shardA(), shardB: shardB(), shardC: shardC() }, links: routes(false, true, false) },
        notes: 'Each database is smaller, and writes spread out: this is the rung that adds write capacity, which replicas could not. The key is, for example, the customer or the tenant. Two public examples: Notion split PostgreSQL by workspace (its 2021 engineering post, checked), and Instagram split it by user (its 2012 post; the page did not load when checked, so say it as "as they described it").',
      },
      {
        title: 'Some questions must ask every shard',
        term: 'Cross-shard query',
        define: 'A query that is not limited to one shard key goes to every shard and the results are merged (scatter and gather). There are no joins and no transactions across shards.',
        text: 'A question across all customers goes to each shard and is merged. No joins and no transactions across shards.',
        state: { nodes: { client: client(), router: router({ cls: 'is-active', tag: 'asks every shard', tagTone: 'accent' }), shardA: shardA(), shardB: shardB(), shardC: shardC() }, links: routes(true, true, true) },
        notes: 'A question about one customer is as fast as before. A question across customers, such as revenue per category, waits for the slowest shard and then for the merge. The all or nothing of chapter 3 holds inside one shard only.',
      },
      {
        title: 'One big customer makes a shard hot',
        term: 'Shard key and hot shard',
        define: 'The shard key decides where each row lives. Uneven values put most of the load on one shard: a hot shard. Changing the key later means moving the data.',
        text: `The customer with ${fmt(CASE.bigCustomer)} orders lands on one shard. Moving data between shards later is painful, so the key is the least reversible decision.`,
        aside: 'A shard key is like a house’s foundation: easy to choose, very hard to change once people live upstairs.',
        state: { nodes: { client: client(), router: router({ tag: 'by customer' }), shardA: shardA({ cls: 'is-active', tag: `${fmt(CASE.bigCustomer)} orders`, tagTone: 'accent' }), shardB: shardB(), shardC: shardC() }, links: routes('rush', true, true) },
        notes: 'The clue from chapter 1 comes back: one customer holds 180,000 orders, so splitting by customer spreads the rows unevenly. The costs together: questions that ask every shard, no joins or transactions across shards, painful moves, hot shards. That is why this is the top rung. The joke is optional.',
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
          'Cassandra: every node accepts writes. No single primary to lose.',
          'The price: two nodes can briefly disagree.',
          'Caching, queues and scaling services: BW-06.',
        ],
        refs: ['BW-06'],
        notes: 'These are main reasons to choose them, and that leads into chapter 7. Cassandra has no primary at all: any node takes a write and passes it on, so for a moment two nodes can give different answers. Today was the database side of scaling. BW-06 picks up the rest: caching, queues and scaling the services.',
      },
      {
        kind: 'checkpoint', title: 'Every rung has a price',
        know: 'The ladder: partition, replicate, shard, and what each rung costs.',
        board: { turned: 6 },
        notes: 'Six of six suspects are turned. For the roles, if there is time. Frontend: design for lag after a save. DevOps: know which rung each system you run is on. Bridge: some questions do not fit a relational database at any size. Planned clock: 1:56.',
      },
    ],
  },
];
