// Chapter 1. Relational basics (10 minutes, 1K rows).
//
// The pictures are rows of data: one table with its rules, two tables joined
// by a key, four tables walked from one order, what each SQL move does to six
// rows, the top five customers as bars, and the SSMS window.

import { CASE, DEMO, MEASURED, CUSTOMERS, ORDERS, ORDERS_HEAD, PRODUCTS, LINES, fmt, code, lit } from './case.js';

const cell = (t, tone, sub) => ({ t, tone, sub });

// The first columns of the case-file table. Chapter 2 reads the whole of it.
const ORDERS_TABLE = `
CREATE TABLE Orders (
  OrderId     bigint        NOT NULL PRIMARY KEY,
  CustomerId  int           NOT NULL,
  OrderDate   datetime2     NOT NULL,
  TotalAmount decimal(18,2) NOT NULL,
  ... );            -- more columns follow`;

// ---------- One table, and the rules it enforces ----------
const THREE = ORDERS.slice(0, 3);
const RULES = {
  kind: 'cells', data: true, head: ORDERS_HEAD, title: 'Orders: three rows, and one more that asks to come in',
  label: 'Three rows of the Orders table and a fourth being inserted. A row with a value of the wrong type, or with an empty cell where one is not allowed, is refused.',
  views: [
    { label: 'A row that fits', rows: [...THREE, lit([ORDERS[3]], () => true, 'soft')[0]], say: 'Every row has the same columns, and every column has a type. This row fits, so it is stored.' },
    { label: 'A wrong type', rows: [...THREE, ['1004', '15', cell('next Friday', 'bad'), '58.00']], say: `Refused: “next Friday” is not a date. The column is ${code('datetime2')}.` },
    { label: 'An empty cell', rows: [...THREE, ['1004', cell('(empty)', 'bad'), '2026-12-12', '58.00']], say: `Refused: ${code('CustomerId')} is ${code('NOT NULL')}. An order must belong to someone.` },
  ],
};

// ---------- The primary key ----------
const KEY = {
  kind: 'cells', data: true, head: ORDERS_HEAD, rows: ORDERS.slice(0, 4), title: 'Orders',
  label: 'The OrderId column identifies each row. A request for order 1002 finds exactly one row, and a second row with the same OrderId is refused.',
  views: [
    { label: 'The key column', hlCol: 0, say: `No two rows share an ${code('OrderId')}, and it is never empty.` },
    { label: 'GET /orders/1002', hlRow: 1, say: 'A key names exactly one row. The URL carries it.' },
    { label: 'A second 1002', rows: [...ORDERS.slice(0, 4), [cell('1002', 'bad'), '15', '2026-12-16', '12.00']], say: 'Refused: that key already exists.' },
  ],
};

// ---------- A foreign key: two tables, one shared number ----------
const customers = (rows = CUSTOMERS) => ({ name: 'Customers', head: ['CustomerId', 'FullName'], rows });
const someOrders = ORDERS.slice(0, 3).map(([id, customer, , total]) => [id, customer, total]);
const ordersOf = (rows = someOrders) => ({ name: 'Orders', head: ['OrderId', 'CustomerId', 'TotalAmount'], rows });
const FOREIGN = {
  kind: 'tables',
  label: 'Orders and Customers side by side. The CustomerId stored on an order is the key of one customer row. An order for a customer who does not exist is refused, and so is deleting a customer who still has orders.',
  views: [
    {
      label: 'Follow the key',
      tables: [ordersOf(lit(someOrders, (r, i, j) => i === 2 && j === 1)), customers(lit(CUSTOMERS, (r) => r[0] === '7'))],
      say: 'Order 1003 stores the number 7. Row 7 of Customers holds the name.',
    },
    {
      label: 'A customer who does not exist',
      tables: [ordersOf([...someOrders, ['1007', cell('99', 'bad'), '12.00']]), customers()],
      say: 'Refused with error 547: there is no customer 99.',
    },
    {
      label: 'Delete customer 42',
      tables: [ordersOf(lit(someOrders, (r, i, j) => r[1] === '42' && j === 1, 'soft')), customers(lit(CUSTOMERS, (r) => r[0] === '42', 'bad'))],
      say: 'Refused as well: orders 1001 and 1002 still point at that row.',
    },
  ],
};

// ---------- Four tables, walked from one order ----------
const four = ({ orders, customer, lines, products }) => [
  { name: 'Orders', head: ['OrderId', 'CustomerId', 'TotalAmount'], rows: orders },
  { name: 'Customers', head: ['CustomerId', 'FullName'], rows: customer },
  { name: 'OrderLines', head: ['OrderId', 'ProductId', 'Qty', 'UnitPrice'], rows: lines },
  { name: 'Products', head: ['ProductId', 'ProductName', 'Price'], rows: products },
];
const O = ORDERS.slice(2, 5).map(([id, customer, , total]) => [id, customer, total]);   // orders 1003, 1004, 1005
const C = CUSTOMERS.slice(0, 2);
const is1003 = (r) => r[0] === '1003';
const WALK = {
  kind: 'tables',
  label: 'Four tables with a few rows each. Starting at order 1003, its CustomerId leads to one customer, two order lines carry its OrderId, and each line’s ProductId leads to one product.',
  views: [
    { label: '1. One order', tables: four({ orders: lit(O, is1003), customer: C, lines: LINES, products: PRODUCTS }), say: 'Start at one order: 1003.' },
    {
      label: '2. Its customer',
      tables: four({ orders: lit(O, (r, i, j) => is1003(r) && j === 1, 'soft'), customer: lit(C, (r) => r[0] === '7'), lines: LINES, products: PRODUCTS }),
      say: `Its ${code('CustomerId')} leads to one row of Customers.`,
    },
    {
      label: '3. Its lines',
      tables: four({ orders: lit(O, (r, i, j) => is1003(r) && j === 0, 'soft'), customer: C, lines: lit(LINES, is1003), products: PRODUCTS }),
      say: `Two order lines carry its ${code('OrderId')}: one for each product bought.`,
    },
    {
      label: '4. Their products',
      tables: four({ orders: O, customer: C, lines: lit(LINES, (r, i, j) => is1003(r) && j === 1, 'soft'), products: lit(PRODUCTS, () => true) }),
      say: `Each line’s ${code('ProductId')} leads to one row of Products.`,
    },
  ],
};

// ---------- What each SQL move does to six rows ----------
const DAY = '2026-12-12';
const onDay = ORDERS.filter((r) => r[2] === DAY);
const nameOf = Object.fromEntries(CUSTOMERS);
const TOUR = {
  kind: 'cells', data: true, title: 'Six sample orders. The live queries run on five million.',
  label: 'Six sample orders. WHERE keeps the rows of one day, JOIN adds the customer’s name from another table, GROUP BY folds the rows into one line per customer, and the moves combine to give revenue per category.',
  views: [
    {
      label: '1. Filter', head: ORDERS_HEAD, rows: lit(ORDERS, (r) => r[2] === DAY, 'hit', 'out'),
      say: 'Which orders were placed on one day? WHERE keeps the rows that match.',
      note: code(`WHERE OrderDate >= '${DAY}' AND OrderDate < '2026-12-13'`),
    },
    {
      label: '2. Join', head: ['OrderId', 'CustomerId', 'TotalAmount', 'FullName'],
      rows: onDay.map(([id, customer, , total]) => [id, cell(customer, 'soft'), total, cell(nameOf[customer], 'hit')]),
      say: 'Who placed them? JOIN follows the key into Customers and brings back the name.',
      note: code('JOIN Customers AS c ON c.CustomerId = o.CustomerId'),
    },
    {
      label: '3. Group', head: ['CustomerId', 'OrderCount'],
      rows: [[cell('7', 'hit'), cell('3', 'hit')], ['42', '2'], ['15', '1']],
      say: 'Who orders the most? GROUP BY folds the six rows into one line per customer and counts.',
      note: `${code('GROUP BY CustomerId')}, with ${code('COUNT(*)')} and ${code('ORDER BY')}`,
    },
    {
      label: '4. Join and group', head: ['CategoryName', 'Revenue'], title: 'From the order lines of orders 1003 to 1005',
      rows: [[cell('Lighting', 'hit'), cell('87.00', 'hit')], ['Stationery', '13.50']],
      say: 'Which category earns the most? The moves combine: one question, several tables.',
      note: 'OrderLines, joined to Products and Categories, then grouped by category.',
    },
  ],
};

// ---------- The top five customers ----------
const TOP_FIVE = [['7', CASE.bigCustomer], ['1', 50], ['15983', 50], ['37201', 50], ['41584', 50]];
const TOP = {
  kind: 'bars', title: 'Orders per customer, top five',
  label: `Customer 7 holds ${fmt(CASE.bigCustomer)} orders. The next four customers hold 50 each.`,
  rows: TOP_FIVE.map(([id, n], i) => ({ label: `Customer ${id}`, value: n, tone: i === 0 ? 'accent' : '' })),
  say: 'Every other customer holds 48 to 50 orders.',
  note: MEASURED,
};

// ---------- The SSMS window ----------
const SSMS = {
  kind: 'window',
  toolbar: ['New Query', 'Execute · F5', 'Include Actual Execution Plan · Ctrl+M'],
  tree: ['BW05Demo', '  Tables', '    dbo.Customers', '    dbo.Orders', '      Columns', '      Keys', '      Indexes', '    dbo.OrderLines'],
  query: 'SELECT OrderId, OrderDate, TotalAmount\nFROM dbo.Orders\nWHERE CustomerId = 4242;',
  tabs: ['Results', 'Messages'],
  out: [
    'OrderId    OrderDate    TotalAmount\n  …          …            …\n  …          …            …',
    `(${CASE.ordinary} rows affected)\nTable 'Orders'. Scan count 1, logical reads ${DEMO.scanReads}`,
    'The plan is drawn here after the next query runs.',
  ],
  label: 'The SSMS window in five parts: the Object Explorer tree on the left, the query window, the Results and Messages tabs under it, and the execution plan button on the toolbar.',
  views: [
    { label: '1. Object Explorer', lit: 'tree', say: 'The tree on the left: databases, tables, columns, keys and indexes.' },
    { label: '2. Query window', lit: 'query', say: 'Where the SQL is. Select one statement, press F5, and only that runs.' },
    { label: '3. Results', lit: 'out', tab: 0, say: 'The rows that came back, as a grid.' },
    { label: '4. Messages', lit: 'out', tab: 1, say: 'Row counts, errors, and how many pages the query read.' },
    { label: '5. Plan button', lit: 'bar:2', tabs: ['Results', 'Messages', 'Execution plan'], tab: 2, say: 'Shows the route the database took. Press it once, then run a query.' },
  ],
};

export const ch1 = [
  {
    chapter: 1, title: 'Tables and keys',
    slides: [
      {
        title: 'A table is a spreadsheet with rules',
        term: 'Table, column, data type',
        define: 'A table holds rows of one kind of thing. Every column has a data type and may carry constraints such as NOT NULL. All the tables, columns, keys and rules together are the schema.',
        text: 'Rows and columns, but every column has a type, and the database refuses a row that breaks one.',
        viz: RULES,
        code: { text: ORDERS_TABLE },
        notes: 'Start from what everyone knows: a spreadsheet. The difference is the rules. Press 2 and 3 to try two bad rows: a date column only takes dates, and NOT NULL means the cell cannot be left empty. The database enforces this for every program that writes to it, including the ones we did not write. This is the Orders table of the case file; chapter 2 reads its remaining columns. The counter at the top says 1K rows: at this size everything is fast, whatever the design.',
      },
      {
        title: 'The primary key names one row',
        term: 'Primary key',
        define: 'The column, or set of columns, that identifies exactly one row. It is unique and never empty. Every table should have one.',
        text: `${code('GET /orders/1002')} asks for exactly one row, by its key.`,
        viz: KEY,
        notes: 'The primary key is how every other table, and every URL, refers to a row. The fast endpoint of the case file looks a row up by this key. Chapter 4 shows why that lookup never slowed down. Which type to give an ID is a chapter 2 decision. The third button tries to insert a second order 1002: the database refuses it.',
      },
      {
        title: 'A foreign key points at another row',
        term: 'Foreign key',
        define: 'A column that holds the primary key of a row in another table. The database refuses a value that points at no row. That guarantee is called referential integrity.',
        text: `${code('Orders.CustomerId')} holds the key of one customer row. The order does not copy the name.`,
        viz: FOREIGN,
        code: { text: `
ALTER TABLE Orders ADD FOREIGN KEY (CustomerId)
  REFERENCES Customers (CustomerId);` },
        notes: 'The order row stores the customer number, and the name is looked up when needed. That lookup is the join in the SQL tour. The guarantee works in both directions: press 2 for an order that names a customer who does not exist, and 3 for deleting a customer who still has orders. Both are refused. Error 547 is what SQL Server reports for either.',
      },
      {
        title: 'Four tables, three foreign keys',
        term: 'Schema and ER diagram',
        define: 'All the tables and the keys between them are the schema. An entity-relationship (ER) diagram draws it: one box per table, one line per foreign key.',
        text: 'An order line is one product on one order. It points two ways: at its order and at its product.',
        viz: WALK,
        notes: 'The core of the Orders database, the same domain as the BW-02 sample endpoint and the BW-04 sample solution. Walk it with keys 1 to 4: one order, its customer, its lines, their products. Three foreign keys did all the walking: Orders.CustomerId, OrderLines.OrderId and OrderLines.ProductId. Other systems call OrderLines OrderItems, OrderDetails or line items: the same thing. Categories and stock join in chapters 2 and 3. Next: ask this data four questions, live.',
      },
    ],
  },
  {
    chapter: 1, title: 'SQL tour',
    slides: [
      {
        title: 'Four moves answer most questions',
        term: 'SQL: WHERE, JOIN, GROUP BY',
        define: 'SQL states the result wanted, not the steps to get it. WHERE keeps the rows that match, JOIN follows a key into another table, GROUP BY folds rows into one line per group, ORDER BY sorts.',
        text: 'Each query asks the data one question.',
        live: 'L1-tour.sql',
        viz: TOUR,
        aside: `${code('SELECT *')} is the reply-all of SQL: everyone gets everything, and nobody asked for it.`,
        notes: `LIVE L1. First show the four moves on the six sample rows with keys 1 to 4, then switch to SSMS and open L1-tour.sql. Say once that the demo database is a copy of December’s data: five million orders. The counter at the top follows the story of the table growing, so it still reads 1K here. Select one query at a time and press F5; read its question aloud first. The live filter uses 27 November, which has 2,763 orders. Before the third query, ask the chat to guess how many orders the busiest customer has. The answer, ${fmt(CASE.bigCustomer)}, is the clue to keep: it returns in chapters 4 and 6. The joke is optional: it fits when you point out that these queries name the columns they want. If SSMS does not answer within 30 seconds, go to the next slide, which shows the third query and its result.`,
      },
      {
        title: 'One customer is not like the others',
        text: 'Group the orders by customer, count each group, keep the top five.',
        figure: { value: CASE.bigCustomer, label: 'orders held by customer 7, in December’s data' },
        codeFirst: true,
        code: {
          title: 'Orders per customer, top five',
          text: `
SELECT TOP (5) CustomerId, COUNT(*) AS OrderCount
FROM Orders
GROUP BY CustomerId
ORDER BY OrderCount DESC;`,
        },
        viz: TOP,
        notes: `Fallback for L1 if SSMS did not cooperate. Pause here either way, because this is the clue of the chapter. The bars are the real result from the demo database: every other customer holds 48 to 50 orders (customer 4242, used in chapter 4, holds ${CASE.ordinary}); customer 7 holds ${fmt(CASE.bigCustomer)}. Do not explain yet why that matters. It comes back as the large customer in chapter 4 and as the hot shard in chapter 6. The other three queries are in the script for anyone who wants to run them later.`,
      },
    ],
  },
  {
    chapter: 1, title: 'SSMS in one picture',
    slides: [
      {
        title: 'Five places to look in SSMS',
        text: 'PostgreSQL runs almost the same SQL. Its tool, pgAdmin, has the same five places.',
        viz: SSMS,
        notes: 'Keys 1 to 5 light the five places; point at the same ones on the real SSMS window if it is still on screen. The button is "Include Actual Execution Plan" on the toolbar, Ctrl+M. Nothing happens when it is pressed: the plan appears as a third tab with the next query that runs. The Messages text is what L3 prints in chapter 4. Messages and the plan button are used there. PostgreSQL: the same four moves in almost the same SQL, with psql or pgAdmin in place of SSMS. No detour here; the handout lists the differences.',
      },
      {
        kind: 'checkpoint', title: 'Tables, keys and four SQL moves',
        know: `Data lives in tables linked by keys, and four SQL moves answer most questions. One customer has ${fmt(CASE.bigCustomer)} orders.`,
        notes: 'No suspect card yet: we have a clue, not a verdict. For the roles, if there is time. Frontend: for any screen, ask which tables and columns feed it. DevOps: connect read-only and look at the tables behind the service you deploy. Bridge: somebody decided the tables look like this. Did they decide well? Planned clock: 0:15.',
      },
    ],
  },
];
