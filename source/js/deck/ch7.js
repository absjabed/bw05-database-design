// Chapter 7. How search works, and choosing the right database (18 minutes).
//
// Search is shown on the data itself: a sorted list, a list of words, a map of
// meanings. The choice of a database starts from seven things the Orders shop
// has to do, and each of the six stores is shown with a sample of its data.

const c = (s) => `<code>${s}</code>`;

// ---------- The sorted index on product names ----------
const NAMES = [
  ['Bluetooth speaker', 3], ['Insulated flask', 9], ['Keyboard, wireless', 4], ['Thermal mug', 7],
  ['Travel kettle', 8], ['USB-C cable', 6], ['Wireless charger', 5], ['Wireless mouse', 2],
];
const names = (toneOf) => NAMES.map(([name, id]) => [{ t: name, tone: toneOf(name) }, { t: id, tone: toneOf(name) }]);
const SORTED = {
  kind: 'cells', text: true, head: ['Name, in sorted order', 'Product row'],
  label: 'An index on product names, in alphabetical order. Equals finds one entry, starts-with finds neighbours, and contains has to read every entry.',
  views: [
    {
      label: `= 'Thermal mug'`,
      rows: names((n) => (n === 'Thermal mug' ? 'hit' : 'out')),
      say: 'Equals: one walk down the tree to one entry. A seek.',
    },
    {
      label: `LIKE 'Wireless%'`,
      rows: names((n) => (n.startsWith('Wireless') ? 'hit' : 'out')),
      say: 'Starts with: the matches are neighbours. One seek, then read along.',
    },
    {
      label: `LIKE '%wireless%'`,
      rows: names((n) => (/wireless/i.test(n) ? 'hit' : 'soft')),
      say: 'Contains: the word can be anywhere, so the order is no help. Every entry is read.',
    },
  ],
};

// ---------- The index of words ----------
const WORDS = [
  ['charger', ['Wireless charger']], ['keyboard', ['Keyboard, wireless']], ['mouse', ['Wireless mouse']],
  ['mug', ['Thermal mug']], ['thermal', ['Thermal mug']],
  ['wireless', ['Keyboard, wireless', 'Wireless charger', 'Wireless mouse']],
];
const words = (asked, hit) => WORDS.map(([w, list]) => (asked.includes(w)
  ? [{ t: w, tone: 'soft' }, { chips: list.map((p) => ({ t: p, hit: hit(p) })) }]
  : [{ t: w, tone: 'out' }, { chips: list.map((p) => ({ t: p })), tone: 'out' }]));
const WORD_INDEX = {
  kind: 'cells', text: true, head: ['Word', 'Products that contain it'],
  label: 'An index from each word to the products that contain it. One word is one lookup; two words are two lookups and what both lists share.',
  views: [
    { label: 'wireless', rows: words(['wireless'], () => true), say: 'Look up the word and its products are there. No product row is read to find them.' },
    { label: 'wireless mouse', rows: words(['wireless', 'mouse'], (p) => p === 'Wireless mouse'), say: 'Two words: fetch both lists and keep what is in both.' },
  ],
};

// ---------- A map of meanings ----------
const PRODUCTS = [
  { x: 22, y: 10, text: 'Thermal mug' }, { x: 33, y: 16, text: 'Insulated flask' }, { x: 14, y: 21, text: 'Travel kettle' },
  { x: 74, y: 14, text: 'Bluetooth speaker', left: true }, { x: 82, y: 21, text: 'Wired headphones', left: true }, { x: 90, y: 9, text: 'Earbuds', left: true },
  { x: 58, y: 39, text: 'Wireless charger' }, { x: 70, y: 45, text: 'Wireless mouse' }, { x: 80, y: 51, text: 'Keyboard, wireless', left: true }, { x: 60, y: 57, text: 'USB-C cable' },
  { x: 24, y: 43, text: 'Rain jacket' }, { x: 33, y: 50, text: 'Hiking socks' }, { x: 13, y: 53, text: 'Umbrella' },
];
const MEANING = {
  kind: 'plot', points: PRODUCTS, k: 3,
  label: 'Products placed on a map so that similar meanings are close together. A question is placed on the same map and its three nearest products are the answer.',
  note: 'Two numbers per product are drawn here. A real embedding has hundreds or thousands.',
  views: [
    { label: '“keep my coffee hot”', query: { x: 23, y: 15 }, say: 'Nearest: the mug, the flask and the kettle. None of them contains a word of the question.' },
    { label: '“music at the beach”', query: { x: 80, y: 15 }, say: 'Nearest: the speaker, the headphones and the earbuds.' },
    { label: '“stay dry on a hike”', query: { x: 23, y: 48 }, say: 'Nearest: the jacket, the socks and the umbrella.' },
  ],
};

// ---------- Seven things the shop must do, and the store for each ----------
const need = (label, head, sub, why, first) => ({ label, head, sub, rows: [['Why this one', why], ['Try first', first]] });
const NEEDS = {
  kind: 'card', list: true,
  label: 'Seven things the Orders shop has to do. Each one names the kind of database that fits, why, and what to try first in the database already there.',
  views: [
    need('Take an order and its payment', 'Relational database', 'SQL Server, Azure SQL, PostgreSQL',
      'The order, the payment and the stock change together or not at all. That is a transaction.',
      'Nothing. This is the database the system starts with.'),
    need('Serve the same product page again and again', 'In-memory cache', 'Redis',
      'The answer is kept in memory and fetched by one key, in under a millisecond.',
      'An index and a lighter query. A cache only hides a slow query.'),
    need('Search products, typos included, best match first', 'Search engine', 'Elasticsearch, OpenSearch',
      'An index from each word to its products, with ranking, typo tolerance and word stems.',
      'The full-text index built into SQL Server or PostgreSQL.'),
    need('Store a mug and a jacket, each with its own fields', 'Document database', 'MongoDB',
      'One document holds the whole product, whatever fields it has.',
      'A JSON column in the relational database.'),
    need('Record every position of every delivery van', 'Wide-column database', 'Cassandra',
      'Writes never stop and are spread over many machines. Reads go by one key, in time order.',
      'A partitioned table, for as long as one server can take the writes.'),
    need('Find “something to keep my coffee hot”', 'Vector search', 'pgvector, Azure SQL, Pinecone',
      'It finds the products nearest in meaning to the question.',
      'Vectors in the database already there, up to a few million of them.'),
    need('Revenue by category by month, three years back', 'Column store', 'Columnstore index, data warehouse',
      'It reads only the columns the report needs, across millions of rows.',
      'A read replica, then a columnstore index inside the same SQL Server.'),
  ],
};

// ---------- How many stores a system really runs ----------
const GROWTH = {
  kind: 'columns', title: 'What a system runs as it grows',
  label: 'Five stages of a system, each a stack of the databases it runs. The first stage is one relational database; each later stage adds one more store.',
  cols: [
    { label: 'Most business systems', top: 'the large majority', stack: ['Relational'], tone: 'accent' },
    { label: 'Busy web app', top: 'very common', stack: ['Relational', 'Redis'] },
    { label: 'Search matters to the product', top: 'shops, content sites', stack: ['Relational', 'Redis', 'Search engine'] },
    { label: 'Reports slow the live system', top: 'once data is large', stack: ['Relational', 'Redis', 'Search engine', 'Replica or warehouse'] },
    { label: 'One special workload', top: 'only if it exists', stack: ['Relational', 'Redis', 'Search engine', 'Replica or warehouse', 'Document, wide-column or vector'] },
  ],
  say: 'Each stage adds one store, for one reason.',
  note: 'Stack Overflow, one of the busiest developer sites, has served from three: SQL Server, Redis and Elasticsearch.',
};

// ---------- Six stores: a sample of the data, then three facts ----------
const tab = (label) => ({ group: 'stores', label });
const facts = (fits, wrong, tip, note) => ({ rows: [['Fits', fits], ['Wrong pick', wrong], ['Tip', tip]], ...(note ? { note } : {}) });

// ---------- The same table, read by row and by column ----------
const ORDERS_GRID = {
  kind: 'cells',
  label: 'The Orders table. Running the business reads one whole row. Analysis reads one column across every row.',
  head: [c('OrderId'), c('CustomerId'), c('OrderDate'), c('Category'), c('Total')],
  rows: [
    ['1001', '42', '2026-12-01', 'Kitchen', '1,250.00'],
    ['1002', '42', '2026-12-09', 'Audio', '480.00'],
    ['1003', '7', '2026-12-09', 'Kitchen', '95.50'],
    ['1004', '318', '2026-12-10', 'Outdoor', '640.00'],
    ['1005', '77', '2026-12-11', 'Audio', '2,100.00'],
  ],
  views: [
    { label: 'One order', hlRow: 1, say: 'Running the business: fetch or change one whole row. A row store keeps each row together.' },
    { label: 'Total of all orders', hlCol: 4, say: 'Analysis: one column, every row. A column store keeps each column together and reads only that one.' },
  ],
};

// ---------- One source of truth, and its copies ----------
const dots = (shift, tone) => [14, 40, 66].map((x, i) => ({ at: x + shift, text: ['order 1001', 'price change', 'order 1002'][i], tone }));
const truth = (at) => ({
  kind: 'lanes', at, ticks: [{ at: 6, text: 'earlier' }, { at: 94, text: 'later' }],
  label: 'The orders database and two copies over time. Every change is written to the orders database first and reaches the cache and the search index a moment later.',
  views: [
    {
      label: '1. Written once',
      lanes: [
        { label: 'Orders database', sub: 'source of truth', dots: dots(0, 'accent') },
        { label: 'Redis', sub: 'cache' },
        { label: 'Search index', sub: 'product search' },
      ],
      say: 'Every change is written in one place first. If two stores disagree, this one is right.',
    },
    {
      label: '2. Copied one way',
      lanes: [
        { label: 'Orders database', sub: 'source of truth', dots: dots(0) },
        { label: 'Redis', sub: 'cache', dots: dots(7, 'soft') },
        { label: 'Search index', sub: 'product search', dots: dots(13, 'soft') },
      ],
      say: 'The copies follow a moment later and never write back.',
    },
    {
      label: '3. A copy is lost',
      lanes: [
        { label: 'Orders database', sub: 'source of truth', dots: dots(0) },
        { label: 'Redis', sub: 'cache', segs: [{ from: 0, to: 44, text: 'serving' }, { from: 44, to: 62, text: 'empty', tone: 'ghost' }, { from: 62, to: 100, text: 'filled again from the source', tone: 'accent' }] },
        { label: 'Search index', sub: 'product search', dots: dots(13, 'soft') },
      ],
      marks: [{ at: 44, text: 'Redis restarts' }],
      say: 'A lost copy is rebuilt from the source. A lost source cannot be rebuilt from a copy.',
    },
  ],
});

export const ch7 = [
  {
    chapter: 7, title: 'Search',
    slides: [
      {
        title: 'A sorted index: equals, starts with, and no further',
        term: 'Index seek and range scan',
        define: 'An equality filter on an indexed column walks the B-tree to one entry: a seek. Values with the same beginning sit together, so "starts with" is one seek and a read along the index: a range scan.',
        text: `The index from chapter 4, now on product names. Try three questions on it.`,
        viz: SORTED,
        notes: 'Say the chapter’s message first: restraint. Most systems need one database, and each extra store must earn its place by answering a question the first one cannot. Search shows where the first one runs out. Press 1, 2, 3. Equals is the lookup from chapter 4: three or four levels of a tree, whatever the table size. Starts-with uses the same index: this is the phone book, which finds every name that starts with "Sm" and cannot find every name that ends in "son". Contains is where it stops: the word can sit anywhere in the name, so the sorting does not help and every entry is read.',
      },
      {
        title: 'A word needs its own index',
        term: 'Full-text: inverted index',
        define: 'Full-text search uses an inverted index: a list of every word together with the rows that contain it. It answers which rows contain a word without reading the rows.',
        text: 'A full-text index is a list of words, each with the products that contain it.',
        points: [
          'Built into SQL Server and PostgreSQL.',
          'Elasticsearch adds ranking, typo tolerance and word stems.',
        ],
        viz: WORD_INDEX,
        notes: 'The same products, stored another way: sorted by word. A word in the middle of a name is now one lookup. Press 2 for two words: two lookups, and the answer is what the two lists share. SQL Server and PostgreSQL both have this built in, so it does not yet need a second store. A search engine earns its place when ranking, typing mistakes and word stems matter to the product.',
      },
      {
        title: 'Same meaning, no shared word',
        term: 'Vector search: embeddings',
        define: 'An embedding is a list of numbers that a model produces for a text, placed so that similar meanings are close together. A vector index finds the nearest neighbours of a query.',
        text: 'A model turns each text into a list of numbers, so that similar meanings land close together. The question gets numbers too, and the nearest products are the answer.',
        viz: MEANING,
        notes: 'No word of "something to keep my coffee hot" appears in "thermal mug", so the word index finds nothing. Here every product is a point, and products that mean similar things sit near each other. The diamond is the question, placed by the same model. The ring holds its three nearest neighbours. Press 2 and 3 for two more questions. Picture level only: no index algorithms today. The list of numbers is called an embedding, and a vector index is a layout for finding the closest ones quickly.',
      },
    ],
  },
  {
    chapter: 7, title: 'The one idea of Act 2',
    slides: [
      {
        kind: 'statement', title: 'Storage layout follows the question',
        text: 'A relational database is laid out for “give me this one order and let me change it safely”. Words and meanings are two questions it answers poorly.',
        notes: 'The one idea that ties Act 2 together. An index is a sorted copy built for one question. A search index is a layout for "which rows contain this word". A vector index is a layout for "what is similar to this". A column store is a layout for "sum over millions of rows". So choosing a database continues the index chapter. There are a few more such questions, and the next slide goes through them.',
      },
    ],
  },
  {
    chapter: 7, title: 'Choosing a database',
    slides: [
      {
        title: 'Pick the store by what the system must do',
        term: 'Database types',
        define: 'Relational, key-value, document, wide-column, search, vector and column stores. Each is laid out for one kind of question.',
        text: 'Seven things the Orders shop has to do. Each names the store that fits, and what to try first in the database already there.',
        viz: NEEDS,
        notes: 'Click a need on the left, or press 1 to 7. Each card answers two things: which kind of database is laid out for this, and what the database we already run can do before a new one is added. Go through the ones the audience reacts to; three or four are enough. The second line of each card is the restraint: a JSON column, a full-text index, a partitioned table, a columnstore index and pgvector all live inside the database a team already has. The next slide shows how many stores a system ends up with in practice.',
      },
      {
        title: 'Most systems run one database',
        term: 'Polyglot persistence',
        define: 'Using more than one kind of database in one system, each for the question it answers best. Every extra one is one more to run.',
        text: 'A realistic growth path. Six kinds of database in one product is over-engineering outside the largest platforms.',
        refs: ['BW-04'],
        viz: GROWTH,
        notes: 'Read the first column slowly. Attributes that vary go in a JSON column, search uses the built-in full-text index, and that covers the large majority of what we build. Each later column adds one store for one reason. Stack Overflow’s three stores are from its 2016 architecture write-up, which is why the line says "has served". One product running six kinds of database is real only at the scale of the largest platforms. Anywhere else it is over-engineering, which was the subject of the BW-04 pre-watch. We run six kinds as a company, across different systems. That is a different thing. Optional chat prompt: how many different databases does your current project use?',
      },
    ],
  },
  {
    chapter: 7, title: 'Six stores',
    slides: [
      {
        title: 'SQL Server, Azure SQL: start here',
        term: 'Relational database',
        define: 'Tables, keys, SQL and ACID transactions. Also written RDBMS. The default choice for business data.',
        text: 'Six stores we run, each in a system where it fits. Most systems need only this first one.',
        tab: tab('Relational'),
        code: {
          title: 'What the data looks like: related tables, changed together', lang: 'sql',
          text: `
BEGIN TRANSACTION;
  INSERT INTO Orders (OrderId, CustomerId, Total)
  VALUES (1001, 42, 1250.00);
  UPDATE Stock SET Qty = Qty - 1
  WHERE ProductId = 7 AND Qty > 0;
COMMIT;`,
        },
        table: facts(
          'Orders, billing, bookings, HR or ERP: anything with money and related records.',
          'Keeping logs or click events for ever in the same database.',
          'Measure page reads, not seconds. Keep Query Store on.',
        ),
        notes: 'Six slides, about 45 seconds each: a sample of the data, where it fits, the wrong pick, one tip. The tabs above the sample jump between them. They are six different systems; no single product here runs all six. Where a project of our own uses a store, name it in place of the generic example. This first one is Act 1 on one slide. The longer list of tips for every store is in the field guide handout, part B.',
      },
      {
        title: 'Redis: fast, and allowed to forget',
        term: 'In-memory key-value store',
        define: 'Data is kept in memory and fetched by one key. Extremely fast, with expiry built in. Used as a cache, for sessions and for counters.',
        text: 'What needs an answer in under a millisecond, and can be lost without harm?',
        refs: ['BW-03'],
        tab: tab('Redis'),
        code: {
          title: 'What the data looks like: a key, a value, an expiry', lang: 'sh',
          text: `
SET login-code:42 "918273" EX 300    # gone after 300 seconds
GET login-code:42                    # "918273"
INCR calls:42:14:32                  # 17 calls this minute`,
        },
        table: facts(
          'Login codes that expire in five minutes, sessions, API rate limiting, “drivers near me”.',
          'The only copy of anything that matters: a restart can empty it.',
          `Give every key an expiry. Never run ${c('KEYS *')} in production: one slow command blocks everyone.`,
        ),
        notes: 'Rate limiting was in BW-03. The headline is the whole design: it is fast because the data is in memory, and what is in memory can vanish on a restart. Redis runs one command at a time, which is why one slow command blocks everyone. Caching strategies belong to BW-06. Handout: SCAN in place of KEYS; a memory limit and an eviction policy chosen on purpose.',
      },
      {
        title: 'MongoDB: one document, any shape',
        term: 'Document database',
        define: 'Stores each record as one JSON-like document, and documents in one collection may have different fields. One of the NoSQL families.',
        text: 'What if each record has its own shape, and is read whole?',
        tab: tab('MongoDB'),
        code: {
          title: 'What the data looks like: two products, different fields', lang: 'js',
          text: `
{ _id: 7,  name: "Thermal mug", price: 18.5,
  capacityMl: 450, lid: "screw" }

{ _id: 12, name: "Rain jacket", price: 64.0,
  sizes: ["S", "M", "L"], waterproof: true }`,
        },
        table: facts(
          'A catalogue where a mug and a jacket have different fields. Forms that all differ. Content management.',
          'Heavily related data that needs reports across many collections.',
          `Store together what is read together. Use ${c('explain()')} and look for a collection scan.`,
        ),
        notes: 'A mug has a capacity and a jacket has sizes. In tables that is many empty columns or many small tables; a document simply holds the fields it has. The wrong pick is the mirror image: data that is mostly relationships. explain() is the execution plan from chapter 4 under another name, and a collection scan is the table scan. From chapter 6: it can spread data across machines by a shard key.',
      },
      {
        title: 'Cassandra: built for endless writes',
        term: 'Wide-column database',
        define: 'Rows are grouped by a partition key and spread over many machines. Built for very high write volume, read back by key.',
        text: 'What if writes never stop, and every read goes by one key?',
        tab: tab('Cassandra'),
        code: {
          title: 'What the data looks like: one table for one question', lang: 'sql', hl: [5],
          text: `
CREATE TABLE van_positions (
  van_id int,
  at     timestamp,
  lat    double,  lon double,
  PRIMARY KEY (van_id, at)     -- one van together, sorted by time
) WITH CLUSTERING ORDER BY (at DESC);

SELECT * FROM van_positions WHERE van_id = 12 LIMIT 100;`,
        },
        table: facts(
          'Chat history, delivery tracking pings, sensor readings, audit trails.',
          'Small data, ad hoc reports, anything that needs joins.',
          `One table per query. Keep partitions bounded. Needing ${c('ALLOW FILTERING')} means the table is wrong.`,
          'Discord kept billions of messages in it.',
        ),
        notes: 'The highlighted line is the design: all positions of one van are stored together, newest first, so "the last 100 positions of van 12" is one read from one place. Discord: its 2017 engineering post; it has since moved to another store of the same family, so "kept" is deliberate. From chapter 6: every node accepts writes and there is no single primary. A table is designed backwards from the one query it serves, and the partition key decides where a row lives. ALLOW FILTERING is Cassandra warning that it must read across partitions: the full scan of chapter 4.',
      },
      {
        title: 'Vector search: Pinecone is one of several',
        term: 'Vector database',
        define: 'Stores embeddings and finds the nearest ones to a query. It can be a dedicated service or an extension of a relational database.',
        text: 'What is nearest in meaning? PostgreSQL (with pgvector) and Azure SQL hold vectors too.',
        tab: tab('Vector'),
        code: {
          title: 'What a query looks like: pgvector inside PostgreSQL', lang: 'sql', hl: [2],
          text: `
SELECT name
FROM products
ORDER BY embedding <=> $1    -- $1: the question, as numbers
LIMIT 3;`,
        },
        table: facts(
          '“Ask our documents” assistants for support or HR policy. Duplicate tickets. Search by meaning.',
          'Exact lookups and filters. Being the home of the documents themselves.',
          'Already on PostgreSQL with up to a few million vectors? pgvector keeps data and vectors in one database.',
          'A dedicated service such as Pinecone earns its place at larger scale, or when nobody should have to run it.',
        ),
        notes: 'The map of meanings from the start of this chapter, as a query. The highlighted line sorts products by distance from the question and keeps the nearest three. pgvector is an extension to PostgreSQL; it has to be installed. The tip is in two parts: the last row says when the database we already run is enough, and the line under the table says when a dedicated service earns its place. The documents themselves live elsewhere; the vector store holds the numbers and a pointer back. Handout: use the same embedding model for writing and for querying.',
      },
      {
        title: 'Search engine: a copy that ranks',
        term: 'Search engine',
        define: 'A store built on inverted indexes that returns the best matches first, with typo tolerance and word stems.',
        text: 'Which products contain these words, best match first, typos forgiven? Elasticsearch and OpenSearch.',
        tab: tab('Search engine'),
        code: {
          title: 'What a query looks like: a search with a typo in it', lang: 'js', hl: [3],
          text: `
GET /products/_search
{ "query": { "match": { "name": {
    "query": "wireles mouse",
    "fuzziness": "AUTO"
} } } }`,
        },
        table: facts(
          'Product or site search with typos and ranking. Log search.',
          'The source of truth: it is fed from the main database and runs slightly behind.',
          `Deep paging is slow there too, for the same reason as ${c('OFFSET')}.`,
        ),
        notes: 'The index of words from the start of this chapter, grown into a product. The highlighted line has a typo, and the search still finds the wireless mouse. It is always fed from the main database, so it runs slightly behind and can be rebuilt from it. Deep paging has the OFFSET problem from chapter 4: everything before the page is read and thrown away. Handout: field mappings are decided up front, and changing them means re-indexing. That was the last of the six.',
      },
    ],
  },
  {
    chapter: 7, title: 'OLTP and OLAP',
    slides: [
      {
        title: 'Analysis reads the table the other way',
        term: 'OLTP and OLAP',
        define: 'OLTP (online transaction processing): many small reads and writes that run the business. OLAP (online analytical processing): a few very large read-only questions over history.',
        text: 'Running the business is many small reads and writes: OLTP. Analysis is a few huge questions across years: OLAP.',
        viz: ORDERS_GRID,
        notes: 'The same five orders, read two ways. Press 1: the order page wants one whole row, and a row store keeps each row together on a page, which is everything Act 1 was about. Press 2: revenue wants one column from every row. A row store has to read every whole row to get it. A column store keeps each column together, so it reads one fifth of this table, and far less of a wide one. A huge question such as revenue by category by month for three years, run on the live orders database, slows customers down.',
      },
      {
        title: 'Climb only as far as the reports need',
        term: 'Warehouse, lake, lakehouse',
        define: 'A data warehouse holds cleaned, structured data for OLAP. A data lake holds raw files. A lakehouse, the model behind Databricks, adds tables and SQL on top of a lake.',
        text: 'Five steps again, cheapest first.',
        table: {
          head: ['Step', 'What it is', 'Use it when'],
          rows: [
            ['Read replica', 'Reports read a copy of the live database', 'A handful of reports slow the live system'],
            ['Columnstore index', 'A column-by-column copy inside the same SQL Server', 'Reports scan millions of rows, but the data fits one database'],
            ['Data warehouse', 'A separate analysis database, loaded on a schedule: Synapse, Fabric, Snowflake, BigQuery', 'Several sources to combine, years of history, dashboards as a product'],
            ['Data lake', 'Cheap file storage for raw data of any shape', 'Too varied or too large for a warehouse, or questions not known yet'],
            ['Lakehouse', 'A lake with tables and query engines on top, such as Databricks', 'Machine learning and SQL analysis on the same data'],
          ],
          hl: 1,
          note: '20 GB of orders and five reports need one of the first two steps. A lake nobody looks after becomes a swamp.',
        },
        notes: 'The read replica is the one from chapter 6. The highlighted row is the column store from the previous slide, built into SQL Server and Azure SQL; PostgreSQL has none built in. A warehouse arranges data as facts (orders) and dimensions (customer, product, date). A lake holds files: exports, logs, JSON, images. How data gets there: it is copied out of the operational databases, nightly or continuously, landed raw, then cleaned and shaped in stages. The line under the table is the when-not-to: the size of the data and the number of questions decide. Handout, part B: never point dashboards at the live orders database, and give every dataset an owner and a description.',
      },
    ],
  },
  {
    chapter: 7, title: 'Further afield',
    slides: [
      {
        title: 'The same idea, further afield',
        skip: true,
        text: 'One line each. The layout still follows the question.',
        table: {
          rows: [
            ['Server metrics and logs', 'A time series store and a log store: Prometheus, Loki, the ELK stack. DevOps run these already.'],
            ['Apps that work offline', 'SQLite on the phone, IndexedDB in the browser. Syncing later brings back two edits to one record.'],
            ['Managed cloud versions', 'Cosmos DB, DynamoDB, Firestore: the same families, run for us.'],
            ['Who is connected to whom', 'A graph database.'],
          ],
        },
        notes: 'One line each, under a minute in total. Skip if late. A time series store keeps numbers over time. Loki indexes the labels and leaves the log text alone; Elasticsearch, in the ELK stack, indexes the text. Two edits to one record is the chapter 3 problem again.',
      },
    ],
  },
  {
    chapter: 7, title: 'Before adding a database',
    slides: [
      {
        title: 'Five questions before adding a database',
        text: 'Each extra store is one more thing to secure, back up and monitor.',
        table: {
          rows: [
            ['1. Shape', 'Related records, documents, key and value, events in time order, text, or meaning?'],
            ['2. Questions', 'Which will be asked, and are they known in advance?'],
            ['3. Never wrong', 'What must never be wrong? Money and stock need transactions.'],
            ['4. Size', 'How much, how fast, and growing how?'],
            ['5. Owner', 'Who backs it up, monitors it, is woken by it? Can the database we have do it well enough?'],
          ],
          hl: 4,
        },
        notes: 'The first four choose the kind of store. The fifth decides whether to add one at all: someone has to run it, and the database we already have may answer the question well enough. A JSON column, a full-text index or pgvector is often that answer.',
      },
    ],
  },
  {
    chapter: 7, title: 'Source of truth',
    slides: [
      {
        title: 'One source of truth',
        term: 'Source of truth',
        define: 'The one store where a fact is written, and which wins any disagreement. Every other store holds a copy derived from it.',
        text: 'With several stores, an order still has one home. Every other store holds a copy made from it.',
        viz: truth(0),
        notes: 'The realistic end state for the Orders shop: the orders database, with Redis and a search index beside it. Three stores, as in the Stack Overflow example. Each lane is one store, and time runs left to right. In this first view only the orders database has anything: every change starts there.',
      },
      {
        title: 'Copies are fed one way',
        term: 'One-way synchronization',
        define: 'Copies are fed from the source of truth, either by change data capture, which reads the transaction log, or by events on a queue. The copies are eventually consistent and can be rebuilt.',
        text: 'Redis and the search index never write back. They run slightly behind, and can be rebuilt from the source.',
        refs: ['BW-06'],
        viz: truth(1),
        notes: 'One direction only. Each change shows up in the copies a moment later: that is the replica lag of chapter 6 again, so the same frontend advice applies. Press 3: Redis restarts and comes back empty. Nothing is lost, because it is filled again from the orders database. The reverse does not work, and chapter 8 asks for a backup answer for every store that is a source of truth. BW-06 shows how the feeding is done with queues.',
      },
    ],
  },
  {
    chapter: 7, title: 'Choosing a database',
    slides: [
      {
        kind: 'checkpoint', title: 'Start with one. Make the rest earn it.',
        know: 'Choose a store by the question. Start with one; every extra store must earn its place.',
        notes: 'No suspect card in this chapter: the board stays at six of six. For the roles, if there is time. Frontend: when someone proposes a new database, ask which question it answers that the current one cannot. DevOps: ask the same, and who will run it. Planned clock: 2:14.',
      },
    ],
  },
];
