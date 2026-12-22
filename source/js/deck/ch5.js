// Chapter 5. From code to database: EF Core and migrations (21 minutes, planned without
// "Two contexts, two transactions" and "Other stacks, the same decisions", which are
// both marked skip if late; 10M rows).
//
// One change is followed through the whole chapter: the index that Act 1 found
// missing. The pictures are a timeline of its release, a grid of which database
// has run which migration, and bars for what a query sends to the app.

import { CASE } from './case.js';

const c = (s) => `<code>${s}</code>`;

// ---------- The release, as a timeline ----------
// Three lanes: the database, the app version that is running, and the new one.
// Time runs left to right. The same axis serves the release and its failures.
const TICKS = [{ at: 10, text: 'Build' }, { at: 34, text: 'Migrate' }, { at: 58, text: 'Deploy' }, { at: 84, text: 'Version 1 stopped' }];
const lane = (label, segs) => ({ label, segs });
const seg = (from, to, text, tone) => ({ from, to, text, tone });
const SERVING = lane('App version 1', [seg(0, 100, 'serving customers')]);

const release = (at) => ({
  kind: 'lanes', at, ticks: TICKS,
  label: 'A release over time. The database changes first, version 2 of the app arrives after it, and for a while both versions use the same database.',
  views: [
    {
      label: '1. Migrate',
      lanes: [
        lane('Database', [seg(0, 34, 'no index', 'dim'), seg(34, 100, 'index on CustomerId', 'accent')]),
        SERVING,
        lane('App version 2', [seg(58, 100, 'not deployed yet', 'ghost')]),
      ],
      marks: [{ at: 34, text: 'runs once, as its own account' }],
      say: 'The migration account may change tables. The login the app runs under may only read and write rows.',
    },
    {
      label: '2. Deploy',
      lanes: [
        lane('Database', [seg(0, 34, 'no index', 'dim'), seg(34, 100, 'index on CustomerId')]),
        SERVING,
        lane('App version 2', [seg(58, 100, 'version 2', 'accent')]),
      ],
      marks: [{ at: 58, text: 'deployed after the schema' }],
      say: 'If the script fails, the release stops there and version 1 carries on.',
    },
    {
      label: '3. Overlap',
      lanes: [
        lane('Database', [seg(0, 34, 'no index', 'dim'), seg(34, 100, 'one schema, used by both versions', 'accent')]),
        lane('App version 1', [seg(0, 84, 'serving customers')]),
        lane('App version 2', [seg(58, 100, 'version 2')]),
      ],
      spans: [{ from: 58, to: 84, text: 'both versions live' }],
      say: 'Every schema change has to leave version 1 working.',
    },
  ],
});

const FAILURES = {
  kind: 'lanes', ticks: TICKS,
  label: 'The same release timeline with four different failures, and what is done about each.',
  views: [
    {
      label: 'Migration failed',
      lanes: [lane('Database', [seg(0, 100, 'old schema, unchanged')]), SERVING, lane('App version 2', [seg(58, 100, 'not deployed', 'ghost')])],
      marks: [{ at: 34, text: 'migration fails half way' }],
      say: 'It rolls back by itself. Fix the script and run it again.',
    },
    {
      label: 'New app is faulty',
      lanes: [
        lane('Database', [seg(0, 34, 'old', 'dim'), seg(34, 100, 'new schema')]),
        lane('App version 1', [seg(0, 100, 'keeps serving, now on the new schema', 'accent')]),
        lane('App version 2', [seg(58, 74, 'faulty', 'bad')]),
      ],
      marks: [{ at: 74, text: 'app rolled back' }],
      say: 'Roll back the app only. Version 1 has to run on the new schema.',
    },
    {
      label: 'Migration was wrong',
      lanes: [
        lane('Database', [seg(0, 34, 'old', 'dim'), seg(34, 74, 'wrong change', 'bad'), seg(74, 100, 'fixed by 004', 'accent')]),
        SERVING,
        lane('App version 2', [seg(58, 100, 'version 2')]),
      ],
      marks: [{ at: 74, text: 'roll forward' }],
      say: 'Ship a new migration that corrects the first one.',
    },
    {
      label: 'Data was destroyed',
      lanes: [
        lane('Database', [seg(0, 60, 'orders'), seg(60, 74, 'deleted', 'bad'), seg(74, 100, 'restored to 14:32', 'accent')]),
        SERVING,
        lane('App version 2', [seg(58, 100, 'version 2')]),
      ],
      marks: [{ at: 74, text: 'restore' }],
      say: 'Restore to a point in time. Everything written after that minute is lost.',
    },
  ],
};

// ---------- Which database has run which migration ----------
const done = { t: 'applied', tone: 'soft' };
const MIGRATIONS = {
  kind: 'cells', text: true, title: 'The history table of each database',
  label: 'Three migration files and three databases. The laptop and the test database have run all three; production has run two.',
  head: [c('001_InitialCreate'), c('002_AddOrderStatus'), c('003_AddOrdersCustomerIndex')],
  side: ['Developer laptop', 'Test', 'Production'],
  views: [
    {
      label: 'Before the release',
      rows: [[done, done, done], [done, done, done], [done, done, { t: 'not yet', tone: 'empty' }]],
      say: 'Each database records which files it has run. Production is one file behind.',
    },
    {
      label: 'After the release',
      rows: [[done, done, done], [done, done, done], [done, done, { t: 'just applied', tone: 'hit' }]],
      say: 'The release runs only what is missing: file 003, the index from Act 1.',
    },
  ],
};

// ---------- Replacing a column without breaking the running version ----------
const ok = 'works';
const RENAME = {
  kind: 'cells', text: true,
  label: 'Replacing the column Phone with Mobile. In one release the running version breaks. In three releases nothing breaks.',
  head: ['Release', `Columns in ${c('Customers')}`, 'Version still running', 'New version'],
  views: [
    {
      label: 'In one release',
      rows: [['Rename', `${c('Mobile')}`, { t: 'breaks', sub: 'it still asks for Phone', tone: 'bad' }, ok]],
      say: 'A rollback would also bring back code that asks for a column that is gone.',
    },
    {
      label: 'In three releases',
      rows: [
        ['1. Add', `${c('Phone')} and ${c('Mobile')}, still empty`, ok, ok],
        ['2. Move', `${c('Phone')} and ${c('Mobile')}, now filled`, ok, { t: ok, sub: 'reads Mobile', tone: 'soft' }],
        ['3. Remove', `${c('Mobile')}`, { t: 'no longer running', tone: 'out' }, ok],
      ],
      say: 'Each release can be rolled back by itself. Release 3 can wait for weeks.',
    },
  ],
};

// ---------- Six EF Core calls worth knowing by name ----------
// One line of code each, with what it does and when to use it. The notes say which
// slide of the session shows each problem. All six exist in EF Core 7 and later.
const tip = (label, head, sub, text, does, when) => ({ label, head: c(head), sub, code: { lang: 'cs', after: true, text }, rows: [['What it does', does], ['Use it when', when]] });
const TIPS = {
  kind: 'card', list: true,
  label: 'Six EF Core calls, each with one line of code, what it does and when to use it: see the SQL, label a query, change many rows, include two lists, hide deleted rows, survive a failover.',
  views: [
    tip('1. See the SQL', 'ToQueryString()', 'the SQL of a query, before it runs', `
var sql = db.Orders
    .Where(o => o.CustomerId == id)
    .OrderByDescending(o => o.OrderDate)
    .Take(20)
    .ToQueryString();`,
    'Returns the SQL that EF Core would send for this query, without sending it. Paste it into SSMS and read its plan.',
    'A page is slow and nobody knows which statement it sends.'),
    tip('2. Label a query', 'TagWith()', 'a comment in front of the SQL', `
var orders = await db.Orders
    .TagWith("Order history page")
    .Where(o => o.CustomerId == id)
    .ToListAsync();
// The SQL now starts with
//   -- Order history page`,
    'Puts a comment at the top of the generated SQL. A statement seen in a log, or in the list of running requests, then names the screen it came from.',
    'A statement is slow or stuck, and nobody knows which screen sent it.'),
    tip('3. Change many rows', 'ExecuteUpdateAsync()', 'one UPDATE, no rows loaded', `
await db.Orders
    .Where(o => o.OrderDate < cutoff)
    .ExecuteUpdateAsync(s => s
        .SetProperty(o => o.Status,
                     "Archived"));`,
    'Sends one UPDATE statement. No row travels to the app and nothing is tracked. It runs when the line is reached and does not wait for SaveChanges. ExecuteDeleteAsync does the same for DELETE.',
    'A job changes thousands of rows. On a big table, change them in batches so that each lock is short.'),
    tip('4. Include two lists', 'AsSplitQuery()', 'one statement per included list', `
var orders = await db.Orders
    .Include(o => o.Lines)
    .Include(o => o.Shipments)
    .AsSplitQuery()
    .ToListAsync();`,
    'Joined in one statement, an order with 5 lines and 3 shipments comes back as 15 rows. Split, EF Core sends one statement for the orders and one for each list.',
    'One query includes two lists, and the joined result repeats every row.'),
    tip('5. Hide deleted rows', 'HasQueryFilter()', 'a condition added to every query', `
modelBuilder.Entity<Product>()
    .HasQueryFilter(p => !p.IsDeleted);`,
    'Written once, in the model. EF Core adds the condition to every query on Products, so no query can forget it. IgnoreQueryFilters() switches it off for one query.',
    'Rows are soft deleted with a flag, and a query forgot the filter.'),
    tip('6. Survive a failover', 'EnableRetryOnFailure()', 'try again when the connection drops', `
options.UseSqlServer(connectionString,
    sql => sql.EnableRetryOnFailure());`,
    'A cloud database drops connections during a failover or maintenance. With this setting EF Core waits a moment and runs the command again, for errors known to be temporary.',
    'The database runs in the cloud, or has a replica that can take over.'),
  ],
};

export const ch5 = [
  {
    chapter: 5, title: 'ORM: EF Core',
    slides: [
      {
        title: 'The fix is a change to the database',
        term: 'Schema change',
        define: 'The schema is the structure of a database: its tables, columns, keys and indexes. A schema change alters that structure while the data stays where it is.',
        text: 'Act 1 ended with one missing index. Adding it changes the production database, and a database cannot be redeployed the way code is.',
        table: {
          head: ['', 'New code', 'New schema'],
          rows: [
            ['Deploy', 'Start a new copy beside the old one', 'Change the one database in place'],
            ['Meanwhile', 'Old and new copies both run', 'Every running copy uses the same tables'],
            ['Undo', 'Start the old copy again', 'The data written since then must survive'],
          ],
          hl: 2,
        },
        notes: 'Welcome back. Act 1 found the culprit and the fix: one index on Orders.CustomerId. That fix changes a production database, and the table shows why that is harder than shipping code. Read the last row slowly: code can be thrown away and replaced, data cannot. This chapter follows that one index from a developer’s laptop to production, and then asks how to undo it. The row counter stays at 10M.',
      },
      {
        title: 'EF Core turns C# into SQL',
        term: 'ORM: EF Core',
        define: 'An object-relational mapper (ORM) is a library that maps classes to tables and turns code into SQL. EF Core in .NET, Prisma in Node.js, SQLAlchemy in Python, Hibernate in Java.',
        text: `The team writes C#. EF Core writes the SQL, sends it, and hands the rows back as objects. It lives in ${c('Orders.Infrastructure')}.`,
        refs: ['BW-04'],
        code: [
          {
            title: 'What the team writes', lang: 'cs',
            text: `
var orders = await db.Orders
    .Where(o => o.CustomerId == 42)
    .OrderByDescending(o => o.OrderDate)
    .Take(20)
    .ToListAsync();                  // the query is sent here`,
          },
          {
            title: 'What the database receives (expected output)', lang: 'sql',
            text: `
SELECT TOP(@__p_0) [o].[OrderId], [o].[CustomerId],
       [o].[OrderDate], [o].[TotalAmount]
FROM [Orders] AS [o]
WHERE [o].[CustomerId] = 42
ORDER BY [o].[OrderDate] DESC`,
          },
        ],
        notes: 'An object-relational mapper, or ORM. You met it twice already: the row version check in chapter 3 and the N+1 queries in chapter 4. The upper block is the newest 20 orders of customer 42, written in C#. The lower block is the one statement EF Core sends for it: the filter, the sort and the TOP are all done by the database, and @__p_0 is the 20. Lines one to four only describe the query. Nothing is sent until something asks for the results, here ToListAsync. BW-04: of the four projects in the sample solution, only Orders.Infrastructure knows a database exists. The SQL is the expected output until the real log has been captured from the console project.',
      },
      {
        title: 'A class is a table, a property is a column',
        term: 'Entity and DbSet',
        define: 'An entity is a class mapped to a table. A DbSet stands for that table in code. Names are matched by convention unless configured otherwise.',
        text: 'The names do the matching. No SQL and no mapping file are written by hand.',
        codeFirst: true,
        code: {
          title: 'C#', lang: 'cs',
          text: `
public class Order
{
    public long OrderId { get; set; }
    public int CustomerId { get; set; }
    public DateTime OrderDate { get; set; }
    public decimal TotalAmount { get; set; }
}`,
        },
        viz: {
          kind: 'cells', title: 'Table Orders',
          label: 'The Orders table with the same four names as its columns, and two sample rows.',
          head: [c('OrderId'), c('CustomerId'), c('OrderDate'), c('TotalAmount')],
          rows: [['1001', '42', '2026-12-01', '1,250.00'], ['1002', '42', '2026-12-09', '480.00']],
        },
        notes: 'Class to table, property to column, OrderId to the primary key. All by naming convention, so do not explain the conventions. One object of this class is one row of the grid below it. Whether the class or the table comes first is a decision, and it is three slides away.',
      },
      {
        title: 'One SaveChanges, one transaction',
        term: 'Unit of Work: DbContext',
        define: 'The DbContext tracks every object it loaded or was given (change tracking). SaveChanges writes all pending changes in one transaction.',
        text: `The ${c('DbContext')} remembers every change made during a request. ${c('SaveChanges')} then writes them all, or none.`,
        refs: ['BW-04'],
        codeFirst: true,
        code: { lang: 'cs', text: `
db.Orders.Add(order);          // remembered
stock.Qty -= 1;                // remembered
await db.SaveChangesAsync();   // one transaction` },
        viz: {
          kind: 'lanes',
          label: 'Two changes are remembered in the app. Nothing reaches the database until SaveChanges, which sends both in one transaction.',
          ticks: [{ at: 20, text: 'Add order' }, { at: 46, text: 'Reduce stock' }, { at: 76, text: 'SaveChanges' }],
          lanes: [
            { label: 'In the app', dots: [{ at: 20, text: 'order', tone: 'soft' }, { at: 46, text: 'stock − 1', tone: 'soft' }] },
            { label: 'In the database', segs: [seg(0, 68, 'nothing sent yet', 'ghost'), seg(68, 98, 'one transaction', 'accent')] },
          ],
        },
        notes: 'Chapter 3 wrote BEGIN TRANSACTION and COMMIT by hand around three writes. SaveChanges does the same: every pending INSERT and UPDATE goes inside one transaction, and if one fails, all are rolled back. The picture shows the part people miss: until that last line, the database has heard nothing. One context per request is the usual lifetime in ASP.NET Core, which is why BW-04 called it the Unit of Work.',
      },
      {
        title: 'ToList() too early loads every row',
        term: 'Client-side evaluation',
        define: 'Everything after ToList runs in the application, not in the database, so the whole table is loaded first.',
        text: `Everything after ${c('ToList()')} runs in the app’s memory. The database sends all ten million orders so that the app can keep 20.`,
        codeFirst: true,
        code: {
          title: 'The trap', lang: 'cs', hl: [2],
          text: `
var orders = db.Orders
    .ToList()                          // the query is sent HERE
    .Where(o => o.CustomerId == 42)    // too late: in memory
    .OrderByDescending(o => o.OrderDate)
    .Take(20);`,
        },
        viz: {
          kind: 'bars', title: 'Rows sent from the database to the app',
          label: 'Twenty rows when the filter runs in the database. Ten million rows when ToList comes first.',
          rows: [
            { label: 'Filter in the database', value: 20 },
            { label: `${c('ToList()')} first`, value: 10000000, tone: 'accent' },
          ],
        },
        notes: 'The same five lines as two slides ago, with one moved up. ToList is where the query is sent, so the database is asked for every row, and the filter, the sort and the Take happen in C#. It compiles, it returns the right answer, and on a small test database nobody notices. The upper bar is there: it is 20 rows wide, which is too thin to see beside ten million. Frontend: in a backend pull request, a ToList in the middle of a query is worth a comment.',
      },
      {
        title: 'Fetch less, and say it is read-only',
        term: 'Eager loading and projection',
        define: 'Include loads related rows in the same query (eager loading). Select fetches only the columns named (projection). AsNoTracking skips change tracking for read-only queries.',
        points: [
          `${c('Include')}: related rows in the same query, the N+1 fix`,
          `${c('AsNoTracking')}: a read-only page keeps no copy of each row`,
          `${c('Select')}: only the columns the screen shows`,
        ],
        code: [
          {
            title: 'Good: whole orders with their lines', lang: 'cs', hl: [2, 3],
            text: `
var orders = await db.Orders
    .AsNoTracking()                  // read-only: keep no copies
    .Include(o => o.Lines)           // lines in the same query
    .Where(o => o.CustomerId == 42)
    .ToListAsync();`,
          },
          {
            title: 'Better: only what the screen shows', lang: 'cs', hl: [3],
            text: `
var rows = await db.Orders
    .Where(o => o.CustomerId == 42)
    .Select(o => new { o.OrderId, o.OrderDate, Lines = o.Lines.Count })
    .ToListAsync();`,
          },
        ],
        notes: `Include is the fix for the ${CASE.statements} statements of chapter 4: orders and their lines arrive in one statement. Tracking: by default the context keeps a copy of every row it loads, so that SaveChanges can spot changes. A page that only displays never needs that copy. The second query is what the case-file page needs: the order and its number of lines, counted by the database, with no lines loaded at all. Paging is left out to keep the slide short.`,
      },
      {
        title: 'Six EF Core calls worth knowing by name',
        term: 'EF Core: tips',
        text: 'One line of code each, for six problems that keep coming back.',
        viz: TIPS,
        notes: 'About one minute: click two or three, and leave the rest for people to read later. Five of them go with a slide of this session: 1 and 2 with the debugging routine of chapter 4 (find the query, who waits on whom), 3 with the archive job of chapter 3, 5 with the soft delete of chapter 2, and 6 with the failover of chapter 6, which is still to come. Number 4 has no slide behind it, so its card carries the example: 5 lines times 3 shipments is 15 rows for one order. For this audience the first two matter most, because they connect a line of C# to a statement in SSMS. In development the log already shows every command EF Core runs, at the Information level. ToQueryString prints the parameter values too, so the text can be pasted into SSMS as it is. A tag shows in logs, traces and the list of running requests. Query Store drops a comment that comes before the statement, so the tag does not appear there. ExecuteUpdate and ExecuteDelete arrived in EF Core 7; the other four are older. A split query reads its lists in separate statements, so another change can land between them: put it in a transaction when that matters. With retries switched on, a transaction that the code opens by hand has to run inside the execution strategy, or EF Core refuses it.',
      },
    ],
  },
  {
    chapter: 5, title: 'Code-first or database-first',
    slides: [
      {
        title: 'Code or database: one is the truth',
        term: 'Code-first and database-first',
        define: 'Code-first: the classes are the source of truth and the schema is generated from them. Database-first: the database is the source of truth and the classes are generated from it, which EF Core calls scaffolding.',
        text: 'Two ways to work. Either is fine, as long as everyone knows which side is edited by hand.',
        viz: {
          kind: 'sides',
          label: 'A C# class and a CREATE TABLE statement that describe the same table. In code-first the class is edited and the table generated; in database-first it is the other way round.',
          left: { title: 'C# class', lang: 'cs', text: `
public class Order
{
  public long OrderId { get; set; }
  public int CustomerId { get; set; }
  public decimal Total { get; set; }
}` },
          right: { title: 'Table', lang: 'sql', text: `
CREATE TABLE Orders (
  OrderId    bigint PRIMARY KEY,
  CustomerId int NOT NULL,
  Total      decimal(12,2) NOT NULL
);` },
          views: [
            { label: 'Code-first', truth: 0, say: 'Fits a new service where one team owns both the code and the schema.', note: 'Watch for generated changes that nobody read before they ran.' },
            { label: 'Database-first', truth: 1, say: 'Fits a database that already exists, is shared, or belongs to a DBA team.', note: 'Watch for classes that drift away from the real schema.' },
          ],
        },
        notes: 'The same table written twice: once as a class, once as SQL. Only one of them is edited by hand, and the other is generated from it. Press 1 and 2 to switch. Code-first: the classes are the truth and EF Core writes the schema changes. Database-first: the tables are the truth and the classes are regenerated from them. Neither is better. They fit different situations. Chat prompt, optional: which one is your main system? Many people do not know, and that is the next slide.',
      },
      {
        kind: 'statement', title: 'No owner: no index, for years',
        text: 'The case-file schema was written by hand, and nobody owned it. Whichever side is the truth, one team has to own the schema.',
        notes: 'This closes the last line of the case-file facts from chapter 0: schema written by hand years ago, nobody owns it. Be exact here. When EF Core creates a schema, it puts an index on every foreign key by itself, so a code-first Orders table would have had this index. These tables were written by hand, so nothing created it, and with no owner nobody noticed for years. Database-first works well when somebody owns the database.',
      },
    ],
  },
  {
    chapter: 5, title: 'Migrations',
    slides: [
      {
        title: 'A schema change is a file in the repo',
        term: 'Migration',
        define: 'A small versioned file that changes the schema one step (Up) and can reverse it (Down). A history table in each database records which migrations have run.',
        text: 'Each change is a small numbered file, reviewed like code. Every database keeps a list of the files it has run.',
        viz: MIGRATIONS,
        code: {
          title: 'Shell', lang: 'sh', hl: [2, 5],
          text: `
# Write the change as a numbered file, next to the code
dotnet ef migrations add AddOrdersCustomerIndex

# Apply every file this database has not run yet
dotnet ef database update`,
        },
        notes: 'The third file is the chapter 4 fix, on purpose: this is how that index travels in a code-first project. Each row of the grid is one database, and each cell says whether that database has run that file. EF Core keeps this list in a table called __EFMigrationsHistory. Press 2 for the state after the release: only the missing file is run. The first shell command writes the file with the change and its reverse. It goes through a pull request like any other code. The second compares the files with the history table and runs what is missing. Database-first teams do the same with plain SQL files and another tool.',
      },
      {
        title: 'Migrations live with the schema’s owner',
        text: 'One database, one owner. The files sit wherever that owner works.',
        refs: ['BW-06'],
        table: {
          head: ['Place', 'Fits when', 'Cost'],
          rows: [
            ['Inside the app’s own project', 'One service owns its database', 'App release and schema release are tied together'],
            ['A separate project, same repository', 'Same owner, but a dedicated job applies the changes', 'A little more structure'],
            ['A separate repository', 'Several apps share the database, or another team owns it', 'Someone coordinates app and schema versions by hand'],
          ],
        },
        notes: 'Three places, each one step further from the app. The first is the default when a service owns its database: one pull request carries code and schema. The third is where a shared or DBA-owned database ends up, and the price is coordination: someone must know which app version needs which schema version. BW-06 returns to this with microservices, where each service owns its own database.',
      },
      {
        title: 'Three reasons for a second DbContext',
        term: 'Multiple DbContexts',
        define: 'A DbContext is one model of one database. A second one is justified by a second database, by separate modules (bounded contexts), or by a read-only model pointed at a replica.',
        text: 'The default is one. Each extra one has a price.',
        table: {
          head: ['Reason', 'Example', 'What it costs'],
          rows: [
            ['A second database', 'Orders in one database, logins in another', 'Two connection strings, two sets of migrations'],
            ['Separate modules in one app', 'Orders and Catalogue, each owning its tables', 'No joins across them in one query'],
            ['Reads apart from writes', 'A read-only context pointed at a replica', 'Readers may see slightly old data'],
          ],
          note: 'For DevOps: each context has its own migrations, so the pipeline runs one migration step per context.',
        },
        notes: 'Open a real solution and there are often two or three contexts. These are the usual reasons. Row three comes back in chapter 6: a read-only context pointed at a replica, with the write context on the primary, is how reads are scaled. The line under the table is the DevOps takeaway: count the contexts and you have counted the migration steps.',
      },
      {
        title: 'Two contexts, two transactions',
        term: 'No shared transaction',
        define: 'Each SaveChanges is its own transaction. Two contexts do not commit together by default, so one can succeed while the other fails.',
        skip: true,
        text: 'Save through both, and one can succeed while the other fails. All-or-nothing holds inside one context only.',
        refs: ['BW-06'],
        code: {
          title: 'C#', lang: 'cs', hl: [2],
          text: `
await ordersDb.SaveChangesAsync();      // transaction 1: committed
await catalogueDb.SaveChangesAsync();   // transaction 2: fails

// The order exists. The stock was never reduced.`,
        },
        notes: 'By default each SaveChanges is its own transaction on its own connection. If the second one fails, the first is already committed and nothing undoes it. Here the order is saved and the stock is never reduced: the chapter 3 problem by another route. The cheap answer is to keep changes that must succeed together in one context. When that is not possible, BW-06 shows how messaging deals with it.',
      },
    ],
  },
  {
    chapter: 5, title: 'The release',
    slides: [
      {
        title: 'Startup on a laptop, pipeline in production',
        term: 'Applying migrations',
        define: 'Migrations can be applied by the app at startup, by a pipeline step, or by a one-off job. In production: once, before the new app version, by an account that may change the schema.',
        text: 'Three ways to run the files. In production the pipeline runs them, once, before the app.',
        refs: ['BW-02'],
        table: {
          head: ['Way', 'Good for', 'Risk'],
          rows: [
            ['The app applies them at startup', 'A laptop, a test environment', 'Several instances race, and a failure becomes a restart loop'],
            ['A pipeline step before the app is deployed', 'Production', 'Risky changes need an approval gate'],
            ['A dedicated one-off job', 'Many services, or changes that run for a long time', 'One more thing to run'],
          ],
          hl: 1,
        },
        notes: 'Startup is fine with one instance and nothing to lose. In production several instances start together and all try to migrate, the app’s login needs the right to change the schema, and a migration that fails means the app crashes on start, is restarted, and crashes again: the restart loop from BW-02. The highlighted row is the recommendation. The next four slides walk through it on a timeline.',
      },
      {
        title: 'The build writes one SQL script',
        term: 'Idempotent script',
        define: 'A script that checks the history table before each migration, so running it twice has the same effect as running it once.',
        text: 'One file holds every migration a database might be missing. Each block checks the history table first, so a second run changes nothing.',
        code: [
          { title: 'Build step', lang: 'sh', text: `
dotnet ef migrations script --idempotent --output migrate.sql` },
          {
            title: 'migrate.sql, shortened', lang: 'sql', hl: [1, 2, 3, 4],
            text: `
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261221140000_AddOrdersCustomerIndex'
)
BEGIN
    CREATE INDEX [IX_Orders_CustomerId] ON [Orders] ([CustomerId]);
END;`,
          },
        ],
        notes: 'Idempotent: running it twice does the same as running it once. The highlighted lines are the check. Before each migration the script looks in the history table and skips what is already there, so one file works for test, staging and production, and a rerun after a failure is safe. It is plain SQL, so a person can read it before it runs. The real file has one such block per migration, and a second block that adds the row to the history table.',
      },
      {
        title: 'The schema changes first, under its own account',
        term: 'Least privilege',
        define: 'Each account gets only the rights it needs. The migration account may change the schema. The account the app runs under may only read and write rows.',
        text: 'One pipeline step runs the script while version 1 keeps serving customers.',
        viz: release(0),
        notes: 'Read the picture left to right: time. The top lane is the database, the middle lane is the app version that is live. At the dashed line the script runs: once, in one place, and never from every app instance at startup. Its own account: the migration login may change tables, and the login the app runs under may only read and write rows. A bug or an intruder in the app cannot drop a table. DevOps: this is the account to find in your own pipeline. Version 1 is serving traffic the whole time, while the schema changes under it.',
      },
      {
        title: 'Then the new app is deployed',
        text: 'Schema first, app second. New code may need the new index or column, so it must exist before that code starts.',
        viz: release(1),
        notes: 'The order is the point. Version 2 appears on the bottom lane only after the database lane has changed. A failed script stops the release while only the old version is running, which is the safest moment to fail. An approval gate for risky changes sits just before the script.',
      },
      {
        title: 'For a while, old and new share one database',
        term: 'Backward-compatible schema',
        define: 'During a blue-green or canary release two app versions share one database, so every schema change must keep the previous version working.',
        text: 'Blue-green and canary releases keep version 1 serving while version 2 takes over. Both read and write the same tables.',
        refs: ['BW-02'],
        viz: release(2),
        notes: 'BW-02 showed blue-green and canary releases. The bracket under the lanes is that period: for minutes or hours two versions are live, and both use this one database on the new schema. If version 2 turns out to be faulty, rolling back means version 1 alone again, still on the new schema. So every migration must leave the previous version working. That rule gets a name in two slides: add first, remove later.',
      },
    ],
  },
  {
    chapter: 5, title: 'Rollback',
    slides: [
      {
        title: 'Four failures, four different answers',
        term: 'Roll back or roll forward',
        define: 'Rolling back the app is safe. Rolling back a schema is risky: a column that is brought back comes back empty. A bad migration is usually corrected by a new one, which is rolling forward.',
        text: 'Roll back the app. Roll the database forward.',
        viz: FAILURES,
        notes: 'The same timeline, four failures. Press 1 to 4, or click the buttons. They get worse from left to right. One: on SQL Server each migration runs inside a transaction, so a failure leaves the schema as it was, and the idempotent script makes the rerun safe. Two is the common case and the reason for the next slide: version 1 has to keep working on the new schema. Three: every migration has a reverse, called Down. Running it is possible but dangerous, because a column it brings back comes back empty. So the fix is a new migration, number 004. Four: point-in-time restore is in chapter 8. Everything written since that moment is lost, so it is the last resort. DevOps: ask which of the four your rollback plan covers.',
      },
      {
        title: 'Add first, remove later',
        term: 'Expand and contract',
        define: 'Also called parallel change. Add the new shape first (expand), move code and data across, and remove the old shape only when no running version uses it (contract).',
        text: 'A migration must never break the version already running. Replacing a column therefore takes three releases.',
        refs: ['BW-02'],
        viz: RENAME,
        notes: 'The example replaces the column Phone with Mobile. The first view is the tempting one: rename it in one release. The version still running asks for Phone and breaks, and so does a rollback. Press 2 for the three releases. Each one on its own can be rolled back. Release 2 is the delicate one: while both versions are live, careful teams write to both columns. Release 3 can wait for weeks. Frontend: this is why a backend colleague says a rename takes three releases.',
      },
      {
        title: 'Dangerous when done in one step',
        skip: true,
        text: 'Test migrations on production-sized data. Two seconds on a laptop can be forty minutes on a billion rows.',
        table: {
          head: ['In one step', 'Why it hurts'],
          rows: [
            ['Renaming a column', 'The version still running asks for the old name'],
            ['Adding a required column to a large table', 'Every existing row needs a value at once'],
            ['Building an index on a very large table at peak time', 'Writes to that table wait while it builds'],
          ],
        },
        notes: 'The chapter 4 fix is on this list: an index on ten million rows, built at midday, makes writes wait. Build it off-peak, or online where the edition allows. A required column is add first, remove later again: add it as optional, fill it in batches, then make it required. Rehearse every migration on a copy with production-sized data. The laptop database tells you nothing about duration.',
      },
    ],
  },
  {
    chapter: 5, title: 'Beyond EF Core',
    slides: [
      {
        title: 'Other stacks, the same decisions',
        skip: true,
        text: 'Who owns the schema, where migrations live, how they are applied: every stack has to answer these.',
        code: [
          {
            title: 'EF Core · .NET', lang: 'cs',
            text: `
var orders = await db.Orders
    .Where(o => o.CustomerId == 42)
    .OrderByDescending(o => o.OrderDate).Take(20).ToListAsync();`,
          },
          {
            title: 'Prisma · Node.js', lang: 'js',
            text: `
const orders = await prisma.order.findMany({
  where: { customerId: 42 }, orderBy: { orderDate: 'desc' }, take: 20,
});`,
          },
          {
            title: 'SQLAlchemy · Python', lang: 'py',
            text: `
orders = session.scalars(
    select(Order).where(Order.customer_id == 42)
    .order_by(Order.order_date.desc()).limit(20)).all()`,
          },
        ],
        notes: 'The same question three times: newest 20 orders for customer 42. Do not read the code aloud. Prisma keeps its schema in one file and has its own migrate command. SQLAlchemy uses a companion tool, Alembic. The decisions of this chapter are the same in every stack, so the questions you ask a .NET team work for a Node.js or Python team too. If the next slide is skipped, say its one rule here: hand-written SQL always takes its values as parameters.',
      },
      {
        title: 'When EF Core is the wrong tool',
        term: 'Raw SQL and SQL injection',
        define: 'Hand-written SQL must pass values as parameters. Building SQL by joining strings lets user input become part of the command: that is SQL injection.',
        text: 'Complex reports, bulk changes, hand-tuned queries: write the SQL yourself. Values always travel as parameters.',
        refs: ['BW-03', 'BW-04'],
        skip: true,
        code: {
          title: 'Dapper', lang: 'cs', hl: [5, 10],
          text: `
// Commands go through EF Core. This read goes through Dapper.
const string sql = """
    SELECT TOP (20) OrderId, OrderDate, TotalAmount
    FROM Orders
    WHERE CustomerId = @customerId
    ORDER BY OrderDate DESC
    """;

var orders = await connection.QueryAsync<OrderRow>(
    sql, new { customerId });    // a parameter, never "..." + id`,
        },
        notes: 'Skip if late. BW-04’s simple CQRS: commands go through EF Core, and reads that need hand-written SQL go through Dapper, a thin library that runs SQL and fills objects. One rule, on the highlighted lines: values travel as parameters. Building SQL by joining strings with user input is SQL injection, from the security part of BW-03. EF Core does this for you. With raw SQL it is your job.',
      },
      {
        kind: 'checkpoint', title: 'A schema change ships like code',
        know: 'How code maps to tables, who owns the schema, how a change is released and how it is undone.',
        notes: 'No suspect card in this chapter: five of six are turned, and the sixth turns in chapter 6. For the roles, if there is time. Frontend: in a backend pull request, a query inside a loop, or a renamed column, is worth a comment. DevOps: find the migration step in your pipeline, learn which account runs it, and ask what the rollback plan is. Bridge: the fixes are live and the table keeps growing. Planned clock: 1:53. This chapter is planned at 21 minutes, without "Two contexts, two transactions" and "Other stacks, the same decisions".',
      },
    ],
  },
];
