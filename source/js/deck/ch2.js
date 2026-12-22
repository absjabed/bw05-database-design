// Chapter 2. Designing tables (16 minutes, 10K rows).
//
// Every picture is a few rows of data. The three relationships are shown by
// counting how often one key appears on each side. Normalization is shown by
// changing an email in a table that copies it, and in one that does not.

import { CUSTOMERS, ORDERS, PRODUCTS, LINES, code, seg, lit } from './case.js';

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
        name: 'Query result', sub: 'Orders joined to Customers', wide: true, head: ['OrderId', 'TotalAmount', 'FullName', 'Email'],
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
    chapter: 2, title: 'Relationships',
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
        title: 'OrderLines is the same shape',
        term: 'Junction table with data',
        define: 'A junction table can hold facts about the pair itself. OrderLines joins Orders and Products and adds quantity and unit price.',
        text: 'An order holds many products, and a product is on many orders. This link table also carries data.',
        viz: relationship(3),
        notes: 'Same shape as the slide before: a table in the middle with two foreign keys. The difference is that this link has facts of its own: how many, and at what price. That unit price gets its own line in a moment. Reading tip: a table with two foreign keys and little else is a many-to-many.',
      },
    ],
  },
  {
    chapter: 2, title: 'Normalization',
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
    chapter: 2, title: 'Design choices',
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
        notes: 'A partner in crime: it only bites when the tag filter is used, and it cannot explain a page that is slow without the filter. A search that starts with a wildcard cannot use an ordinary index; chapter 4 shows why with a phone book. It is slow and it is wrong: it matches "wholesale" too. The repair is the many-to-many from the start of this chapter: a Tags table and a link table.',
      },
      {
        kind: 'checkpoint', title: 'Each fact once, copies on purpose',
        know: 'How to read a design: relationships, normalization (each fact stored once), and copies made on purpose.',
        board: { turned: 1 },
        notes: 'One card turned: the table design is a partner in crime. For both roles, if there is time: when an API returns a stale or duplicated value, ask which table owns that fact. Bridge: the design holds on paper. Now two people touch the same row at the same moment. Planned clock: 0:31.',
      },
    ],
  },
];
