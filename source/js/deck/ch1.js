// Chapter 1. Relational basics (10 minutes, 1K rows).

import { CASE, fmt, diagram } from './case.js';

// ---------- Picture: the four core Orders tables ----------
// An arrow runs from the table that holds a foreign key to the table the key
// refers to. Orders stands at the top with Customers and OrderLines below it
// on either side. Products is at the bottom, directly below Orders on screen,
// so it never carries a tag.
const orders = (o = {}) => ({ x: 0, y: 0, title: 'Orders', sub: 'who, when, total', tone: 'd', ...o });
const customers = (o = {}) => ({ x: 0, y: 2.5, title: 'Customers', sub: 'name, email', tone: 'a', ...o });
const lines = (o = {}) => ({ x: 2.5, y: 0, title: 'OrderLines', sub: 'qty, unit price', tone: 'c', ...o });
const products = (o = {}) => ({ x: 2.5, y: 2.5, title: 'Products', sub: 'name, price', tone: 'b', ...o });
const toCustomer = (flow = false) => ({ toCustomer: { from: 'orders', to: 'customers', flow } });
const fromLines = { toOrder: { from: 'lines', to: 'orders', flow: true }, toProduct: { from: 'lines', to: 'products', flow: true } };

// The first columns of the case-file table. Chapter 2 reads the whole of it.
const ORDERS_TABLE = `
CREATE TABLE Orders (
  OrderId    bigint    NOT NULL PRIMARY KEY,
  CustomerId int       NOT NULL,
  OrderDate  datetime2 NOT NULL,
  ... );            -- more columns follow`;

export const ch1 = [
  {
    chapter: 1, title: 'Tables and keys',
    createScene: diagram('The four core Orders tables, with an arrow from each foreign key to the table it refers to'),
    slides: [
      {
        title: 'A table is a spreadsheet with rules',
        term: 'Table, column, data type',
        define: 'A table holds rows of one kind of thing. Every column has a data type and may carry constraints such as NOT NULL. All the tables, columns, keys and rules together are the schema.',
        text: 'Rows and columns, but every column has a type, and the database refuses a row that breaks one.',
        code: { text: ORDERS_TABLE },
        state: { nodes: { orders: orders({ cls: 'is-active', tag: 'one row per order', tagTone: 'accent' }) }, links: {} },
        notes: 'Start from what everyone knows: a spreadsheet. The difference is the rules. A date column only takes dates, NOT NULL means the cell cannot be left empty, and the database enforces this for every program that writes to it, not only ours. This is the Orders table of the case file; chapter 2 reads its remaining columns. The counter at the top says 1K rows: at this size everything is fast, whatever the design.',
      },
      {
        title: 'The primary key names one row',
        term: 'Primary key',
        define: 'The column, or set of columns, that identifies exactly one row. It is unique and never empty. Every table should have one.',
        text: 'No two rows share an <code>OrderId</code>, and it is never empty. <code>GET /orders/1001</code> asks for exactly one row.',
        code: { text: ORDERS_TABLE, hl: [2] },
        state: { nodes: { orders: orders({ cls: 'is-active', tag: 'PK: OrderId', tagTone: 'accent' }) }, links: {} },
        notes: 'The primary key is how every other table, and every URL, refers to a row. The fast endpoint of the case file looks a row up by this key. Chapter 4 shows why that lookup never slowed down. Which type to give an ID is a chapter 2 decision.',
      },
      {
        title: 'A foreign key points at another row',
        term: 'Foreign key',
        define: 'A column that holds the primary key of a row in another table. The database refuses a value that points at no row. That guarantee is called referential integrity.',
        text: '<code>Orders.CustomerId</code> holds the key of one customer row. An order for a customer who does not exist is refused.',
        code: { text: `
ALTER TABLE Orders ADD FOREIGN KEY (CustomerId)
  REFERENCES Customers (CustomerId);
-- No such customer? The INSERT fails: error 547` },
        state: { nodes: { orders: orders({ cls: 'is-active', tag: 'FK: CustomerId', tagTone: 'accent' }), customers: customers({ tag: 'PK: CustomerId' }) }, links: toCustomer(true) },
        notes: 'Read every arrow today the same way: it starts at the table that holds the key and points at the table the key refers to. The order row does not copy the customer name. It stores the customer number, and the name is looked up when needed. That lookup is the join in the SQL tour.',
      },
      {
        title: 'Four tables, three foreign keys',
        term: 'Schema and ER diagram',
        define: 'An entity-relationship (ER) diagram draws the schema: one box per table, one arrow per foreign key.',
        text: 'An order line is one product on one order. It points two ways: at its order and at its product. Every arrow starts at the table that holds the key.',
        state: { nodes: { orders: orders(), customers: customers(), lines: lines({ cls: 'is-active', tag: '2 foreign keys', tagTone: 'accent' }), products: products() }, links: { ...toCustomer(), ...fromLines } },
        notes: 'The core of the Orders database, the same domain as the BW-02 sample endpoint and the BW-04 sample solution. Read it aloud once along the arrows: a line belongs to one order and names one product; an order belongs to one customer. Other systems call this table OrderItems, OrderDetails or line items: the same thing. Categories and stock join in chapters 2 and 3. Next: ask this data four questions, live.',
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
        text: 'Each query asks December’s data one question.',
        live: 'L1-tour.sql',
        table: {
          head: ['Move', 'Question', 'Clue'],
          rows: [
            ['Filter <code>WHERE</code>', 'Which orders were placed on the worst day?', 'Each row carries a <code>CustomerId</code>, not a name.'],
            ['Join <code>JOIN</code>', 'Who placed them?', 'The name comes from <code>Customers</code>, through the key.'],
            ['Group <code>GROUP BY</code>', 'Who orders the most? Top five.', `<b>One customer has ${fmt(CASE.bigCustomer)} orders.</b>`],
            ['Join and group', 'Which category earns the most?', 'The moves combine: one question, several tables.'],
          ],
          hl: 2,
        },
        aside: '<code>SELECT *</code> is the reply-all of SQL: everyone gets everything, and nobody asked for it.',
        notes: `LIVE L1. Switch to SSMS and open L1-tour.sql. Say once that the demo database is a copy of December’s data: five million orders. The counter at the top follows the story of the table growing, so it still reads 1K here. Select one query at a time and press F5; read its question aloud first. Before the third query, ask the chat to guess how many orders the busiest customer has. The answer, ${fmt(CASE.bigCustomer)}, is the clue to keep: it returns in chapters 4 and 6. The joke is optional: it fits when you point out that these queries name the columns they want. If SSMS does not answer within 30 seconds, go to the next slide, which shows the third query and its result.`,
      },
      {
        title: 'One customer is not like the others',
        text: 'Group the orders by customer, count each group, keep the top five.',
        figure: { value: CASE.bigCustomer, label: 'orders held by customer 7, in December’s data' },
        code: [
          {
            title: 'Orders per customer, top five',
            text: `
SELECT TOP (5) CustomerId, COUNT(*) AS OrderCount
FROM Orders
GROUP BY CustomerId
ORDER BY OrderCount DESC;`,
          },
          {
            title: 'Output', lang: 'text', hl: [3],
            text: `
CustomerId   OrderCount
----------   ----------
         7       ${CASE.bigCustomer}
         1           50
     15983           50
     37201           50
     41584           50`,
          },
        ],
        notes: `Fallback for L1 if SSMS did not cooperate. Pause here either way, because this is the clue of the chapter. The output is the real result from the demo database: every other customer holds 48 to 50 orders (customer 4242, used in chapter 4, holds ${CASE.ordinary}); customer 7 holds ${fmt(CASE.bigCustomer)}. Do not explain yet why that matters. It comes back as the large customer in chapter 4 and as the hot shard in chapter 6. The other three queries are in the script for anyone who wants to run them later.`,
      },
    ],
  },
  {
    chapter: 1, title: 'SSMS in one picture',
    slides: [
      {
        title: 'Five places to look in SSMS',
        text: 'PostgreSQL runs almost the same SQL. Its tool, pgAdmin, has the same five places.',
        table: {
          rows: [
            ['Object Explorer', 'The tree on the left: databases, tables, columns, keys, indexes.'],
            ['Query window', 'Where the SQL is. Select one statement, press F5, and only that runs.'],
            ['Results', 'The rows that came back, as a grid.'],
            ['Messages', 'Row counts, errors, and how many pages a query read.'],
            ['Execution plan button', 'Shows the route the database took to answer a query.'],
          ],
          hl: 4,
        },
        notes: 'Point at each of the five on the real SSMS window if it is still on screen; otherwise this slide is enough. The button is "Include Actual Execution Plan" on the toolbar, Ctrl+M. Nothing happens when it is pressed: the plan appears with the next query that runs. Messages and the plan button are used in chapter 4, in L3. PostgreSQL: the same four moves in almost the same SQL, with psql or pgAdmin in place of SSMS. No detour here; the handout lists the differences.',
      },
      {
        kind: 'checkpoint', title: 'Tables, keys and four SQL moves',
        know: `Data lives in tables linked by keys, and four SQL moves answer most questions. One customer has ${fmt(CASE.bigCustomer)} orders.`,
        notes: 'No suspect card yet: we have a clue, not a verdict. For the roles, if there is time. Frontend: for any screen, ask which tables and columns feed it. DevOps: connect read-only and look at the tables behind the service you deploy. Bridge: somebody decided the tables look like this. Did they decide well? Planned clock: 0:15.',
      },
    ],
  },
];
