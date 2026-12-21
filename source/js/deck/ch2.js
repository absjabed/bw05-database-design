// Chapter 2. Designing tables (16 minutes, 10K rows).

import { diagram } from './case.js';

// ---------- Picture: three relationships ----------
// Slides 1 and 2 are a row along one axis: Profiles and Orders both point at
// Customers. On slide 3 Profiles and Customers leave, and the many-to-many
// tables arrive beside Orders in an M shape: the two link tables stand on
// top, where a tag has clear air above it, and point down at the tables they
// join. Orders never moves. At most five boxes are on screen.
const profiles = (o = {}) => ({ x: -4.4, y: 3, title: 'Profiles', sub: 'CustomerProfiles', tone: 'a', ...o });
const customers = (o = {}) => ({ x: -1.9, y: 3, title: 'Customers', sub: 'name, email', tone: 'a', ...o });
const orders = (o = {}) => ({ x: 0.6, y: 3, title: 'Orders', sub: 'who, when, total', tone: 'd', ...o });
const products = (o = {}) => ({ x: 1.8, y: 1.8, title: 'Products', sub: 'name, price', tone: 'b', ...o });
const categories = (o = {}) => ({ x: 3, y: 0.6, title: 'Categories', sub: 'name', tone: 'f', ...o });
// The two link tables share a tone, because they are the same shape.
const pairs = (o = {}) => ({ x: 0.6, y: -0.6, title: 'Link table', sub: 'two foreign keys', tone: 'c', ...o });
const lines = (o = {}) => ({ x: -0.6, y: 0.6, title: 'OrderLines', sub: 'qty, unit price', tone: 'c', ...o });
// Every arrow runs from the table that holds the key to the table it refers to.
const profileKey = (flow = false) => ({ profileKey: { from: 'profiles', to: 'customers', flow } });
const orderKey = (flow = false) => ({ orderKey: { from: 'orders', to: 'customers', flow } });
const pairKeys = (flow = false) => ({ pairProduct: { from: 'pairs', to: 'products', flow }, pairCategory: { from: 'pairs', to: 'categories', flow } });
const lineKeys = (flow = false) => ({ lineOrder: { from: 'lines', to: 'orders', flow }, lineProduct: { from: 'lines', to: 'products', flow } });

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
    createScene: diagram('Orders tables joined one-to-one, one-to-many and many-to-many, with an arrow from each foreign key to the table it refers to'),
    slides: [
      {
        title: 'One-to-one: one table split in two',
        term: 'One-to-one relationship',
        define: 'How many rows may stand on each side of a relationship is its cardinality: one-to-one, one-to-many or many-to-many. One-to-one: a row matches at most one row in the other table, which reuses the same primary key.',
        text: 'Every profile row belongs to exactly one customer. Split a table like this when columns are optional, rarely read or sensitive.',
        state: { nodes: { customers: customers(), profiles: profiles({ cls: 'is-active', tag: 'one-to-one', tagTone: 'accent' }) }, links: profileKey(true) },
        notes: 'CustomerProfiles uses the customer key as its own: its primary key is also its foreign key, so a customer has at most one profile. Three honest reasons to split: columns most customers leave empty, columns few screens read, and columns that need tighter access, such as a date of birth. Without one of those reasons, keep one table.',
      },
      {
        title: 'One-to-many: key on the many side',
        term: 'One-to-many relationship',
        define: 'One row on one side, many on the other: one customer, many orders. The foreign key sits on the many side. This is the most common relationship in any database.',
        text: 'A customer has many orders. Each order carries one <code>CustomerId</code>, and the customer row carries nothing.',
        state: { nodes: { customers: customers(), profiles: profiles(), orders: orders({ cls: 'is-active', tag: 'one-to-many', tagTone: 'accent' }) }, links: { ...profileKey(), ...orderKey(true) } },
        notes: 'This is the shape of most of any database. The order knows its customer; the customer row does not list its orders. To get them, the database has to find every order row with that CustomerId. Hold on to that sentence: it is the slow query of the case file.',
      },
      {
        title: 'Many-to-many needs a table in between',
        term: 'Many-to-many: junction table',
        define: 'Many rows on both sides. One foreign key cannot store it, so a third table holds one row per pair. That table is called a junction table; link, bridge and join table mean the same.',
        text: 'A product sits in many categories, and a category holds many products. One row per pair goes in <code>ProductCategories</code>.',
        code: { text: `
CREATE TABLE ProductCategories (
  ProductId  int REFERENCES Products,
  CategoryId int REFERENCES Categories,
  PRIMARY KEY (ProductId, CategoryId) );` },
        state: { nodes: { orders: orders({ cls: 'is-out' }), products: products(), pairs: pairs({ cls: 'is-active', tag: 'many-to-many', tagTone: 'accent' }), categories: categories() }, links: pairKeys(true) },
        notes: 'Neither side can hold the key, because either would need a list of ids in one column. So a third table holds the pairs: one row says "this product is in this category". Its primary key is the two foreign keys together, so the same pair cannot be entered twice. Orders is greyed out on the left; it comes back on the next slide.',
      },
      {
        title: 'OrderLines is the same shape',
        term: 'Junction table with data',
        define: 'A junction table can hold facts about the pair itself. OrderLines joins Orders and Products and adds quantity and unit price.',
        text: 'An order holds many products, and a product is on many orders. This link table also carries data: quantity and unit price.',
        state: { nodes: { orders: orders(), lines: lines({ cls: 'is-active', tag: 'two keys + data', tagTone: 'accent' }), products: products(), pairs: pairs({ tag: 'two keys only' }), categories: categories() }, links: { ...lineKeys(true), ...pairKeys() } },
        notes: 'Same shape, same colour: two foreign keys pointing down at the tables they join. The difference is that this link has facts of its own: how many, and at what price. That unit price gets its own line in a moment. Reading tip: a table with two foreign keys and little else is a many-to-many.',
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
        text: 'Name and email are copied onto every order. The email changes: 500 rows to update, and one is missed.',
        table: {
          head: ['OrderId', 'CustomerName', 'CustomerEmail', 'TotalAmount'],
          rows: [
            ['1001', 'Nadia Rahman', 'nadia@new.example', '18.50'],
            ['1002', 'Nadia Rahman', 'nadia@new.example', '42.00'],
            ['1003', 'Nadia Rahman', 'nadia@old.example', '9.75'],
            ['1004', 'Nadia Rahman', 'nadia@new.example', '18.50'],
          ],
          hl: 2,
          note: 'The <code>Orders</code> table after the update: 499 rows changed, one did not.',
        },
        notes: 'A deliberately bad version of Orders, to show the rule. Which email is right? The database cannot say: both are stored and both look valid. The confirmation for order 1003 goes to the old address. Ask who has seen this from the frontend side: a value that is right on one screen and wrong on another. Do not say so yet, but the case-file table has a milder form of this; it is one of the smells at the end of the chapter.',
      },
      {
        title: 'One row to change, one truth',
        term: 'Normalization',
        define: 'Arranging tables so that each fact is stored in exactly one place, and every other table refers to it by key. It removes contradictions. The price is more tables, and a join to read them together.',
        text: 'The email lives on the customer row, and each order carries only the key. Storing each fact once is called normalization.',
        table: {
          head: ['Table', 'Key', 'The row holds'],
          rows: [
            ['Customers', '42', 'Nadia Rahman, nadia@new.example'],
            ['Orders', '1001', '<code>CustomerId</code> 42, total 18.50'],
            ['Orders', '1002', '<code>CustomerId</code> 42, total 42.00'],
            ['Orders', '1003', '<code>CustomerId</code> 42, total 9.75'],
          ],
          hl: 0,
        },
        notes: 'Each fact has one home: that is normalization. The price is a join: to show the name beside an order, the database looks it up through the key, as the tour did. That price is usually worth paying. Next: the normal forms by name, then when not to normalize.',
      },
      {
        title: 'Three normal forms cover most designs',
        term: 'Normal forms: 1NF, 2NF, 3NF',
        define: 'Numbered rules that say how normalized a table is. Each form includes the ones before it. Six are commonly listed (1NF, 2NF, 3NF, BCNF, 4NF, 5NF). A schema in third normal form is what people mean by normalized.',
        text: 'Each normal form is a stricter rule for “each fact once”. Six are commonly listed. Most designs stop at the third.',
        table: {
          head: ['Form', 'Rule', 'Broken by'],
          rows: [
            ['1NF', 'One value in each cell', 'A list of tags in one column'],
            ['2NF', 'Every column depends on the whole key', 'A category name stored in <code>ProductCategories</code>'],
            ['3NF', 'Every column depends on nothing but the key', 'A customer email stored in <code>Orders</code>'],
          ],
          hl: 2,
          note: 'BCNF, 4NF and 5NF are stricter rules for rare cases. Each step up: fewer contradictions, more tables and joins.',
        },
        notes: 'About one minute. How many: six are commonly listed (1NF, 2NF, 3NF, BCNF, 4NF, 5NF), and textbooks add two more. Each one includes those before it. In practice "normalized" means third normal form. The memory aid: every column depends on the key (1NF), the whole key (2NF), and nothing but the key (3NF). 1NF: one value per cell, so no lists in a column and no repeating columns such as Phone1, Phone2. 2NF only matters when the key has more than one column: ProductCategories is keyed by product and category together, and a category name depends on the category alone. 3NF: the email two slides back depends on the customer, not on the order. Complexity: every step up adds tables and joins, and removes one way for the data to contradict itself. So design the tables that take the writes to 3NF, then copy on purpose where a measurement shows the need. That is the next slide.',
      },
      {
        title: 'Copy on purpose: history or speed',
        term: 'Denormalization',
        define: 'Storing a copy on purpose, to keep history or to make reads faster. It trades simple writes for fast reads: every copy needs an owner who keeps it correct. Do it after measuring, not by default.',
        text: 'Denormalization is a copy kept on purpose. Two columns in the Orders database look like copies, and both are deliberate.',
        table: {
          rows: [
            ['<code>OrderLines.UnitPrice</code>', 'A different fact: the price on the day of sale. Product prices change. The order must not.'],
            ['<code>Orders.TotalAmount</code>', 'Computed once, read a thousand times.'],
            ['The rule', 'Copy for history or for read speed, and know who keeps the copy correct.'],
          ],
          hl: 2,
          note: 'Normalize the tables that take the writes. Denormalize copies made for reading: reports, search, caches.',
        },
        notes: 'UnitPrice is not really a copy: the list price and the price paid are two facts that happen to be equal on the day of the sale. TotalAmount is a true copy, kept for read speed: the order list shows it without adding up the lines. Someone must own it: whoever changes the lines updates the total in the same transaction. That is chapter 3. When not to normalize further: reporting tables, search indexes and caches are denormalized on purpose, because they are copies fed from the normalized source.',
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
        text: 'The choice is made once per table and is painful to change. Know what each costs.',
        refs: ['BW-03'],
        table: {
          head: ['', '<code>int</code> or <code>bigint</code>', 'GUID'],
          rows: [
            ['Size', '4 or 8 bytes', '16 bytes'],
            ['New rows', 'Count up, so they land at the end of the table', 'Random, so inserts scatter across the table'],
            ['Created by', 'The database, on insert', 'The client or any service, and still unique'],
            ['In a URL', '<code>/orders/1001</code> invites trying <code>1002</code>', 'Cannot be guessed'],
            ['Runs out', '<code>int</code> stops at 2.1 billion', 'Never, in practice'],
          ],
        },
        notes: 'Guessable is a BW-03 security point: /orders/1001 invites trying 1002. A GUID hides the neighbours, but it is not access control: the endpoint must still check that the order belongs to the caller. The int limit is real: the row counter at the top reaches a billion today, and int stops at about 2.1 billion. Changing a key type on a large live table is a migration nobody enjoys, so bigint from the start is cheap insurance. Random GUIDs make every insert land on a different page; SQL Server can generate sequential ones to soften that.',
      },
      {
        title: 'Store UTC. Convert in the UI.',
        term: 'Audit columns, stored in UTC',
        define: 'CreatedAt and UpdatedAt record when a row was written. Store them in UTC, set them in one place, and convert to local time only when showing them.',
        text: '<code>CreatedAt</code> and <code>UpdatedAt</code>: one stored instant, shown in each viewer’s time. Set them in one place, never by hand in each endpoint.',
        table: {
          head: ['Stored, in UTC', 'Viewer in', 'The screen shows'],
          rows: [
            ['2026-12-22 04:00', 'Dhaka', '22 Dec, 10:00'],
            ['2026-12-22 04:00', 'London', '22 Dec, 04:00'],
            ['2026-12-22 04:00', 'New York', '21 Dec, 23:00'],
          ],
          note: 'Most “wrong time” bugs start with a local time stored in this column.',
        },
        notes: 'Applies to every created and updated column. Store UTC: a server’s local time changes meaning when the server moves region or the clocks change. Convert at the last moment, in the UI, to the viewer’s zone. One place means a column default or one save hook for the whole application, so no endpoint can forget it or use its own clock. Frontend: most "wrong time" bugs, and most "wrong day" bugs near midnight, start here. In the example New York is still on the previous day.',
      },
      {
        title: 'Soft delete: flag it, do not remove it',
        term: 'Soft delete',
        define: 'Marking a row as deleted with a flag column instead of removing it. History and foreign keys stay intact. Every query must then filter on the flag.',
        text: 'Old orders still point at a discontinued product, so it gets a flag. That flag has three costs.',
        aside: 'Soft delete is the recycle bin nobody ever empties.',
        table: {
          rows: [
            ['Every query', 'Must add <code>WHERE IsDeleted = 0</code>. Forget it once, and the product is back on the page.'],
            ['The table', 'Never shrinks.'],
            ['“Really delete my data”', 'Needs a separate path that does remove the rows.'],
          ],
        },
        notes: 'A real delete would be refused anyway: the foreign key from OrderLines protects the product row. So the row stays and is marked. The costs are real: one forgotten filter shows deleted products, the table and its indexes keep growing, and a request to erase personal data cannot be answered with a flag. The joke is optional. A table that never shrinks also rhymes with the sixth suspect, but do not say so yet.',
      },
    ],
  },
  {
    chapter: 2, title: 'Design review',
    slides: [
      {
        title: 'Find three smells in this table',
        text: 'The case-file <code>Orders</code> table, written by hand years ago.',
        vote: 'What looks wrong? Type what you see.',
        code: { title: 'T-SQL', text: SMELLY_ORDERS },
        notes: 'Give the chat a full 30 seconds and read answers aloud as they arrive. Three smells are planted. If someone says there is no index on CustomerId: they are right, and it is not one of the three. Say "hold that thought until chapter 4". The demo database has the first two smells exactly as shown; its amounts are already decimal.',
      },
      {
        title: 'A copy, a list in a string, a float',
        term: 'Normal forms, applied',
        define: 'The copied email breaks third normal form: it depends on the customer, not on the order. The list of tags in one column breaks first normal form. Money in a float is a data type mistake: use decimal.',
        points: [
          '<code>CustomerEmail</code>: a second copy of a fact that belongs to <code>Customers</code>.',
          '<code>Tags</code>: a many-to-many squeezed into a string. It cannot be joined or indexed.',
          '<code>TotalAmount</code> as <code>float</code>: money needs <code>decimal</code>.',
        ],
        code: { title: 'T-SQL', hl: [5, 6, 7], text: SMELLY_ORDERS },
        notes: 'One line each. The email: two truths, as on the earlier slide. The tags: the many-to-many from the picture, without its link table. The total: storing it is the deliberate copy from a few slides ago and is fine. Storing it as float is not, because float cannot hold 0.10 exactly and the cents drift when amounts are added up. The Tags column is the one that matters for the case: next slide.',
      },
    ],
  },
  {
    chapter: 2, title: 'Suspect check',
    slides: [
      {
        title: 'First suspect: the table design',
        text: `The page’s <code>?tag=sale</code> filter runs <code>LIKE '%sale%'</code> on that column. Each row has to be opened and checked.`,
        board: { turned: 1, fresh: 1 },
        notes: 'A partner in crime, not the culprit: it only bites when the tag filter is used, and it cannot explain a page that is slow without the filter. A search that starts with a wildcard cannot use an ordinary index; chapter 4 shows why with a phone book. It is also wrong, not only slow: it matches "wholesale" too. The repair is the picture from the start of this chapter: a Tags table and a link table.',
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
