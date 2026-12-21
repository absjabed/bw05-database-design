// Chapter 5. From code to database: EF Core and migrations (22 minutes, 10M rows).

import { CASE, diagram } from './case.js';

// ---------- Picture 1: EF Core as a translator ----------
// The path bends round a square: C# code at the top, EF Core to its lower
// left, the SQL it writes at the bottom, SQL Server on the right. The SQL box
// stands straight under the code box, so it never carries a tag.
const code = (o = {}) => ({ x: 0, y: 0, title: 'C# code', sub: 'LINQ, objects', tone: 'a', ...o });
const ef = (o = {}) => ({ x: 0, y: 2.5, title: 'EF Core', sub: 'DbContext', tone: 'b', ...o });
const sql = (o = {}) => ({ x: 2.5, y: 2.5, title: 'SQL', sub: 'generated', tone: 'c', ...o });
const server = (o = {}) => ({ x: 2.5, y: 0, title: 'SQL Server', sub: 'Orders tables', tone: 'd', ...o });
const translated = { ask: { from: 'code', to: 'ef', flow: true }, write: { from: 'ef', to: 'sql', flow: true }, run: { from: 'sql', to: 'server', flow: true } };

// ---------- Picture 2: the release pipeline ----------
// The build at the top makes two things: the migration script (left) and the
// new app (right). Both arrive at the database below them; the old app holds
// on to the same database from the lower right.
// The database stands straight under the build, and the old app straight under
// the new one, so neither carries a tag while the box above it is on screen.
const build = (o = {}) => ({ x: -2.5, y: -2.5, title: 'Build', sub: 'pipeline', tone: 'f', ...o });
const script = (o = {}) => ({ x: -2.5, y: 0, title: 'Migration', sub: 'SQL script', tone: 'c', ...o });
const database = (o = {}) => ({ x: 0, y: 0, title: 'Database', sub: 'production', tone: 'd', ...o });
const appNew = (o = {}) => ({ x: 0, y: -2.5, title: 'New app', sub: 'version 2', tone: 'a', ...o });
const appOld = (o = {}) => ({ x: 2.5, y: 0, title: 'Old app', sub: 'version 1', tone: 'a', ...o });
const oldServes = { oldUse: { from: 'appOld', to: 'database', flow: true } };

export const ch5 = [
  {
    chapter: 5, title: 'ORM: EF Core',
    createScene: diagram('C# code handing LINQ to EF Core, which writes SQL and sends it to SQL Server'),
    slides: [
      {
        title: 'The fix is a schema change',
        text: 'Adding the missing index changes the database itself, not the code. Somebody has to carry that change to production.',
        state: { nodes: { code: code(), server: server({ cls: 'is-active', tag: 'needs a new index', tagTone: 'accent' }) }, links: { direct: { from: 'code', to: 'server', dashed: true } } },
        notes: 'Welcome back. Act 1 found the culprit and the fix: one index on Orders.CustomerId. That fix is not a code change. It is a change to a production database, and somebody has to carry it there safely. Act 2 starts with that. First, what sits between the C# code and SQL Server. The row counter stays at 10M.',
      },
      {
        title: 'EF Core is a translator',
        term: 'ORM: EF Core',
        define: 'An object-relational mapper (ORM) is a library that maps classes to tables and turns code into SQL. EF Core in .NET, Prisma in Node.js, SQLAlchemy in Python, Hibernate in Java.',
        text: 'LINQ and objects go in, SQL comes out, and rows come back as objects. It lives in <code>Orders.Infrastructure</code>.',
        refs: ['BW-04'],
        state: { nodes: { code: code(), ef: ef({ cls: 'is-active', tag: 'LINQ in, SQL out', tagTone: 'accent' }), sql: sql(), server: server() }, links: translated },
        notes: 'An object-relational mapper, or ORM. You met it twice already: the row version check in chapter 3 and the N+1 queries in chapter 4. BW-04: of the four projects in the sample solution, only Orders.Infrastructure knows that a database exists. Mechanics stay short from here. The time goes to four decisions: who owns the schema, where changes live, how they reach production, and how to undo them.',
      },
      {
        title: 'One SaveChanges, one transaction',
        term: 'Unit of Work: DbContext',
        define: 'The DbContext tracks every object it loaded or was given (change tracking). SaveChanges writes all pending changes in one transaction.',
        text: 'The <code>DbContext</code> is BW-04’s Unit of Work: one per request. It remembers every change, then writes them all, or none.',
        refs: ['BW-04'],
        code: { lang: 'cs', text: `
db.Orders.Add(order);          // remembered
stock.Qty -= 1;                // remembered
await db.SaveChangesAsync();   // one transaction` },
        state: { nodes: { code: code(), ef: ef({ tag: 'Unit of Work' }), sql: sql(), server: server({ cls: 'is-active', tag: 'one transaction', tagTone: 'accent' }) }, links: translated },
        notes: 'Chapter 3 wrote BEGIN TRANSACTION and COMMIT by hand around three writes. This is the same thing: SaveChanges sends every pending INSERT and UPDATE inside one transaction, and if one fails, all are rolled back. One context per request is the usual lifetime in ASP.NET Core, which is why BW-04 called it the Unit of Work.',
      },
    ],
  },
  {
    chapter: 5, title: 'Entities and LINQ',
    slides: [
      {
        title: 'A class is a table, a property a column',
        term: 'Entity and DbSet',
        define: 'An entity is a class mapped to a table. A DbSet stands for that table in code. Names are matched by convention unless configured otherwise.',
        text: 'A <code>DbSet</code> is one table as C# sees it. The names do the matching: no SQL, no mapping file.',
        code: {
          title: 'C#', lang: 'cs',
          text: `
public class Order
{
    public long OrderId { get; set; }
    public int CustomerId { get; set; }
    public DateTime OrderDate { get; set; }
    public decimal TotalAmount { get; set; }
    public List<OrderLine> Lines { get; set; } = [];
}

public class OrdersDbContext(DbContextOptions<OrdersDbContext> opts)
    : DbContext(opts)
{
    public DbSet<Order> Orders => Set<Order>();
}`,
        },
        notes: 'Class to table, property to column, OrderId to the primary key, the Lines list to the foreign key on OrderLines. All by naming convention: do not explain the conventions. The second class is the context from the previous slide, the Unit of Work. Whether the classes or the tables come first is a decision, and it is a few slides away.',
      },
      {
        title: 'The LINQ you write, the SQL that runs',
        term: 'LINQ and deferred execution',
        define: 'LINQ is the query syntax of C#. EF Core translates it to SQL and sends it only when the results are asked for.',
        text: 'Newest 20 orders for customer 42. Nothing is sent until the results are asked for: here, at <code>ToListAsync()</code>.',
        code: [
          {
            title: 'LINQ', lang: 'cs',
            text: `
var orders = await db.Orders
    .Where(o => o.CustomerId == 42)
    .OrderByDescending(o => o.OrderDate)
    .Take(20)
    .ToListAsync();                  // the query runs here`,
          },
          {
            title: 'Expected output', lang: 'sql',
            text: `
SELECT TOP(@__p_0) [o].[OrderId], [o].[CustomerId],
       [o].[OrderDate], [o].[TotalAmount]
FROM [Orders] AS [o]
WHERE [o].[CustomerId] = 42
ORDER BY [o].[OrderDate] DESC`,
          },
        ],
        notes: 'The lower block is what EF Core logs for this query: one statement, and the filter, the sort and the TOP are all done by the database. @__p_0 is the 20. Lines one to four only describe the query. It is sent when something asks for results: ToListAsync, a foreach, a Count. The same log line shows CommandTimeout 30: the 30 seconds of the case file. Expected output until the real log has been captured from the console project.',
      },
      {
        title: 'ToList() too early loads every row',
        term: 'Client-side evaluation',
        define: 'Everything after ToList runs in the application, not in the database, so the whole table is loaded first.',
        text: 'Everything after <code>ToList()</code> runs in the app’s memory. Ten million rows cross the network so the app can keep 20.',
        code: [
          {
            title: 'The trap', lang: 'cs', hl: [2],
            text: `
var orders = db.Orders
    .ToList()                          // the query runs HERE
    .Where(o => o.CustomerId == 42)    // too late: in memory
    .OrderByDescending(o => o.OrderDate)
    .Take(20);`,
          },
          {
            title: 'Expected output', lang: 'sql', hl: [3],
            text: `
SELECT [o].[OrderId], [o].[CustomerId],
       [o].[OrderDate], [o].[TotalAmount]
FROM [Orders] AS [o]               -- no WHERE, no TOP`,
          },
        ],
        notes: 'The same lines with one moved up. ToList is where the query runs, so the database is asked for every row, and the filter, the sort and the Take happen in C#. It compiles, it returns the right answer, and on a small test database nobody notices. Look at the SQL: no WHERE, no TOP. Frontend: in a backend pull request, a ToList in the middle of a query is worth a comment.',
      },
      {
        title: 'Fetch less, and say it is read-only',
        term: 'Eager loading and projection',
        define: 'Include loads related rows in the same query (eager loading). Select fetches only the columns named (projection). AsNoTracking skips change tracking for read-only queries.',
        points: [
          '<code>Include</code>: related rows in the same query, the N+1 fix',
          '<code>AsNoTracking</code>: a read-only page keeps no copy of each row',
          '<code>Select</code>: only the columns the screen shows',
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
        notes: `Include is the fix for the ${CASE.statements} statements of chapter 4: orders and their lines arrive in one statement. Tracking: by default the context keeps a copy of every row it loads, so that SaveChanges can spot changes; a page that only displays never needs it. The second query is what the case-file page needs: the order and its number of lines, counted by the database, with no lines loaded at all. Paging is left out to keep the slide short.`,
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
        text: 'Two ways to start a project. Either works, as long as everyone knows which side is the truth.',
        table: {
          head: ['', 'Code-first', 'Database-first'],
          rows: [
            ['Source of truth', 'The C# classes', 'The database'],
            ['Schema changes', 'Generated from the classes, as migrations', 'Made in the database; classes regenerated from it'],
            ['Fits when', 'A new service, and one team owns code and schema', 'The database already exists, is shared, or belongs to a DBA team'],
            ['Watch out for', 'Generated changes nobody read before they ran', 'Classes drifting from the real schema'],
          ],
        },
        notes: 'Read down each column once. Code-first: the classes are the truth and EF Core writes the schema changes. Database-first: the tables are the truth and the classes are regenerated from them. Neither is better; they fit different situations. Chat prompt, optional: which one is your main system, C or D? Many people do not know, and that is the next slide.',
      },
      {
        kind: 'statement', title: 'No owner: no index, for years',
        text: 'The case-file schema was written by hand, database-first, and nobody owned it. Whichever way you choose, one team must own the schema.',
        notes: 'This closes the last line of the case-file facts from chapter 0: schema written by hand years ago, nobody owns it. Be exact here. When EF Core creates a schema, it puts an index on every foreign key by itself, so a code-first Orders table would have had this index. These tables were written by hand, so nothing created it, and with no owner nobody noticed for years. Not an argument against database-first: an argument against no owner.',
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
        text: 'Small, versioned and reviewed like code. A history table in each database records which ones have run.',
        code: [
          {
            title: 'Shell', lang: 'sh', hl: [2, 5],
            text: `
# Write the change as a versioned file, next to the code
dotnet ef migrations add AddOrdersCustomerIndex

# Apply every migration this database has not run yet
dotnet ef database update`,
          },
          {
            title: 'Expected output', lang: 'sql',
            text: `
SELECT MigrationId, ProductVersion FROM __EFMigrationsHistory;

-- MigrationId                              ProductVersion
-- 20260310091500_InitialCreate             8.0.11
-- 20261221140000_AddOrdersCustomerIndex    8.0.11`,
          },
        ],
        notes: 'The migration name is the chapter 4 fix, on purpose: this is how that index travels in a code-first project. The first command writes a small file with the change and its reverse. It goes through a pull request like any other code. The second compares the files with the history table and runs what is missing. That table is how development, test and production each know where they stand. Database-first teams do the same with plain SQL files and another tool: every change is a reviewed, numbered file. Expected output until captured.',
      },
      {
        title: 'Migrations live with the schema’s owner',
        text: 'One database, one owner.',
        refs: ['BW-06'],
        table: {
          head: ['Place', 'Fits when', 'Cost'],
          rows: [
            ['Inside the app’s own project', 'One service owns its database. One pull request carries code and schema.', 'App release and schema release are tied.'],
            ['A separate project, same repository', 'Same owner, but a dedicated job applies the changes.', 'A little more structure.'],
            ['A separate repository or database project', 'The database is shared by several apps, or owned by another team.', 'App and schema versions are coordinated by hand.'],
          ],
        },
        notes: 'Three places, each one step further from the app. The first is the default when a service owns its database. The third is where a shared or DBA-owned database ends up, and the price is coordination: someone must know which app version needs which schema version. The headline is the rule to keep: migrations live with whoever owns the schema. BW-06 returns to it with microservices: each service owns its own database.',
      },
      {
        title: 'Three reasons for a second DbContext',
        term: 'Multiple DbContexts',
        define: 'A DbContext is one model of one database. A second one is justified by a second database, by separate modules (bounded contexts), or by a read-only model pointed at a replica.',
        text: 'The default is one. Real solutions often have two or three, and each extra one has a price.',
        table: {
          head: ['Reason', 'Example', 'What it costs'],
          rows: [
            ['A second database', 'Orders in one database, logins in another', 'Two connection strings, two sets of migrations'],
            ['Separate modules in one app', 'Orders and Catalogue, each owning its own tables', 'No joins across them in one query; each module migrates on its own'],
            ['Reads apart from writes', 'A read-only context, tracking off, pointed at a replica', 'Readers may see slightly old data'],
          ],
          note: 'For DevOps: each context has its own migrations, so the pipeline runs one migration step per context.',
        },
        notes: 'Open a real solution and there are often two or three contexts; these are the usual reasons. Row three comes back in chapter 6: a read-only context pointed at a replica, with the write context on the primary, is how reads are scaled. The line under the table is the DevOps takeaway: count the contexts and you have counted the migration steps.',
      },
      {
        title: 'Two contexts, two transactions',
        term: 'No shared transaction',
        define: 'Each SaveChanges is its own transaction. Two contexts do not commit together by default, so one can succeed while the other fails.',
        skip: true,
        text: 'Save through both and one can succeed while the other fails. All-or-nothing holds inside one context only.',
        refs: ['BW-06'],
        code: {
          title: 'C#', lang: 'cs', hl: [2],
          text: `
await ordersDb.SaveChangesAsync();      // transaction 1: committed
await catalogueDb.SaveChangesAsync();   // transaction 2: fails

// The order exists. The stock was never reduced.`,
        },
        notes: 'By default each SaveChanges is its own transaction on its own connection. If the second one fails, the first is already committed and nothing undoes it. Here the order is saved and the stock is never reduced: chapter 3 again, by another route. The cheap answer is to keep changes that must succeed together in one context. When that is not possible, BW-06 shows how messaging deals with it.',
      },
      {
        title: 'Startup on a laptop, pipeline elsewhere',
        term: 'Applying migrations',
        define: 'Migrations can be applied by the app at startup, by a pipeline step, or by a one-off job. In production: once, before the new app version, by an account that may change the schema.',
        text: 'In production the pipeline applies them: once, before the app, under its own account.',
        refs: ['BW-02'],
        table: {
          head: ['Way', 'Good for', 'Risk'],
          rows: [
            ['The app applies them at startup', 'Local development, test environments', 'Instances race, the app needs schema rights, a failure becomes a restart loop'],
            ['A pipeline step before the app is deployed', 'Production', 'Needs an approval gate for risky changes'],
            ['A dedicated one-off job', 'Production with many services or long-running changes', 'One more thing to run'],
          ],
          hl: 1,
        },
        notes: 'Startup is fine with one instance and nothing to lose. In production, several instances start together and all try to migrate, the app’s login needs the right to change the schema, and a migration that fails means the app crashes on start, is restarted, and crashes again: the restart loop from BW-02. The highlighted row is the recommendation. The one-off job is the same idea for long-running changes or many services. The next picture walks through the highlighted row.',
      },
    ],
  },
  {
    chapter: 5, title: 'The release pipeline',
    createScene: diagram('A build producing a migration script and a new app version, both arriving at one production database that the old app version still uses'),
    slides: [
      {
        title: 'The build writes a SQL script',
        term: 'Idempotent script',
        define: 'A script that checks the history table before each migration, so running it twice has the same effect as running it once.',
        text: 'Every migration the database might be missing, in one file that can be reviewed, and is safe to run twice.',
        code: { lang: 'sh', text: `
dotnet ef migrations script --idempotent \\
    --output migrate.sql` },
        state: { nodes: { build: build(), script: script({ cls: 'is-active', tag: 'safe to run twice', tagTone: 'accent' }) }, links: { make: { from: 'build', to: 'script', flow: true } } },
        notes: 'Idempotent: running it twice does the same as running it once. Before each migration the script checks the history table and skips what is already there, so one file works for test, staging and production, and a rerun after a failure is safe. It is plain SQL, so a person can read it before it runs.',
      },
      {
        title: 'It runs once, under its own account',
        term: 'Least privilege',
        define: 'Each account gets only the rights it needs. The migration account may change the schema. The account the app runs under may only read and write rows.',
        text: 'One pipeline step changes the schema, while version 1 keeps serving. The app’s own login has no right to alter tables.',
        state: {
          nodes: { build: build(), script: script({ cls: 'is-active', tag: 'its own account', tagTone: 'accent' }), database: database(), appOld: appOld() },
          links: { make: { from: 'build', to: 'script' }, apply: { from: 'script', to: 'database', flow: true }, ...oldServes },
        },
        notes: 'Once: one step, in one place, not every app instance at startup. Its own account: the migration login may change the schema; the login the app runs under may only read and write rows. A bug or an intruder in the app cannot drop a table. DevOps: this is the account to find in your own pipeline. Point at the box on the right: version 1 is serving traffic while the schema changes under it.',
      },
      {
        title: 'Only then is the new app deployed',
        text: 'Schema first, app second. If the script fails, the release stops there and version 1 carries on.',
        state: {
          nodes: { build: build(), script: script({ tag: 'ran first' }), database: database(), appOld: appOld(), appNew: appNew({ cls: 'is-active', tag: 'deployed last', tagTone: 'accent' }) },
          links: { make: { from: 'build', to: 'script' }, apply: { from: 'script', to: 'database' }, ...oldServes, ship: { from: 'build', to: 'appNew', flow: true }, newUse: { from: 'appNew', to: 'database', dashed: true } },
        },
        notes: 'The order is the point. New code may need the new column, so the column must exist before that code starts. And a failed script should stop the release while only the old version is running. An approval gate for risky changes sits just before the script.',
      },
      {
        title: 'Old and new share one database',
        term: 'Backward-compatible schema',
        define: 'During a blue-green or canary release two app versions share one database, so every schema change must keep the previous version working.',
        text: 'Blue-green and canary keep version 1 serving while version 2 takes over. Both read and write the same tables.',
        refs: ['BW-02'],
        state: {
          nodes: { script: script(), database: database({ cls: 'is-active', tag: 'serves old and new', tagTone: 'accent' }), appOld: appOld(), appNew: appNew() },
          links: { apply: { from: 'script', to: 'database' }, ...oldServes, newUse: { from: 'appNew', to: 'database', flow: true } },
        },
        notes: 'BW-02 showed blue-green and canary releases: for minutes or hours two versions are live, and both use this one database on the new schema. If version 2 turns out to be faulty, rolling back means version 1 alone again, still on the new schema. So every migration must leave the previous version working. That rule gets a name in two slides: add first, remove later.',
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
        table: {
          head: ['What happened', 'What to do'],
          rows: [
            ['The migration failed half way', 'It rolls back by itself. Fix it and run it again.'],
            ['The migration worked, the new app is faulty', 'Roll back the app only. The old version must still run on the new schema.'],
            ['The migration itself was wrong', 'Roll forward: ship a new migration that corrects it.'],
            ['Data was destroyed', 'Restore to a point in time. Last resort: everything written since is lost.'],
          ],
        },
        notes: 'Top to bottom, they get worse. One: on SQL Server each migration runs inside a transaction, so a failure leaves the schema as it was, and the idempotent script makes the rerun safe. Two is the common case and the reason for the next slide. Three: every migration has a reverse, called Down. Running it is possible but dangerous, because a column it brings back comes back empty. Four: point-in-time restore is in chapter 8. Everything written since that moment is lost, so it is the last resort. DevOps: ask which of the four your rollback plan covers.',
      },
      {
        title: 'Add first, remove later',
        term: 'Expand and contract',
        define: 'Also called parallel change. Add the new shape first (expand), move code and data across, and remove the old shape only when no running version uses it (contract).',
        text: 'A migration must never break the version already running. So replacing a column takes three releases, not one.',
        refs: ['BW-02'],
        table: {
          head: ['Release', 'What changes', 'Why nothing breaks'],
          rows: [
            ['1. Add', 'The new column is added as optional', 'Old code never mentions it'],
            ['2. Move', 'Data is copied across; the code switches to the new column', 'The old column is still there for a rollback'],
            ['3. Remove', 'The old column is dropped', 'No running version reads it any more'],
          ],
        },
        notes: 'Also called expand and contract. The last picture is the reason: old and new code share the database, and a rollback brings the old code back. Each release on its own can be rolled back. Release 2 is the delicate one: while both versions are live, careful teams write to both columns. Release 3 can wait for weeks. Frontend: this is why a backend colleague says a rename takes three releases.',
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
        notes: 'The same question three times: newest 20 orders for customer 42. Do not read the code aloud. Prisma keeps its schema in one file and has its own migrate command; SQLAlchemy uses a companion tool, Alembic. The decisions of this chapter are the same in every stack, so the questions you ask a .NET team work for a Node.js or Python team too. If the next slide is skipped, say its one rule here: hand-written SQL always takes its values as parameters.',
      },
      {
        title: 'When EF Core is the wrong tool',
        term: 'Raw SQL and SQL injection',
        define: 'Hand-written SQL must pass values as parameters. Building SQL by joining strings lets user input become part of the command: that is SQL injection.',
        text: 'Complex reports, bulk changes, hand-tuned queries: write the SQL yourself. Always parameters, never string concatenation.',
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
        notes: 'Skip if late. BW-04’s simple CQRS: commands go through EF Core, and reads that need hand-written SQL go through Dapper, a thin library that runs SQL and fills objects. One rule, on the highlighted lines: values travel as parameters. Never build SQL by joining strings with user input; that is SQL injection, from the security part of BW-03. EF Core does this for you. With raw SQL it is your job.',
      },
      {
        kind: 'checkpoint', title: 'A schema change ships like code',
        know: 'How code maps to tables, who owns the schema, how a change is released and rolled back.',
        notes: 'No suspect card in this chapter: five of six are turned, and the sixth turns in chapter 6. For the roles, if there is time. Frontend: in a backend pull request, a query inside a loop, or a renamed column, is worth a comment. DevOps: find the migration step in your pipeline, learn which account runs it, and ask what the rollback plan is. Bridge: the fixes are live and the table keeps growing. Planned clock: 1:46.',
      },
    ],
  },
];
