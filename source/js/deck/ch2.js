// Chapter 2. Designing tables (18 minutes, 10K rows).
//
// The chapter opens with the order of thinking: six questions, then the Orders
// tables built up over six slides, one question per slide. The sections after
// that take steps 3 to 6 in detail and carry their step above the title.
// Every picture is a few rows of data. The three relationships are shown by
// counting how often one key appears on each side. Normalization is shown by
// changing an email in a table that copies it, and in one that does not.

import { CASE, CUSTOMERS, ORDERS, PRODUCTS, LINES, code, seg, lit } from './case.js';

const cell = (t, tone, sub) => ({ t, tone, sub });
const is = (id) => (r) => r[0] === id;

// ---------- Relationships: count the key on each side ----------
const TWO_CUSTOMERS = [CUSTOMERS[2], CUSTOMERS[0]];                                   // 42 and 7
const SOME_ORDERS = ORDERS.slice(0, 4).map(([id, customer, , total]) => [id, customer, total]);
const CATEGORIES = [['3', 'Lighting'], ['8', 'Office'], ['12', 'Stationery']];
const PAIRS = [['501', '3'], ['501', '8'], ['502', '8'], ['502', '12']];
const names = PRODUCTS.map(([id, name]) => [id, name]);
const relationship = (at) => ({
  kind: 'tables', at,
  label: 'Sample rows for each kind of relationship. One-to-one: a key appears once on each side. One-to-many: once on one side, many times on the other. Many-to-many: a table in between holds one row per pair.',
  views: [
    {
      label: 'One-to-one',
      tables: [
        { name: 'Customers', head: ['CustomerId', 'FullName'], rows: lit(TWO_CUSTOMERS, (r, i, j) => r[0] === '42' && j === 0) },
        { name: 'CustomerProfiles', head: ['CustomerId', 'DateOfBirth', 'MarketingOptIn'], rows: [[cell('42', 'hit'), '1991-03-14', '1']] },
      ],
      say: 'The key 42 appears once on each side: one customer, at most one profile.',
    },
    {
      label: 'One-to-many',
      tables: [
        { name: 'Customers', head: ['CustomerId', 'FullName'], rows: lit(TWO_CUSTOMERS, (r, i, j) => r[0] === '42' && j === 0) },
        { name: 'Orders', head: ['OrderId', 'CustomerId', 'TotalAmount'], rows: lit(SOME_ORDERS, (r, i, j) => r[1] === '42' && j === 1) },
      ],
      say: 'The key 42 appears once in Customers and on every one of her orders. The customer row lists nothing.',
    },
    {
      label: 'Many-to-many', grid: '1.15fr 1fr 1fr',
      tables: [
        { name: 'Products', head: ['ProductId', 'ProductName'], rows: lit(names, is('501')) },
        { name: 'ProductCategories', head: ['ProductId', 'CategoryId'], rows: lit(PAIRS, is('501')) },
        { name: 'Categories', head: ['CategoryId', 'CategoryName'], rows: lit(CATEGORIES, (r) => r[0] !== '12', 'soft') },
      ],
      say: 'Desk Lamp is in two categories: two rows in the middle table. Office holds two products the same way.',
    },
    {
      label: 'A link with data', grid: '0.8fr 1.5fr 1fr',
      tables: [
        { name: 'Orders', head: ['OrderId', 'CustomerId'], rows: ORDERS.slice(2, 5).map(([id, customer]) => [id, customer]) },
        { name: 'OrderLines', head: ['OrderId', 'ProductId', 'Qty', 'UnitPrice'], rows: lit(LINES, (r, i, j) => j > 1, 'soft') },
        { name: 'Products', head: ['ProductId', 'ProductName'], rows: names },
      ],
      say: 'OrderLines joins orders and products the same way, and adds facts about the pair: how many, and at what price.',
    },
  ],
});

// ---------- The design routine: six questions in order ----------
const QUESTIONS = [
  ['What must the app do?', 'The screens, and what each one reads and writes'],
  ['Which things exist on their own?', 'The tables'],
  ['How do we point at one of each?', 'The primary keys'],
  ['How do they connect?', 'Foreign keys, and tables in between'],
  ['Where does each fact live?', 'The table that owns each column'],
  ['What must never be true, and what grows?', 'Constraints, types and indexes'],
];
const ask = (n) => QUESTIONS[n - 1][0];
const stepOf = (n) => `Step ${n} of ${QUESTIONS.length}`;
const SIX = {
  kind: 'cells', text: true, side: QUESTIONS.map((q, i) => i + 1), head: ['Ask', 'The answer gives'], rows: QUESTIONS,
  label: 'Six questions for designing tables, in order: what the app must do, which things exist on their own, how to point at one of each, how they connect, where each fact lives, and what must never be true and what grows.',
};

// Step 1: what the app must do.
const SCREENS = {
  kind: 'cells', text: true, head: ['Screen', 'Reads', 'Writes'],
  rows: [
    ['Order history of one customer', `That customer’s newest ${CASE.page} orders`, 'Nothing'].map((t) => cell(t, 'soft')),
    ['Checkout', 'Product names and prices', 'One order and its lines'],
    ['Product page', 'One product and its categories', 'Nothing'],
  ],
  say: 'The order history is the screen opened most often. Step 6 comes back to it.',
  label: 'Three screens of the Orders app and what each reads and writes: the order history of one customer, checkout, and the product page.',
};

// Steps 2 to 5: the Orders tables, built up one step per slide. Order 1003 and
// its customer stand for every row. A null keeps a place free for a table that
// arrives at step 4.
const KAZI = ['7', 'Kazi Traders', 'accounts@kazi.example'];
const ORDER_1003 = ['1003', '7', '2026-12-09'];
const LINES_1003 = LINES.filter(is('1003'));
const TWO_CATEGORIES = CATEGORIES.slice(0, 2);
const THREE_PAIRS = PAIRS.slice(0, 3);
const mark = (rows, tone, ...cols) => lit(rows, (r, i, j) => cols.includes(j), tone);
const without = (rows, col) => rows.map((r) => r.filter((t, j) => j !== col));
const table = (name, head, rows, fresh) => ({ name, head, rows, fresh });
const COLS = {
  customers: ['CustomerId', 'FullName', 'Email'], orders: ['OrderId', 'CustomerId', 'OrderDate'],
  products: ['ProductId', 'ProductName', 'Price'], categories: ['CategoryId', 'CategoryName'],
  lines: ['OrderId', 'ProductId', 'Qty', 'UnitPrice'], pairs: ['ProductId', 'CategoryId'],
};
const BUILD = {
  2: {
    tables: [
      table('Customers', COLS.customers.slice(1), without([KAZI], 0), true),
      table('Orders', ['OrderDate'], [[ORDER_1003[2]]], true),
      table('Products', COLS.products.slice(1), without(PRODUCTS, 0), true),
      null,
      table('Categories', ['CategoryName'], without(TWO_CATEGORIES, 0), true),
      null,
    ],
    say: 'Four tables, each holding only what describes the thing itself.',
    label: 'Four tables with one or two sample rows: Customers with name and email, Orders with a date, Products with name and price, Categories with a name. No keys yet.',
  },
  3: {
    tables: [
      table('Customers', COLS.customers, mark([KAZI], 'hit', 0)),
      table('Orders', ['OrderId', 'OrderDate'], mark(without([ORDER_1003], 1), 'hit', 0)),
      table('Products', COLS.products, mark(PRODUCTS, 'hit', 0)),
      null,
      table('Categories', COLS.categories, mark(TWO_CATEGORIES, 'hit', 0)),
      null,
    ],
    say: 'Every other table, and every URL, refers to a row by this value.',
    label: 'The same four tables, each with an id column added in front: CustomerId, OrderId, ProductId, CategoryId.',
  },
  4: {
    tables: [
      table('Customers', COLS.customers, mark([KAZI], 'soft', 0)),
      table('Orders', COLS.orders, mark([ORDER_1003], 'hit', 1)),
      table('Products', COLS.products, mark(PRODUCTS, 'soft', 0)),
      table('OrderLines', COLS.lines.slice(0, 3), mark(without(LINES_1003, 3), 'hit', 0, 1), true),
      table('Categories', COLS.categories, mark(TWO_CATEGORIES, 'soft', 0)),
      table('ProductCategories', COLS.pairs, mark(THREE_PAIRS, 'hit', 0, 1), true),
    ],
    say: 'Each order stores its customer’s key. Orders and products are many on both sides, so OrderLines holds one row per pair.',
    label: 'Six tables. Orders now stores a CustomerId. OrderLines, with OrderId, ProductId and Qty, sits between Orders and Products. ProductCategories, with ProductId and CategoryId, sits between Products and Categories.',
  },
  5: {
    tables: [
      table('Customers', COLS.customers, mark([KAZI], 'hit', 2)),
      table('Orders', COLS.orders, [ORDER_1003]),
      table('Products', COLS.products, mark(PRODUCTS, 'soft', 2)),
      table('OrderLines', COLS.lines, mark(LINES_1003, 'hit', 3)),
      table('Categories', COLS.categories, TWO_CATEGORIES),
      table('ProductCategories', COLS.pairs, THREE_PAIRS),
    ],
    say: 'The email lives on the customer. The price paid is a fact about the order line, so it stays there when the product price changes.',
    label: 'The six tables with two places marked: the email, stored once on the customer row, and a UnitPrice column added to OrderLines, holding the price paid.',
  },
};
const build = (n) => ({ kind: 'tables', build: 'orders-tables', ...BUILD[n] });

// Step 6: what must never be true.
const RULES = {
  kind: 'cells', text: true, head: ['It must never happen', 'What prevents it'],
  rows: [
    ['An order for a customer who does not exist', code('FOREIGN KEY')],
    ['Two customers with the same email', code('UNIQUE')],
    ['An order line with a quantity of 0', code('CHECK (Qty > 0)')],
    ['An order with no date', code('NOT NULL')],
    ['An amount that loses cents', `${code('decimal')} as the type`],
  ],
  say: 'Customers and Products stay small. Orders and OrderLines grow with every sale, and the order history reads them.',
  label: 'Five things that must never happen and the rule in the schema that prevents each: a foreign key, a unique constraint, a check constraint, NOT NULL, and decimal as the type for money.',
};

// ---------- A copied email, before and after it changes ----------
const copies = (emails, tones = []) => ['1001', '1002', '1017', '1023'].map((id, i) => [id, 'Nadia Rahman', cell(emails[i], tones[i] ?? ''), ['1,250.00', '480.00', '18.50', '42.00'][i]]);
const OLD = 'nadia@old.example', NEW = 'nadia@new.example';
const ANOMALY = {
  kind: 'cells', data: true, head: ['OrderId', 'CustomerName', 'CustomerEmail', 'TotalAmount'],
  title: 'A bad version of Orders: four of one customer’s 500 rows',
  label: 'An Orders table that copies the customer’s name and email onto every order. After the email changes, 499 rows hold the new address and one still holds the old one.',
  views: [
    { label: 'Before', rows: copies([OLD, OLD, OLD, OLD]), say: 'Name and email are copied onto every one of her 500 orders.' },
    { label: 'She changes her email', rows: copies([NEW, NEW, OLD, NEW], ['soft', 'soft', 'bad', 'soft']), say: '499 rows changed and one was missed. The database now holds two answers, and both look valid.' },
  ],
};

// ---------- The same facts, each stored once ----------
const nadia = (email, tone) => [['42', 'Nadia Rahman', cell(email, tone)]];
const herOrders = [['1001', '42', '1,250.00'], ['1002', '42', '480.00'], ['1017', '42', '18.50']];
const once = (email, tone) => [
  { name: 'Customers', head: ['CustomerId', 'FullName', 'Email'], rows: nadia(email, tone) },
  { name: 'Orders', head: ['OrderId', 'CustomerId', 'TotalAmount'], rows: herOrders },
];
const NORMALIZED = {
  kind: 'tables', grid: '1.25fr 1fr',
  label: 'The email is stored once, on the customer row. Each order carries only the customer’s key. Changing the email changes one row, and reading both together needs a join.',
  views: [
    { label: 'Each fact once', tables: once(OLD, ''), say: 'The email lives on one customer row. Each order carries only the key.' },
    { label: 'She changes her email', tables: once(NEW, 'hit'), say: 'One row changes. Every order sees the new address at once.' },
    {
      label: 'The price',
      tables: [...once(NEW, ''), {
        name: 'Query result', sub: 'Orders joined to Customers', wide: true, flow: true, head: ['OrderId', 'TotalAmount', 'FullName', 'Email'],
        rows: herOrders.map(([id, , total]) => [id, total, cell('Nadia Rahman', 'soft'), cell(NEW, 'soft')]),
      }],
      say: 'To show the name beside an order, the database looks it up through the key: a join.',
    },
  ],
};

// ---------- Three normal forms, each with a table that breaks it ----------
const FORMS = {
  kind: 'cells', data: true,
  label: 'Three small tables, each breaking one normal form: a list of tags in one cell, a category name stored beside a two-part key, and a customer email stored on an order.',
  views: [
    {
      label: '1NF', title: 'Orders', head: ['OrderId', 'CustomerId', 'Tags'],
      rows: [['1003', '7', cell('red,sale', 'bad')], ['1005', '7', cell('sale,new', 'bad')]],
      say: 'First normal form: one value in each cell. A list of tags in one cell breaks it.',
      note: 'Repair: a table with one row per order and tag.',
    },
    {
      label: '2NF', title: 'ProductCategories, keyed by ProductId and CategoryId together', head: ['ProductId', 'CategoryId', 'CategoryName'],
      rows: [['501', '3', cell('Lighting', 'bad')], ['501', '8', cell('Office', 'bad')], ['502', '8', cell('Office', 'bad')]],
      say: 'Second normal form: every column depends on the whole key. The category name depends on half of it.',
      note: 'Repair: the name belongs in Categories.',
    },
    {
      label: '3NF', title: 'Orders', head: ['OrderId', 'CustomerId', 'CustomerEmail'],
      rows: [['1001', '42', cell(NEW, 'bad')], ['1002', '42', cell(NEW, 'bad')]],
      say: 'Third normal form: every column depends on nothing but the key. The email depends on the customer.',
      note: 'Repair: the email belongs in Customers.',
    },
  ],
};

// ---------- Two copies kept on purpose ----------
const ON_PURPOSE = {
  kind: 'lanes', ticks: [{ at: 6, text: 'October' }, { at: 50, text: 'November' }, { at: 94, text: 'December' }],
  label: 'Two deliberate copies over time. The unit price on an order line keeps the price of the day while the product price changes. The stored order total has to be updated whenever a line changes.',
  views: [
    {
      label: 'The price on the day',
      lanes: [
        { label: 'Products.Price', sub: 'Desk Lamp', segs: [seg(0, 58, '26.00', 'dim'), seg(58, 100, '29.00')] },
        { label: 'OrderLines.UnitPrice', sub: 'an October order', segs: [seg(22, 100, '26.00', 'accent')] },
      ],
      marks: [{ at: 22, text: 'order placed' }, { at: 58, text: 'price raised' }],
      say: 'The product price changed. The order still shows what was paid.',
    },
    {
      label: 'A stored total',
      lanes: [
        { label: 'OrderLines', sub: 'order 1003', segs: [seg(0, 52, 'lamp + notebook', 'dim'), seg(52, 100, 'lamp + 2 notebooks')] },
        { label: 'Orders.TotalAmount', sub: 'order 1003', segs: [seg(0, 52, '33.50', 'dim'), seg(52, 100, '38.00', 'accent')] },
      ],
      marks: [{ at: 52, text: 'a line changes' }],
      say: 'The order list reads one stored number. Whoever changes a line updates the total in the same transaction.',
    },
  ],
};

// ---------- Where new rows land ----------
const pages = (hits) => [Array.from({ length: 8 }, (_, i) => cell(`page ${i + 1}`, hits.includes(i) ? 'hit' : 'out'))];
const LANDING = {
  kind: 'cells', title: 'A table of eight pages, in key order: where the next three rows land',
  label: 'With a counting key, new rows land on the last page of the table. With a random GUID they land on pages all over it.',
  views: [
    {
      label: 'int or bigint', rows: pages([7]),
      say: 'The key counts up, so new rows land on the last page.',
      note: `${code('/orders/1001')} invites trying ${code('/orders/1002')}.`,
    },
    {
      label: 'GUID', rows: pages([1, 4, 6]),
      say: 'The key is random, so new rows land on pages all over the table.',
      note: `${code('/orders/3f2b9c1e-…')} cannot be guessed.`,
    },
  ],
};

// ---------- One instant, three clocks ----------
const clock = (label, sub, text, tone) => ({ label, sub, dots: [{ at: 50, text, tone }] });
const CLOCKS = {
  kind: 'lanes',
  label: 'One stored instant shown to viewers in Dhaka, London and New York. Stored in UTC, each sees the right local time. Stored as local time, all three see the same clock reading and two are wrong.',
  views: [
    {
      label: 'Stored in UTC',
      lanes: [clock('Stored', 'UTC', '22 Dec 04:00', 'accent'), clock('Dhaka', 'UTC+6', '22 Dec 10:00'), clock('London', 'UTC+0', '22 Dec 04:00'), clock('New York', 'UTC-5', '21 Dec 23:00')],
      marks: [{ at: 50, text: 'one instant' }],
      say: 'One stored instant, shown in each viewer’s own time. In New York it is still the day before.',
    },
    {
      label: 'Stored as local time',
      lanes: [clock('Stored', 'server in Dhaka', '22 Dec 10:00', 'accent'), clock('Dhaka', 'UTC+6', '22 Dec 10:00'), clock('London', 'UTC+0', '22 Dec 10:00', 'bad'), clock('New York', 'UTC-5', '22 Dec 10:00', 'bad')],
      marks: [{ at: 50, text: 'no zone stored' }],
      say: 'Every viewer sees 10:00. For London that is six hours wrong, and for New York eleven.',
    },
  ],
};

// ---------- A flag in place of a delete ----------
const SHELF = [['501', 'Desk Lamp', '0'], ['502', 'Notebook', '0'], ['503', 'Glass Teapot', '1']];
const FLAG = {
  kind: 'cells', data: true, head: ['ProductId', 'ProductName', 'IsDeleted'], title: 'Products',
  label: 'A Products table with an IsDeleted flag. The discontinued product stays as a row. A query that forgets the filter shows it again, and a flag cannot answer a request to erase personal data.',
  views: [
    { label: 'Flag the row', rows: lit(SHELF, is('503'), 'soft'), say: 'Old order lines still point at product 503, so the row stays and gets a flag.' },
    {
      label: 'A forgotten filter', title: `Products, read without ${code('WHERE IsDeleted = 0')}`, rows: lit(SHELF, is('503'), 'bad'),
      say: 'One query forgets the filter, and the discontinued product is back on the page.',
    },
    {
      label: '“Erase my data”', title: 'Customers', head: ['CustomerId', 'FullName', 'IsDeleted'], rows: [['42', cell('Nadia Rahman', 'bad'), '1'], ['7', 'Kazi Traders', '0']],
      say: 'A flag hides the row and keeps the name. A request to erase personal data needs a path that removes it.',
    },
  ],
};

// The case-file table, with three smells planted on lines 5, 6 and 7.
const SMELLY_ORDERS = `
CREATE TABLE Orders (
  OrderId       bigint        NOT NULL PRIMARY KEY,
  CustomerId    int           NOT NULL REFERENCES Customers,
  OrderDate     datetime2     NOT NULL,
  CustomerEmail nvarchar(200) NOT NULL,
  TotalAmount   float         NOT NULL,
  Tags          varchar(200)  NULL      -- 'red,sale,new'
);`;

export const ch2 = [
  {
    chapter: 2, title: 'The design routine',
    slides: [
      {
        title: 'A design answers six questions, in order',
        term: 'Data modeling',
        define: 'Working out which tables, keys and rules a system needs, before any table is created. The result is the schema. Database design means the same thing.',
        text: 'Before checking the case-file tables: how a design is made. Each answer is needed by the question after it.',
        viz: SIX,
        notes: 'About 20 seconds. This is the order of thinking for any feature that stores data. Read the six questions once. The next six slides answer them for the Orders app, one question per slide: the picture grows each time you press Next, and there are no buttons to press. After that the chapter takes steps 3 to 6 in detail, and each of those slides carries its step number above the title. For frontend engineers: a table shaped like one screen or one JSON response serves that screen and gets in the way of every other one. The screens give the questions. The tables come from the things behind them.',
      },
      {
        step: stepOf(1), title: ask(1),
        term: 'Access patterns',
        define: 'The reads and writes an application performs, and how often each one runs. A design is judged by how well it serves them.',
        text: 'List the screens, and what each one reads and writes. These are the questions the tables will have to answer.',
        viz: SCREENS,
        notes: 'Start from what the app does. Write down every screen or API call, what it reads and what it writes. Three are enough here. The first row is the slow page of the case file. Writes count as much as reads: checkout writes an order and its lines together, which chapter 3 needs. If nobody can list these yet, it is too early to draw tables.',
      },
      {
        step: stepOf(2), title: ask(2),
        term: 'Entity',
        define: 'A kind of thing the system keeps data about, such as a customer or an order. Each entity becomes a table. A drawing of entities and the links between them is an entity-relationship (ER) diagram.',
        text: 'From those screens: <b>customers</b> place <b>orders</b> for <b>products</b>, and products sit in <b>categories</b>. Each exists on its own, so each becomes a table.',
        viz: build(2),
        notes: 'Underline the nouns in the sentence, then keep the ones that pass a test: can it exist, change or be removed without the others? Customer, order, product and category pass. An email does not, so it is a column. At this step each table holds only what describes the thing itself: no ids and no links yet. The two free places in the picture fill at step 4.',
      },
      {
        step: stepOf(3), eyebrow: '', title: ask(3),
        text: 'Each table gets a primary key. Use an id the system invents: an email or a product name can change, and a key has to stay the same.',
        viz: build(3),
        notes: 'Chapter 1 showed what a primary key is. The decision at this step is what to use as one. Real-world data changes: people change email addresses, and products are renamed. So the key is an id the system invents and never changes. Which type to give it, a counting number or a GUID, is the first detail slide after these six.',
      },
      {
        step: stepOf(4), eyebrow: '', title: ask(4),
        text: 'Take the tables two at a time and count both sides. Many on one side: that side stores the other’s key. Many on both sides: a table in between holds one row per pair.',
        viz: build(4),
        notes: 'For each pair of tables ask both ways: for one row here, how many rows there? Customer and order: one customer, many orders, so the key goes on the order. Order and product: many on both sides, so OrderLines holds one row per pair, with the quantity. Product and category: the same shape, ProductCategories. The dark cells are the keys that were added, and the light ones are the rows they point at. The relationships section names these shapes and shows each on sample rows.',
      },
      {
        step: stepOf(5), eyebrow: '', title: ask(5),
        text: 'For each column, ask which thing it is a fact about. Store it in that table and nowhere else. A copy needs a reason someone can name.',
        viz: build(5),
        notes: 'Go through the columns one by one and ask which thing each is a fact about. The email is about the customer, so it is stored there, and an order reaches it through the key. UnitPrice looks like a copy of the product price. It is a different fact: what was paid on the day. A real copy, such as a stored order total, is allowed when someone can say why it exists and who keeps it correct. This step is called normalization and has its own section in a few slides.',
      },
      {
        step: stepOf(6), title: ask(6),
        term: 'Constraints',
        define: 'Rules stored in the schema that every row must satisfy: NOT NULL, UNIQUE, CHECK and FOREIGN KEY. The database refuses a write that breaks one.',
        text: 'Write each rule as a constraint, and the database refuses the bad row whoever sends it. Then ask which tables keep growing, and which screens read them.',
        viz: RULES,
        notes: 'Two halves. Rules first: anything that must never be true becomes a constraint, and then it holds for every program, script and person that writes to the database. Chapter 1 showed NOT NULL and the foreign key refusing rows. Growth second: ask which tables grow without limit and which screens read them. Here that is the order history from step 1. Leave it as a question: chapters 4 and 6 answer it. Do not name the suspect yet.',
      },
    ],
  },
  {
    chapter: 2, title: 'Keys', step: stepOf(3),
    slides: [
      {
        title: 'Numbers are guessable. GUIDs are big.',
        term: 'Surrogate key: int or GUID',
        define: 'A surrogate key is an id the system invents, with no business meaning: a counting number (identity) or a GUID. A natural key is real-world data such as an email, which can change, so surrogate keys are the usual choice.',
        text: 'The choice is made once per table and is painful to change.',
        refs: ['BW-03'],
        viz: LANDING,
        table: {
          head: ['', `${code('int')} or ${code('bigint')}`, 'GUID'],
          rows: [
            ['Size', '4 or 8 bytes', '16 bytes'],
            ['Created by', 'The database, on insert', 'The client or any service, and still unique'],
            ['Runs out', `${code('int')} stops at 2.1 billion`, 'Never, in practice'],
          ],
        },
        notes: 'Two buttons: where new rows land with each kind of key. A counting key fills the last page. A random GUID makes every insert land on a different page; SQL Server can generate sequential ones to soften that. Guessable is a BW-03 security point: /orders/1001 invites trying 1002. A GUID hides the neighbours, but it is not access control: the endpoint must still check that the order belongs to the caller. The int limit is real: the row counter at the top reaches a billion today, and int stops at about 2.1 billion. Changing a key type on a large live table is a migration nobody enjoys, so bigint from the start is cheap insurance.',
      },
    ],
  },
  {
    chapter: 2, title: 'Relationships', step: stepOf(4),
    slides: [
      {
        title: 'One-to-one: one table split in two',
        term: 'One-to-one relationship',
        define: 'How many rows may stand on each side of a relationship is its cardinality: one-to-one, one-to-many or many-to-many. One-to-one: a row matches at most one row in the other table, which reuses the same primary key.',
        text: 'Every profile row belongs to exactly one customer. Split a table like this when columns are optional, rarely read or sensitive.',
        viz: relationship(0),
        notes: 'To tell the three relationships apart, count how often one key appears on each side. CustomerProfiles uses the customer key as its own: its primary key is also its foreign key, so a customer has at most one profile. Three honest reasons to split: columns most customers leave empty, columns few screens read, and columns that need tighter access, such as a date of birth. Without one of those reasons, keep one table.',
      },
      {
        title: 'One-to-many: key on the many side',
        term: 'One-to-many relationship',
        define: 'One row on one side, many on the other: one customer, many orders. The foreign key sits on the many side. This is the most common relationship in any database.',
        text: `A customer has many orders. Each order carries one ${code('CustomerId')}, and the customer row carries nothing.`,
        viz: relationship(1),
        notes: 'This is the shape of most of any database. The order knows its customer; the customer row does not list its orders. To get them, the database has to find every order row with that CustomerId. Hold on to that sentence: it is the slow query of the case file.',
      },
      {
        title: 'Many-to-many needs a table in between',
        term: 'Many-to-many: junction table',
        define: 'Many rows on both sides. One foreign key cannot store it, so a third table holds one row per pair. That table is called a junction table; link, bridge and join table mean the same.',
        text: `A product sits in many categories, and a category holds many products. One row per pair goes in ${code('ProductCategories')}.`,
        viz: relationship(2),
        code: { text: `
CREATE TABLE ProductCategories (
  ProductId  int REFERENCES Products,
  CategoryId int REFERENCES Categories,
  PRIMARY KEY (ProductId, CategoryId) );` },
        notes: 'Neither side can hold the key, because either would need a list of ids in one column. So a third table holds the pairs: one row says "this product is in this category". Its primary key is the two foreign keys together, so the same pair cannot be entered twice.',
      },
      {
        title: 'OrderLines is the same shape', skip: true,
        term: 'Junction table with data',
        define: 'A junction table can hold facts about the pair itself. OrderLines joins Orders and Products and adds quantity and unit price.',
        text: 'An order holds many products, and a product is on many orders. This link table also carries data.',
        viz: relationship(3),
        notes: 'Same shape as the slide before: a table in the middle with two foreign keys. The difference is that this link has facts of its own: how many, and at what price. That unit price gets its own line in a moment. Reading tip: a table with two foreign keys and little else is a many-to-many.',
      },
    ],
  },
  {
    chapter: 2, title: 'Normalization', step: stepOf(5),
    slides: [
      {
        title: 'Two truths for one customer',
        term: 'Redundancy: update anomaly',
        define: 'Redundancy is the same fact stored in more than one row. An update anomaly follows: one copy is changed, another is missed, and the database now holds two answers. Insert and delete anomalies come from the same cause.',
        text: 'Name and email are copied onto every order. Then the email changes.',
        viz: ANOMALY,
        notes: 'A deliberately bad version of Orders, to show the rule. Press 2 to change the email: 499 rows are updated and one is missed. Which email is right? The database cannot say: both are stored and both look valid. The confirmation for order 1017 goes to the old address. Ask who has seen this from the frontend side: a value that is right on one screen and wrong on another. Do not say so yet, but the case-file table has a milder form of this; it is one of the smells at the end of the chapter.',
      },
      {
        title: 'One row to change, one truth',
        term: 'Normalization',
        define: 'Arranging tables so that each fact is stored in exactly one place, and every other table refers to it by key. It removes contradictions. The price is more tables, and a join to read them together.',
        text: 'Storing each fact once is called normalization.',
        viz: NORMALIZED,
        notes: 'Each fact has one home: that is normalization. Press 2: the same change of email now touches one row. Press 3 for the price: to show the name beside an order, the database looks it up through the key, as the tour did. That price is usually worth paying. Next: the normal forms by name, then when not to normalize.',
      },
      {
        title: 'Three normal forms cover most designs',
        term: 'Normal forms: 1NF, 2NF, 3NF',
        define: 'Numbered rules that say how normalized a table is. Each form includes the ones before it. Six are commonly listed (1NF, 2NF, 3NF, BCNF, 4NF, 5NF). A schema in third normal form is what people mean by normalized.',
        text: 'Each normal form is a stricter rule for “each fact once”. Six are commonly listed. Most designs stop at the third.',
        aside: 'Every column depends on the key, the whole key, and nothing but the key.',
        viz: FORMS,
        notes: 'About one minute. Each button shows a table that breaks one form; the dark cells are the problem. How many forms: six are commonly listed (1NF, 2NF, 3NF, BCNF, 4NF, 5NF), and textbooks add two more. Each one includes those before it. In practice "normalized" means third normal form. 1NF: one value per cell, so no lists in a column and no repeating columns such as Phone1, Phone2. 2NF only matters when the key has more than one column: ProductCategories is keyed by product and category together, and a category name depends on the category alone. 3NF: the email depends on the customer, which is the anomaly from two slides back. BCNF, 4NF and 5NF are stricter rules for rare cases. Complexity: every step up adds tables and joins, and removes one way for the data to contradict itself. So design the tables that take the writes to 3NF, then copy on purpose where a measurement shows the need. That is the next slide.',
      },
      {
        title: 'Copy on purpose: history or speed',
        term: 'Denormalization',
        define: 'Storing a copy on purpose, to keep history or to make reads faster. It trades simple writes for fast reads: every copy needs an owner who keeps it correct. Do it after measuring, not by default.',
        text: 'Denormalization is a copy kept on purpose. Two columns in the Orders database look like copies, and both are deliberate.',
        points: [
          'Copy for history or for read speed, and know who keeps the copy correct.',
          'Normalize the tables that take the writes. Reports, search and caches are copies made for reading.',
        ],
        viz: ON_PURPOSE,
        notes: 'First view: UnitPrice is not really a copy. The list price and the price paid are two facts that happen to be equal on the day of the sale. Second view: TotalAmount is a true copy, kept for read speed: the order list shows it without adding up the lines. Someone must own it: whoever changes the lines updates the total in the same transaction. That is chapter 3. When not to normalize further: reporting tables, search indexes and caches are denormalized on purpose, because they are copies fed from the normalized source.',
      },
    ],
  },
  {
    chapter: 2, title: 'Design choices', step: stepOf(6),
    slides: [
      {
        title: 'Store UTC. Convert in the UI.',
        term: 'Audit columns, stored in UTC',
        define: 'CreatedAt and UpdatedAt record when a row was written. Store them in UTC, set them in one place, and convert to local time only when showing them.',
        text: `${code('CreatedAt')} and ${code('UpdatedAt')}: one stored instant, shown in each viewer’s time. Set them in one place, never by hand in each endpoint.`,
        viz: CLOCKS,
        notes: 'Applies to every created and updated column. First view: one instant in UTC, converted at the last moment, in the UI, to the viewer’s zone. In the example New York is still on the previous day. Second view: the server’s local clock stored with no zone. Every viewer now sees 10:00, and the value changes meaning when the server moves region or the clocks change. One place means a column default or one save hook for the whole application, so no endpoint can forget it or use its own clock. Frontend: most "wrong time" bugs, and most "wrong day" bugs near midnight, start here.',
      },
      {
        title: 'Soft delete: flag it, do not remove it',
        term: 'Soft delete',
        define: 'Marking a row as deleted with a flag column instead of removing it. History and foreign keys stay intact. Every query must then filter on the flag.',
        text: 'A discontinued product gets a flag, because old orders still point at it. The flag has costs, and the table never shrinks.',
        aside: 'Soft delete is the recycle bin nobody ever empties.',
        viz: FLAG,
        notes: 'A real delete would be refused anyway: the foreign key from OrderLines protects the product row. So the row stays and is marked. The costs are real. Press 2: one forgotten filter shows deleted products. Press 3: a request to erase personal data cannot be answered with a flag. And the table and its indexes keep growing. The joke is optional. A table that never shrinks also rhymes with the sixth suspect, but do not say so yet.',
      },
    ],
  },
  {
    chapter: 2, title: 'Design review',
    slides: [
      {
        title: 'Find three smells in this table',
        text: `The case-file ${code('Orders')} table, written by hand years ago.`,
        vote: 'What looks wrong? Type what you see.',
        code: { title: 'T-SQL', text: SMELLY_ORDERS },
        notes: 'Give the chat a full 30 seconds and read answers aloud as they arrive. Three smells are planted. If someone says there is no index on CustomerId: they are right, and it is not one of the three. Say "hold that thought until chapter 4". The demo database has the first two smells exactly as shown; its amounts are already decimal.',
      },
      {
        title: 'A copy, a list in a string, a float',
        term: 'Normal forms, applied',
        define: 'The copied email breaks third normal form: it depends on the customer, not on the order. The list of tags in one column breaks first normal form. Money in a float is a data type mistake: use decimal.',
        points: [
          `${code('CustomerEmail')}: a second copy of a fact that belongs to ${code('Customers')}.`,
          `${code('Tags')}: a many-to-many squeezed into a string. It cannot be joined or indexed.`,
          `${code('TotalAmount')} as ${code('float')}: money needs ${code('decimal')}. It is why ${code('0.1 + 0.2')} is not ${code('0.3')} in JavaScript.`,
        ],
        code: { title: 'T-SQL', hl: [5, 6, 7], text: SMELLY_ORDERS },
        notes: 'One line each. The email: two truths, as on the earlier slide. The tags: the many-to-many from the start of the chapter, without its link table. The total: storing it is the deliberate copy from a few slides ago and is fine. Storing it as float is not, because float cannot hold 0.10 exactly and the cents drift when amounts are added up. Frontend engineers know this one from JavaScript numbers. The Tags column is the one that matters for the case: next slide.',
      },
    ],
  },
  {
    chapter: 2, title: 'Suspect check',
    slides: [
      {
        title: 'First suspect: the table design',
        text: `The page’s ${code('?tag=sale')} filter runs ${code("LIKE '%sale%'")} on that column. Each row has to be opened and checked.`,
        board: { turned: 1, fresh: 1 },
        notes: 'A partner in crime: it only bites when the tag filter is used, and it cannot explain a page that is slow without the filter. A search that starts with a wildcard cannot use an ordinary index, because an index is sorted by the start of the value, like a phone book. It is slow and it is wrong: it matches "wholesale" too. The repair is the many-to-many from the start of this chapter: a Tags table and a link table.',
      },
      {
        kind: 'checkpoint', title: 'Each fact once, copies on purpose',
        know: 'How a design is made, in six questions, and how to read one: relationships, normalization (each fact stored once), and copies made on purpose.',
        board: { turned: 1 },
        notes: 'One card turned: the table design is a partner in crime. For both roles, if there is time: when an API returns a stale or duplicated value, ask which table owns that fact. Bridge: the design holds on paper. Now two people touch the same row at the same moment. Planned clock: 0:38.',
      },
    ],
  },
];
