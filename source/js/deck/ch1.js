// Chapter 1. Relational basics (15 minutes, 1K rows).
//
// The pictures are rows of data: one table with its rules, two tables joined
// by a key, four tables walked from one order, what each SQL move does to six
// rows, the top five customers as bars, the SSMS window, and three slides on
// joins (what each join type returns, a join that counts a row twice, NULL),
// four queries that take two steps (HAVING, a subquery, a CTE, UNION), and
// one example each of a view, a stored procedure and a trigger.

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
  tree: ['BW05Demo', '  Tables', '    dbo.Customers', '    dbo.Orders', '      Columns', '      Keys', '      Indexes', '    dbo.OrderLines', '  Views', '  Programmability'],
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

// ---------- Join types: the same two tables, five results ----------
// A coupon is optional, so Orders.CouponId may be NULL. Order 1004 used none
// and coupon 3 was never used: one row without a partner on each side.
const none = () => cell('NULL', 'empty');
const COUPON_ORDERS = [['1003', '1'], ['1004', none()], ['1005', '2']];
const COUPONS = [['1', 'WELCOME10'], ['2', 'EID25'], ['3', 'FREESHIP']];
const LONE_ORDER = '1004', LONE_COUPON = '3';
const fade = (rows, id) => rows.map((r) => (r[0] === id ? r.map((c) => cell(c.t ?? c, 'out')) : r));
const PAIRS = [['1003', 'WELCOME10'], ['1005', 'EID25']];
const kept = (id) => cell(id, 'hit');
const joinSql = (kind) => `
SELECT o.OrderId, c.Code
FROM Orders AS o
${kind} Coupons AS c${kind.startsWith('CROSS') ? '' : ' ON c.CouponId = o.CouponId'};`;
const join = (label, kind, { lost = [], rows, say }) => ({
  label, say,
  code: { text: joinSql(kind), hl: [3] },
  tables: [
    { name: 'Orders', sub: 'left table', head: ['OrderId', 'CouponId'], rows: lost.includes('order') ? fade(COUPON_ORDERS, LONE_ORDER) : COUPON_ORDERS },
    { name: 'Coupons', sub: 'right table', head: ['CouponId', 'Code'], rows: lost.includes('coupon') ? fade(COUPONS, LONE_COUPON) : COUPONS },
    { name: 'Result', head: ['OrderId', 'Code'], rows },
  ],
});
const JOINS = {
  kind: 'tables', grid: '0.85fr 1fr 1fr',
  label: 'Orders and Coupons with three rows each. Order 1004 used no coupon, and the coupon FREESHIP was never used. Five join types return different rows from the same two tables.',
  views: [
    join('INNER', 'INNER JOIN', { lost: ['order', 'coupon'], rows: PAIRS, say: 'Only the pairs that match. Order 1004 and the coupon FREESHIP have no partner, so neither is in the result.' }),
    join('LEFT', 'LEFT JOIN', { lost: ['coupon'], rows: [PAIRS[0], [kept('1004'), none()], PAIRS[1]], say: 'Every row of the left table. Order 1004 is kept, and its coupon columns are NULL.' }),
    join('RIGHT', 'RIGHT JOIN', { lost: ['order'], rows: [...PAIRS, [none(), kept('FREESHIP')]], say: 'Every row of the right table. FREESHIP is kept, and its order columns are NULL.' }),
    join('FULL', 'FULL JOIN', { rows: [PAIRS[0], [kept('1004'), none()], PAIRS[1], [none(), kept('FREESHIP')]], say: 'Every row of both tables, paired where a pair exists.' }),
    join('CROSS', 'CROSS JOIN', { rows: COUPON_ORDERS.flatMap(([order]) => COUPONS.map(([, name]) => [order, name])), say: 'Every order with every coupon: 3 × 3 = 9 rows. There is no ON condition.' }),
  ],
};

// ---------- A join that counts a row twice ----------
const TWO_ORDERS = ORDERS.filter((r) => r[0] === '1003' || r[0] === '1004').map(([id, , , total]) => [id, total]);
const THEIR_LINES = LINES.filter((r) => r[0] === '1003' || r[0] === '1004');
const money = (n) => n.toFixed(2);
const TRUE_TOTAL = TWO_ORDERS.reduce((sum, [, total]) => sum + +total, 0);
const JOINED_TOTAL = THEIR_LINES.reduce((sum, [order]) => sum + +TWO_ORDERS.find(([id]) => id === order)[1], 0);
const twice = (order) => THEIR_LINES.filter((l) => l[0] === order).length > 1;
const FANOUT = {
  kind: 'tables', grid: '0.8fr 1fr 1.2fr',
  label: 'Orders 1003 and 1004 and their three order lines. Joined, order 1003 comes back twice, once per line, so a sum of the order totals counts it twice.',
  tables: [
    { name: 'Orders', head: ['OrderId', 'TotalAmount'], rows: TWO_ORDERS },
    { name: 'OrderLines', head: ['OrderId', 'ProductId', 'Qty'], rows: THEIR_LINES.map((l) => l.slice(0, 3)) },
    { name: 'Result', sub: 'one row per line', head: ['OrderId', 'TotalAmount', 'ProductId'], rows: THEIR_LINES.map(([order, product]) => [order, twice(order) ? cell(TWO_ORDERS.find(([id]) => id === order)[1], 'bad') : TWO_ORDERS.find(([id]) => id === order)[1], product]) },
  ],
  say: `The two orders are worth ${money(TRUE_TOTAL)}. Order 1003 has two lines, so its total is counted twice and the query reports ${money(JOINED_TOTAL)}.`,
  note: `Add up the lines with ${code('SUM(l.Qty * l.UnitPrice)')}, or total the orders before joining.`,
};

// ---------- NULL: five tests on three rows ----------
const test = (sql) => `<span class="vz-keep">${code(sql)}</span>`;   // a test stays on one line
const NULLS = {
  kind: 'tables', grid: '0.5fr 2fr',
  label: 'Three orders, one with no coupon, and five tests on the CouponId column. Not equal to 1 leaves out the order with no coupon, equal to NULL finds nothing, IS NULL finds it, and COUNT of the column skips it.',
  tables: [
    { name: 'Orders', head: ['OrderId', 'CouponId'], rows: COUPON_ORDERS },
    {
      name: 'Five tests on CouponId', text: true, head: ['Test', 'Returns', 'Why'],
      rows: [
        [test('WHERE CouponId = 1'), '1003', 'Order 1003 used coupon 1.'],
        [test('WHERE CouponId &lt;&gt; 1'), cell('1005', 'bad'), 'Order 1004 is left out: NULL compared with 1 is unknown.'],
        [test('WHERE CouponId = NULL'), cell('none', 'bad'), 'Nothing equals NULL, NULL included.'],
        [test('WHERE CouponId IS NULL'), cell('1004', 'hit'), 'The test made for a missing value.'],
        [test('COUNT(CouponId)'), '2', `Aggregates skip NULL. ${code('COUNT(*)')} gives 3.`],
      ],
    },
  ],
  say: 'A filter keeps a row only when its test is true. Unknown is not true, so the row is dropped.',
  note: 'A left join puts NULL in the right table’s columns wherever nothing matched.',
};

// ---------- Four queries in two steps: HAVING, a subquery, a CTE, UNION ----------
// Each button shows a query and the rows SQL Server 2022 returned for it on
// the six sample orders. The figures are worked out from the same rows.
const amount = (text) => Number(text.replace(/,/g, ''));
const shown = (n) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const BY_CUSTOMER = CUSTOMERS.map(([id, name]) => {
  const mine = ORDERS.filter((r) => r[1] === id);
  return { id, name, count: mine.length, total: mine.reduce((sum, r) => sum + amount(r[3]), 0) };
});
const AVERAGE = ORDERS.reduce((sum, r) => sum + amount(r[3]), 0) / ORDERS.length;
const MIN_ORDERS = 2;
const ORDER_AMOUNTS = ORDERS.map(([id, , , total]) => [id, total]);
const SHAPES = {
  kind: 'tables', grid: '1fr 1fr 1fr',
  label: 'Three queries on the six sample orders, each with the rows it returns: groups filtered with HAVING, a subquery that supplies the average, and UNION ALL that stacks two results.',
  views: [
    {
      label: 'HAVING',
      code: { mark: [4], text: `
SELECT CustomerId, COUNT(*) AS OrderCount
FROM Orders
GROUP BY CustomerId
HAVING COUNT(*) >= ${MIN_ORDERS};` },
      tables: [
        { name: 'Orders', head: ['OrderId', 'CustomerId'], rows: ORDERS.map(([id, customer]) => [id, customer]) },
        { name: 'Groups', sub: 'after GROUP BY', head: ['CustomerId', 'OrderCount'], rows: BY_CUSTOMER.map((c) => [c.id, String(c.count)].map((t) => (c.count >= MIN_ORDERS ? t : cell(t, 'out')))) },
        { name: 'Result', head: ['CustomerId', 'OrderCount'], rows: BY_CUSTOMER.filter((c) => c.count >= MIN_ORDERS).map((c) => [c.id, cell(String(c.count), 'hit')]) },
      ],
      say: 'WHERE removes rows before they are grouped. HAVING removes groups afterwards, so it can test a count or a sum.',
    },
    {
      label: 'Subquery',
      code: { mark: [3], text: `
SELECT OrderId, TotalAmount
FROM Orders
WHERE TotalAmount > (SELECT AVG(TotalAmount) FROM Orders);` },
      tables: [
        { name: 'Orders', head: ['OrderId', 'TotalAmount'], rows: ORDER_AMOUNTS.map(([id, total]) => [id, amount(total) > AVERAGE ? cell(total, 'soft') : total]) },
        { name: 'Inner query', sub: 'runs first', head: ['AVG(TotalAmount)'], rows: [[cell(AVERAGE.toFixed(2), 'hit')]] },
        { name: 'Result', head: ['OrderId', 'TotalAmount'], rows: ORDER_AMOUNTS.filter(([, total]) => amount(total) > AVERAGE) },
      ],
      say: `The query in brackets runs first and gives one number, ${AVERAGE.toFixed(2)}. The outer query then uses it like a typed value.`,
    },
    {
      label: 'UNION',
      code: { mark: [2], text: `
SELECT 'Customer' AS Kind, FullName AS Name FROM Customers
UNION ALL
SELECT 'Product', ProductName FROM Products;` },
      tables: [
        customers(),
        { name: 'Products', head: ['ProductId', 'ProductName'], rows: PRODUCTS.map(([id, name]) => [id, name]) },
        { name: 'Result', head: ['Kind', 'Name'], rows: [...CUSTOMERS.map(([, name]) => ['Customer', name]), ...PRODUCTS.map(([, name]) => ['Product', name])] },
      ],
      say: 'Two results with the same number of columns become one list. UNION ALL keeps every row. Plain UNION also removes duplicate rows, which is extra work.',
    },
  ],
};

// ---------- A CTE in three shapes: one step, a chain, a loop ----------
// All three were run on SQL Server 2022. The category rows exist only on this
// slide; every figure is worked out from the rows shown.
const SPEND_HEAD = ['CustomerId', 'Total'];
const AVG_SPEND = BY_CUSTOMER.reduce((sum, c) => sum + c.total, 0) / BY_CUSTOMER.length;
const CATEGORIES = [['1', 'Home', none()], ['2', 'Lighting', '1'], ['3', 'Desk lamps', '2'], ['4', 'Office', '1']];
const depthOf = (id) => {
  const parent = CATEGORIES.find((c) => c[0] === id)[2];
  return typeof parent === 'string' ? depthOf(parent) + 1 : 0;
};
const TREE = CATEGORIES.map(([id, name]) => ({ name, depth: depthOf(id) })).sort((a, b) => a.depth - b.depth || a.name.localeCompare(b.name));
const DEEPEST = Math.max(...TREE.map((c) => c.depth));
const round = (depth) => TREE.filter((c) => c.depth === depth).map((c) => c.name).join(', ');
const CTES = {
  kind: 'tables', grid: '1fr 1fr 1fr',
  label: 'A CTE in three shapes, each with the rows it returns: one named step joined to the customers, two steps where the second reads the first, and a step that repeats on its own result to walk a tree of categories.',
  views: [
    {
      label: 'Basic',
      code: { mark: [1, 2, 3, 4, 5], text: `
WITH Spend AS (
  SELECT CustomerId, SUM(TotalAmount) AS Total
  FROM Orders
  GROUP BY CustomerId
)
SELECT c.FullName, s.Total
FROM Spend AS s
JOIN Customers AS c ON c.CustomerId = s.CustomerId
ORDER BY s.Total DESC;` },
      tables: [
        { name: 'Spend', sub: 'the named step', head: SPEND_HEAD, rows: BY_CUSTOMER.map((c) => [c.id, cell(shown(c.total), 'soft')]) },
        customers(),
        { name: 'Result', head: ['FullName', 'Total'], rows: [...BY_CUSTOMER].sort((a, b) => b.total - a.total).map((c) => [c.name, shown(c.total)]) },
      ],
      say: 'WITH gives a query a name for the length of one statement. The steps then read from top to bottom.',
    },
    {
      label: 'Chained',
      code: { mark: [6, 7, 8], text: `
WITH Spend AS (
  SELECT CustomerId, SUM(TotalAmount) AS Total
  FROM Orders
  GROUP BY CustomerId
),
Average AS (
  SELECT AVG(Total) AS AvgTotal FROM Spend
)
SELECT s.CustomerId, s.Total
FROM Spend AS s
CROSS JOIN Average AS a
WHERE s.Total > a.AvgTotal;` },
      tables: [
        { name: 'Spend', sub: 'step 1', head: SPEND_HEAD, rows: BY_CUSTOMER.map((c) => [c.id, c.total > AVG_SPEND ? cell(shown(c.total), 'soft') : shown(c.total)]) },
        { name: 'Average', sub: 'step 2, reads Spend', head: ['AvgTotal'], rows: [[cell(shown(AVG_SPEND), 'hit')]] },
        { name: 'Result', head: SPEND_HEAD, rows: BY_CUSTOMER.filter((c) => c.total > AVG_SPEND).map((c) => [c.id, shown(c.total)]) },
      ],
      say: 'One WITH can hold several steps, separated by commas. Each step can read the steps above it as if they were tables.',
    },
    {
      label: 'Recursive',
      grid: '1.3fr 1.05fr 0.9fr',
      code: { mark: [5, 6, 7, 8], text: `
WITH Tree AS (
  SELECT CategoryId, Name, 0 AS Depth
  FROM Categories
  WHERE ParentId IS NULL
  UNION ALL
  SELECT c.CategoryId, c.Name, t.Depth + 1
  FROM Categories AS c
  JOIN Tree AS t ON c.ParentId = t.CategoryId
)
SELECT Name, Depth FROM Tree
ORDER BY Depth, Name;` },
      tables: [
        { name: 'Categories', head: ['CategoryId', 'Name', 'ParentId'], rows: CATEGORIES },
        {
          name: 'Tree', sub: 'grows each round', head: ['Round', 'Rows added'],
          rows: [...Array.from({ length: DEEPEST + 1 }, (_, depth) => [depth === 0 ? 'Start' : String(depth), cell(round(depth), 'soft')]), [String(DEEPEST + 1), cell('none', 'out')]],
        },
        { name: 'Result', head: ['Name', 'Depth'], rows: TREE.map((c) => [c.name, String(c.depth)]) },
      ],
      say: 'The first SELECT runs once and finds the root. The second runs again on the rows found in the round before, and stops when a round adds none.',
    },
  ],
};

// ---------- A view, a stored procedure, a trigger: one example each ----------
// Each button shows the definition, the statement that uses it (the marked line)
// and the rows afterwards. All three were run on SQL Server 2022.
const [kaziId, kaziName] = CUSTOMERS[0];
const usedBy = (coupon) => COUPON_ORDERS.filter(([, c]) => c === coupon).length;
const [lampId, , lampPrice] = PRODUCTS[0];
const NEW_PRICE = '31.00';
const OBJECTS = {
  kind: 'tables',
  label: 'One example each of a view, a stored procedure and a trigger: its definition, the statement that uses it, and the rows afterwards.',
  views: [
    {
      label: 'View',
      code: { mark: [6], text: `
CREATE VIEW OrderSummary AS
SELECT o.OrderId, c.FullName, o.TotalAmount
FROM Orders AS o
JOIN Customers AS c ON c.CustomerId = o.CustomerId;

SELECT * FROM OrderSummary WHERE FullName = '${kaziName}';` },
      tables: [{ name: 'Result', sub: 'read like a table', wide: true, head: ['OrderId', 'FullName', 'TotalAmount'], rows: ORDERS.filter((r) => r[1] === kaziId).map(([id, , , total]) => [id, kaziName, total]) }],
      say: 'A view stores the query and no rows. Each read runs the query again on the current data.',
      note: 'An indexed view in SQL Server, or a materialized view in PostgreSQL, does store the rows.',
    },
    {
      label: 'Stored procedure',
      code: { mark: [9], text: `
CREATE PROCEDURE ApplyCoupon @OrderId int, @CouponId int AS
BEGIN
  UPDATE Orders SET CouponId = @CouponId
  WHERE OrderId = @OrderId;
  UPDATE Coupons SET TimesUsed = TimesUsed + 1
  WHERE CouponId = @CouponId;
END;

EXEC ApplyCoupon @OrderId = ${LONE_ORDER}, @CouponId = ${LONE_COUPON};` },
      tables: [
        { name: 'Orders', sub: 'after the call', head: ['OrderId', 'CouponId'], rows: COUPON_ORDERS.map(([id, coupon]) => [id, id === LONE_ORDER ? { ...cell(LONE_COUPON, 'hit'), was: 'NULL' } : coupon]) },
        { name: 'Coupons', sub: 'after the call', head: ['CouponId', 'Code', 'TimesUsed'], rows: COUPONS.map(([id, name]) => [id, name, id === LONE_COUPON ? { ...cell(String(usedBy(id) + 1), 'hit'), was: String(usedBy(id)) } : String(usedBy(id))]) },
      ],
      say: 'One call from the application runs both statements on the server. The SQL lives in the database, outside the application code and its pull requests.',
      note: 'A login can be allowed to run the procedure without access to the tables.',
    },
    {
      label: 'Trigger',
      code: { mark: [8], text: `
CREATE TRIGGER LogPriceChange ON Products AFTER UPDATE AS
INSERT INTO PriceHistory (ProductId, OldPrice, NewPrice)
SELECT d.ProductId, d.Price, i.Price
FROM deleted AS d
JOIN inserted AS i ON i.ProductId = d.ProductId
WHERE i.Price <> d.Price;

UPDATE Products SET Price = ${NEW_PRICE} WHERE ProductId = ${lampId};` },
      tables: [
        { name: 'Products', sub: 'changed by the UPDATE', head: ['ProductId', 'ProductName', 'Price'], rows: PRODUCTS.map((p) => (p[0] === lampId ? [p[0], p[1], { ...cell(NEW_PRICE, 'soft'), was: lampPrice }] : p)) },
        { name: 'PriceHistory', sub: 'written by the trigger', flow: true, head: ['ProductId', 'OldPrice', 'NewPrice'], rows: [[lampId, lampPrice, NEW_PRICE].map((t) => cell(t, 'hit'))] },
      ],
      say: 'The UPDATE names one table. The trigger writes to a second one in the same transaction, and nothing in the application code shows it.',
      note: `${code('deleted')} and ${code('inserted')} hold the changed rows as they were before and after.`,
    },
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
        live: 'L1-tour.sql', steps: 'steps 1 to 4',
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
    ],
  },
  {
    chapter: 1, title: 'Joins and NULL',
    slides: [
      {
        title: 'The join type decides which rows come back',
        script: 'X9-small-examples.sql', steps: 'part 1, step 1', expect: 'Run step 0 of part 1 first. It works in tempdb, so the demo database is not touched. The five joins return 2, 3, 3, 4 and 9 rows.',
        term: 'Join types: inner, outer, cross',
        define: 'An inner join returns only the pairs of rows that match. An outer join (left, right or full) also keeps the rows that have no match and fills the missing side with NULL. A cross join pairs every row with every row.',
        text: 'The tour used the plain join, which is an inner join. The types differ in what happens to a row with no match.',
        viz: JOINS,
        notes: 'About a minute. A coupon is optional, so Orders.CouponId may be empty: order 1004 used none, and the coupon FREESHIP was never used. Each side has one row without a partner, and the five buttons show what each join does with it. The faded rows are the ones that do not come back. INNER is what a plain JOIN means: the order without a coupon disappears. That is the usual cause of "this row is missing from the list". LEFT keeps every order, and is the one to use when the other table is optional. RIGHT is LEFT with the tables swapped, and is rarely written. FULL keeps both sides and is used to compare two lists, such as payments against orders. CROSS has no ON condition and pairs every row with every row: a forgotten join condition turns 1,000 rows and 1,000 rows into a million. If asked about a self join: it is a table joined to itself, such as a category and its parent category.',
      },
      {
        title: 'A join can count a row twice',
        script: 'X9-small-examples.sql', steps: 'part 1, step 2', expect: 'Run step 0 of part 1 first. It works in tempdb, so the demo database is not touched. 125.00 after the join, 91.50 without it.',
        term: 'Join fan-out',
        define: 'A join to the many side of a relationship returns the row once per match. Sums and counts taken after the join then count it several times.',
        text: 'An order joined to its lines comes back once per line. A total taken after the join counts it once per line as well.',
        codeFirst: true,
        code: { text: `
SELECT SUM(o.TotalAmount) AS Revenue    -- ${money(JOINED_TOTAL)}
FROM Orders AS o
JOIN OrderLines AS l ON l.OrderId = o.OrderId;` },
        viz: FANOUT,
        notes: 'Thirty seconds. This is the most common reason a report shows a number that is too high. The join is correct: order 1003 has two lines, so there are two result rows. The mistake is summing a column of the one side after the join. Two repairs: add up the lines, or total the orders before joining. For counts the repair is COUNT(DISTINCT o.OrderId). A sign to look for in a pull request: SUM or COUNT over a column of one table, in a query that also joins a table with many rows per key.',
      },
      {
        title: 'NULL means unknown',
        script: 'X9-small-examples.sql', steps: 'part 1, step 3', expect: 'Run step 0 of part 1 first. It works in tempdb, so the demo database is not touched. The five tests return 1003, then 1005, then no rows, then 1004, then 2 and 3.',
        term: 'NULL: three-valued logic',
        define: 'NULL marks a missing value. A comparison with NULL is neither true nor false: it is unknown, and WHERE keeps only the rows where the test is true. Test for a missing value with IS NULL.',
        text: 'Order 1004 has no coupon, so its CouponId is NULL: a missing value. Comparing anything with it gives unknown.',
        viz: NULLS,
        notes: 'About 40 seconds. NULL is a missing value, and it is different from 0 and from an empty string. Any comparison with it gives unknown, and WHERE keeps a row only when the test is true. Read rows 2 and 3: asking for "not coupon 1" leaves out the order that has no coupon, and "= NULL" matches nothing. IS NULL and IS NOT NULL are the tests that work. Aggregates skip NULL: COUNT of a column counts only the rows where it has a value. If asked: NOT IN with a list that contains a NULL returns no rows at all. Frontend: a null in a JSON response usually starts here, and the API should say whether it means "none" or "not known".',
      },
    ],
  },
  {
    chapter: 1, title: 'Queries in two steps',
    slides: [
      {
        title: 'Some questions need two steps',
        script: 'X9-small-examples.sql', steps: 'part 2, steps 1 to 3', expect: 'Run step 0 of part 2 first. It works in tempdb, so the demo database is not touched. Two groups, then the two orders above 309.92, then five stacked rows.',
        term: 'HAVING, subquery, UNION',
        define: 'HAVING filters groups after GROUP BY. A subquery is a query used inside another query. UNION stacks the rows of two queries into one result.',
        text: 'The four moves of the tour answer a question in one step. These three build an answer out of another answer.',
        viz: SHAPES,
        notes: 'About a minute; two buttons are enough if time is short. All three queries were run on SQL Server 2022, and the rows are what came back. HAVING: a condition on a plain column belongs in WHERE, because it removes rows before the grouping work is done. HAVING is for a condition on the group, such as a count or a sum. Subquery: this one returns a single value. A subquery can also return a list for IN, or be tested with EXISTS. One that refers to the outer row is called correlated and is worked out per outer row, unless the optimizer turns it into a join. NOT IN with a list that holds a NULL returns nothing, as on the NULL slide. UNION: both queries need the same number of columns with matching types, and the column names come from the first. Use UNION ALL unless duplicates have to go. INTERSECT and EXCEPT are written the same way, for the rows in both results or only in the first.',
      },
      {
        title: 'A CTE can be one step, a chain or a loop',
        script: 'X9-small-examples.sql', steps: 'part 2, steps 4 to 6', expect: 'Run step 0 of part 2 first. It works in tempdb, so the demo database is not touched. Three customers by spend, then 42 with 1730.00, then four categories with their depth.',
        term: 'CTE: basic, chained, recursive',
        define: 'A CTE (common table expression) is a query given a name with WITH, for one statement. Several can be chained in one WITH, each reading the ones above it. A recursive CTE reads its own result, round after round, which is how SQL walks a tree.',
        text: 'WITH gives a step a name. One statement can hold one step, several in a row, or one that repeats on its own result.',
        viz: CTES,
        notes: 'About a minute. All three were run on SQL Server 2022. Basic: a two-step question written as a named step. It is the repair for the slide where a join counted an order twice: total the orders in a CTE, then join. In SQL Server a CTE is not stored, so a CTE used twice runs twice. Chained: one WITH, the CTEs separated by commas. This one totals the spend per customer, averages those totals, then keeps the customers above the average. Recursive: two SELECTs joined by UNION ALL. The first runs once and gives the starting rows. The second joins the table to the rows found in the round before, and repeats until a round adds nothing. Typical uses are a category tree and a chain of managers. SQL Server stops with an error after 100 rounds by default (MAXRECURSION), which matters when the data has a cycle. PostgreSQL and MySQL write WITH RECURSIVE.',
      },
    ],
  },
  {
    chapter: 1, title: 'Views, procedures and triggers',
    slides: [
      {
        title: 'A database also stores queries and code',
        script: 'X9-small-examples.sql', steps: 'part 2, steps 7 to 9', expect: 'Run step 0 of part 2 first. It works in tempdb, so the demo database is not touched. Three orders of Kazi Traders, then order 1004 with coupon 3, then one row in PriceHistory.',
        term: 'Views, stored procedures, triggers',
        define: 'A view is a saved SELECT that is read like a table. A stored procedure is named SQL that the application calls with parameters. A trigger is SQL that the database runs by itself when rows of a table are inserted, updated or deleted.',
        text: 'Tables hold the data. These three hold a query or code, and SSMS lists them in the same tree as the tables.',
        viz: OBJECTS,
        notes: 'About a minute. All three examples were run on SQL Server 2022, and the rows shown are what came back. View: a saved query. It holds no rows, so it is always current and exactly as fast as its query. Use it to give a report or another team a stable shape, or to hide columns. A view built on a view built on a view is a common place for a slow query to hide. Stored procedure: SQL kept in the database and called by name. One round trip runs several statements, and a login can be allowed to run the procedure without touching the tables. The cost is logic that lives outside the application code, with its own release, tests and review. A common split: business rules in the application, procedures for heavy batch work and reports. The two updates in this one belong in one transaction, which is chapter 3. Trigger: it runs inside the same transaction as the statement that fired it, so it makes the write slower and can make it fail. In SQL Server it fires once per statement, and the deleted and inserted tables hold every changed row. The usual use is an audit trail. When a simple UPDATE is slow or deadlocks, look for triggers on the table. If asked about EF Core: since version 7 a table with a trigger has to be declared with HasTrigger, or SaveChanges fails. PostgreSQL has all three; procedures there are usually written as functions.',
      },
      {
        kind: 'checkpoint', title: 'Tables, keys and four SQL moves',
        know: `Data lives in tables linked by keys. Four SQL moves answer most questions, and the join type decides which rows come back. One customer has ${fmt(CASE.bigCustomer)} orders.`,
        notes: 'No suspect card yet: we have a clue, not a verdict. For the roles, if there is time. Frontend: for any screen, ask which tables and columns feed it. DevOps: connect read-only and look at the tables behind the service you deploy. Bridge: somebody decided the tables look like this. Did they decide well? Planned clock: 0:20.',
      },
    ],
  },
];
