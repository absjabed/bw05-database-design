// Chapter 8. How this shows up in your job (10 minutes).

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
        text: 'Full, differential and transaction log backups together make it possible.',
        figure: { value: '14:32', label: 'one minute before the bad DELETE' },
        notes: 'The transaction log again: the same log that made a commit durable in chapter 3. This is point-in-time restore. Azure SQL takes these backups automatically and keeps them for days to weeks. On SQL Server we schedule them ourselves. A restore usually creates a new database beside the damaged one; the application is then pointed at it, or the lost rows are copied back.',
      },
      {
        title: 'Two numbers to know for every system',
        term: 'RPO and RTO',
        define: 'Recovery point objective: how much recent data may be lost. Recovery time objective: how long recovery may take.',
        text: 'Every database and every extra store needs its own answers.',
        table: {
          rows: [
            ['RPO', 'How much data may be lost? “The last five minutes.”'],
            ['RTO', 'How long until it is back? “Within one hour.”'],
            ['Azure SQL', 'Backups are automatic, kept for days to weeks'],
            ['SQL Server', 'We schedule them, and we watch that they ran'],
          ],
        },
        notes: 'RPO is recovery point objective, RTO is recovery time objective. If nobody can state them for a system, that is the finding. Redis, MongoDB, Cassandra and the search index each have a different answer.',
      },
      {
        kind: 'statement', title: 'A replica is not a backup',
        term: 'Replica versus backup',
        define: 'A replica copies every change within seconds, mistakes included. A backup keeps an older state to return to.',
        text: 'A replica protects against losing a server. A backup protects against a bad DELETE, which a replica copies within seconds. Both are needed.',
        notes: 'This is the most common confusion in the whole subject. Say it twice.',
      },
      {
        kind: 'statement', title: 'A backup never restored is a hope',
        text: 'Schedule restore drills, and time them: that is your real RTO.',
        aside: 'There are two kinds of teams: those who test their restores, and those who have not lost data yet.',
        notes: 'The joke is optional. The point is not: a restore that has never been tried usually fails on something small, such as a missing permission or a full disk.',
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
        notes: 'Planned clock: 2:24. The remaining minutes are for questions.',
      },
      {
        kind: 'statement', title: 'Questions',
        text: 'The demo database stays up: ask for any query, plan or lock you want to see.',
        notes: 'Spare time. Extra demo scripts ready to run: X5 blocking with three windows, X6 row version, X7 deadlock, X8 Query Store.',
      },
    ],
  },
];
