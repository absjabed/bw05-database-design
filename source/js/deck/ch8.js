// Chapter 8. How this shows up in your job (9 minutes, planned without
// "Where to go next", which is marked skip if late).
//
// Backup and restore are drawn on timelines: what is kept, how a restore is put
// together, and what the two recovery numbers measure.

const seg = (from, to, text, tone) => ({ from, to, text, tone });

// ---------- A week of backups, and a restore put together from them ----------
const DAYS = [{ at: 6, text: 'Sunday' }, { at: 30, text: 'Monday' }, { at: 54, text: 'Tuesday' }, { at: 78, text: 'Wednesday' }];
const RESTORE = {
  kind: 'lanes', ticks: DAYS,
  label: 'A week on a timeline: one full backup on Sunday, a differential each night, log backups all day, and a bad DELETE on Wednesday at 14:33. The restore uses the full backup, the last differential and the log up to 14:32.',
  views: [
    {
      label: '1. What is kept',
      lanes: [
        { label: 'Full backup', sub: 'everything', dots: [{ at: 6, text: 'full' }] },
        { label: 'Differential', sub: 'changes since the full', dots: [30, 54, 78].map((x) => ({ at: x, text: 'diff' })) },
        { label: 'Log backups', sub: 'every change, in order', segs: [seg(6, 100, '', 'ticks')] },
        { label: 'Orders', segs: [seg(0, 88, 'orders, growing'), seg(88, 100, 'deleted', 'bad')] },
      ],
      marks: [{ at: 88, text: 'bad DELETE, 14:33', align: 'right' }],
      say: 'Three kinds of backup, taken on a schedule, long before anything goes wrong.',
    },
    {
      label: '2. The restore',
      lanes: [
        { label: 'Full backup', sub: 'everything', dots: [{ at: 6, text: '1. full', tone: 'accent' }] },
        { label: 'Differential', sub: 'changes since the full', dots: [{ at: 30, text: 'diff', tone: 'dim' }, { at: 54, text: 'diff', tone: 'dim' }, { at: 78, text: '2. last diff', tone: 'accent' }] },
        { label: 'Log backups', sub: 'every change, in order', segs: [seg(6, 78, '', 'ticks'), seg(78, 86, '', 'ticks is-on')] },
        { label: 'Orders', segs: [seg(0, 86, 'restored up to here', 'soft'), seg(88, 100, 'deleted', 'bad')] },
      ],
      marks: [{ at: 86, text: '3. log replayed to 14:32', align: 'right' }],
      say: 'The last full backup, then the last differential, then the log replayed to one minute before the DELETE.',
    },
  ],
};

// ---------- The two recovery numbers ----------
const recovery = (earlier, last, text) => ({
  lanes: [
    { label: 'Backups', dots: [...earlier.map((x) => ({ at: x, text: earlier.length > 1 ? '' : 'backup', tone: 'dim' })), { at: last, text: earlier.length > 1 ? 'last' : 'last backup', tone: 'soft' }] },
    { label: 'Database', segs: [seg(0, 54, 'running'), seg(54, 80, 'down', 'bad'), seg(80, 100, 'running again')] },
  ],
  marks: [{ at: 54, text: 'failure' }],
  spans: [{ from: last, to: 54, text: 'RPO: data lost', side: 'left' }, { from: 54, to: 80, text: 'RTO: time down' }],
  say: text,
});
const RPO_RTO = {
  kind: 'lanes',
  label: 'A failure on a timeline. The time from the last backup to the failure is the data lost, the RPO. The time from the failure until the database runs again is the RTO.',
  note: 'Each system gets its own two numbers. If nobody can state them, that is the finding.',
  views: [
    { label: 'A backup every night', ...recovery([6], 30, 'RPO: how much recent data may be lost. RTO: how long until the system is back.') },
    { label: 'A log backup every 15 minutes', ...recovery([9, 16, 23, 30, 37, 44], 51, 'More frequent backups shrink the RPO. The RTO shrinks only when the restore has been practised.') },
  ],
};

// ---------- A replica copies the mistake, a backup does not ----------
const lost = { t: 'deleted', tone: 'bad' };
const REPLICA_OR_BACKUP = {
  kind: 'cells', text: true,
  label: 'After a bad DELETE at 14:33 the primary and the replica have both lost the rows. The backup still holds them as they were at 14:32.',
  head: ['14:32', '14:33, bad DELETE', '14:34'],
  side: ['Primary', 'Replica', 'Backup'],
  rows: [
    ['orders', lost, lost],
    ['orders', { t: 'deleted', sub: 'a second later', tone: 'bad' }, lost],
    [{ t: 'orders', sub: 'as of 14:32' }, { t: 'orders', sub: 'as of 14:32' }, { t: 'orders', sub: 'as of 14:32', tone: 'hit' }],
  ],
  say: 'The replica copies the mistake within seconds. The backup still holds the minute before it.',
};

export const ch8 = [
  {
    chapter: 8, title: 'Case closed',
    slides: [
      {
        title: 'Case closed',
        text: 'Nothing was deployed. The data grew, and five quiet habits grew with it.',
        board: { turned: 6 },
        notes: 'Read the six verdicts once, left to right. One culprit, four partners in crime, one motive. Ask who had the missing index as prime suspect at the start.',
      },
      {
        title: 'Why an API slows down as data grows',
        text: 'Five questions for any incident, and for any pull request.',
        table: {
          rows: [
            ['1 · Statements', 'How many queries does one request run?'],
            ['2 · Access', 'Scan or seek?'],
            ['3 · Volume', 'How many rows and columns are fetched, compared with what the screen shows?'],
            ['4 · Waiting', 'Is it waiting on a lock?'],
            ['5 · Growth', 'How large is the table, and does anything stop it growing?'],
          ],
        },
        notes: 'The seven-step routine from chapter 4, boiled down to what a frontend or DevOps engineer can ask without opening SSMS. Each question maps to a suspect. The release side is already covered: chapter 5 ended with the migration step, add first remove later, and roll the database forward. What is left for DevOps is the question behind the fourth failure of that chapter: data was destroyed. That is the next slide.',
      },
    ],
  },
  {
    chapter: 8, title: 'Backup and restore',
    slides: [
      {
        title: 'Restore to a chosen minute',
        term: 'Point-in-time restore',
        define: 'Bringing a database back to its state at a chosen moment: the last full backup, then the last differential, then log backups replayed up to that minute.',
        text: 'Someone runs a bad DELETE on Wednesday at 14:33. The database can be brought back as it was at 14:32.',
        viz: RESTORE,
        notes: 'First view: what is taken, all week, before anything goes wrong. A full backup is everything. A differential is what changed since the full one. The striped lane is the transaction log again, the same log that made a commit durable in chapter 3, backed up every few minutes. Press 2 for the restore: three pieces, in order, stopping one minute before the DELETE. Azure SQL takes these backups automatically and keeps them for days to weeks. On SQL Server we schedule them ourselves. A restore usually creates a new database beside the damaged one; the application is then pointed at it, or the lost rows are copied back. The weekly schedule on screen is an example.',
      },
      {
        title: 'Two numbers to know for every system',
        term: 'RPO and RTO',
        define: 'Recovery point objective: how much recent data may be lost. Recovery time objective: how long recovery may take.',
        text: 'Every database and every extra store needs its own answers.',
        points: [
          'Azure SQL: backups are automatic, kept for days to weeks.',
          'SQL Server: we schedule them, and we watch that they ran.',
        ],
        viz: RPO_RTO,
        notes: 'RPO is recovery point objective: "we may lose the last five minutes". RTO is recovery time objective: "we are back within one hour". The left bracket is the RPO, the right one the RTO. Press 2: with a log backup every 15 minutes the left bracket almost disappears, and the right one has not moved, because restoring takes as long as it takes. Redis, MongoDB, Cassandra and the search index each have a different answer.',
      },
      {
        title: 'A replica is not a backup',
        term: 'Replica versus backup',
        define: 'A replica copies every change within seconds, mistakes included. A backup keeps an older state to return to.',
        text: 'A replica protects against losing a server. A backup protects against a bad DELETE. Both are needed.',
        viz: REPLICA_OR_BACKUP,
        notes: 'This is the most common confusion in the whole subject. Say it twice. Read the grid by column: at 14:32 all three hold the orders. At 14:33 the DELETE runs on the primary, and the replica faithfully copies it a second later. Only the bottom row still has the rows.',
      },
      {
        kind: 'statement', title: 'A backup never restored is a hope',
        text: 'Schedule restore drills, and time them: that is your real RTO.',
        aside: 'There are two kinds of teams: those who test their restores, and those who have not lost data yet.',
        notes: 'The joke is optional. The advice stands either way: a restore that has never been tried usually fails on something small, such as a missing permission or a full disk.',
      },
    ],
  },
  {
    chapter: 8, title: 'Take away',
    slides: [
      {
        title: 'Four things each to take back',
        table: {
          head: ['Frontend', 'DevOps'],
          rows: [
            ['Page everything', 'Run the routine before scaling up'],
            ['Handle <code>409</code>', 'Find the head blocker before restarting'],
            ['Expect lag after a save', 'Own the migration step'],
            ['One call, not fifty', 'Test a restore'],
          ],
        },
        notes: 'Leave this up for a moment. Ask each person to pick one line and type it in chat.',
        vote: 'Which one will you check first?',
      },
      {
        title: 'Where to go next',
        skip: true,
        table: {
          rows: [
            ['Field guide', 'Debugging commands and expert tips for every database we run.'],
            ['Videos', '“Primary Key vs Secondary Key” and “backend leaking Postgres database connections”'],
            ['Practice', 'SQL Noir and SQL Murder Mystery: detective cases solved with queries'],
            ['Next session', 'BW-06, Architecture Design: caching, queues and scaling the services around this data'],
          ],
        },
        notes: 'Say when and where the field guide will be shared. It also holds the three topics cut for time: isolation levels, SQL Server against PostgreSQL, and covering indexes.',
      },
      {
        kind: 'checkpoint', title: 'The full map',
        know: 'The case is closed. You can read a database design and explain why a query is slow.',
        nextLabel: 'Next session',
        next: 'BW-06: how the services around this data fit together.',
        notes: 'Planned clock: 2:30, the hard stop. This chapter is planned at 9 minutes, without "Where to go next". No minutes are spare: leave out slides marked skip if late to make room for questions.',
      },
      {
        kind: 'statement', title: 'Questions',
        text: 'The demo database stays up: ask for any query, plan or lock you want to see.',
        notes: 'Spare time. Extra demo scripts ready to run: X5 blocking with three windows, X6 row version, X7 deadlock, X8 Query Store.',
      },
    ],
  },
];
