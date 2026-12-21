// Chapter 7. How search works, and choosing the right database (18 minutes).

import { diagram } from './case.js';

// One arrow. 'off' draws it dashed (a path not in use), false leaves it still,
// anything else is its flow.
const wire = (from, to, flow = true) => ({ from, to, flow: flow === 'off' ? false : flow, dashed: flow === 'off' });

// ---------- Picture 1: four rungs of search ----------
// The query stands on the left. Each store that answers it arrives one step
// further up the screen: sorted index at the bottom, full-text on the right,
// vector index at the top. A store that cannot answer is greyed out. The
// sorted index loses its tag from rung three on: by then other boxes and the
// second arrow stand up-screen of it.
const query = (o = {}) => ({ x: -1.25, y: 1.25, title: 'Query', sub: 'the question', tone: 'a', ...o });
const sorted = (o = {}) => ({ x: 1.25, y: 1.25, title: 'Sorted index', sub: 'values in order', tone: 'd', ...o });
const fulltext = (o = {}) => ({ x: 1.25, y: -1.25, title: 'Full-text', sub: 'index of words', tone: 'b', ...o });
const vector = (o = {}) => ({ x: -1.25, y: -1.25, title: 'Vector index', sub: 'lists of numbers', tone: 'c', ...o });
const ask1 = (flow) => ({ ask1: wire('query', 'sorted', flow) });
const ask2 = (flow) => ({ ask2: wire('query', 'fulltext', flow) });
const ask3 = { ask3: wire('query', 'vector') };

// ---------- Picture 2: several stores, one source of truth ----------
// The orders database in the middle feeds Redis and the search index below
// it. The two optional stores arrive last, behind it, on dashed arrows. Once
// they are there, only they and the orders database carry tags.
const ordersDb = (o = {}) => ({ x: 0, y: 0, title: 'Orders DB', sub: 'SQL Server', tone: 'd', ...o });
const redis = (o = {}) => ({ x: 2.5, y: 0, title: 'Redis', sub: 'cache, sessions', tone: 'a', ...o });
const search = (o = {}) => ({ x: 0, y: 2.5, title: 'Search index', sub: 'product search', tone: 'b', ...o });
const warehouse = (o = {}) => ({ x: -2.5, y: 0, title: 'Warehouse', sub: 'reports', tone: 'f', ...o });
const vectors = (o = {}) => ({ x: 0, y: -2.5, title: 'Vector index', sub: 'nearest meanings', tone: 'c', ...o });
const feeds = (flow) => ({ feedRedis: wire('ordersDb', 'redis', flow), feedSearch: wire('ordersDb', 'search', flow) });
const optional = { feedWarehouse: wire('ordersDb', 'warehouse', 'off'), feedVectors: wire('ordersDb', 'vectors', 'off') };

// One store, one slide: where it fits, why, where it is the wrong pick, one tip.
const store = (fits, why, wrong, tip, note) => ({
  rows: [['Fits', fits], ['Why', why], ['Wrong pick', wrong], ['Expert tip', tip]],
  ...(note ? { note } : {}),
});

export const ch7 = [
  {
    chapter: 7, title: 'Search',
    createScene: diagram('A query answered by three kinds of index in turn: sorted, full-text and vector'),
    slides: [
      {
        title: 'Rung one: an exact match is a seek',
        term: 'Exact match: index seek',
        define: 'An equality filter on an indexed column is answered by walking the B-tree to one entry.',
        text: 'Find order <code>ORD-1001</code>. A sorted index walks straight to it.',
        state: { nodes: { query: query({ tag: 'equals ORD-1001' }), sorted: sorted({ cls: 'is-active', tag: 'seek: one entry', tagTone: 'accent' }) }, links: { ...ask1() } },
        notes: 'Say the chapter’s message first: restraint. Most systems need one database, and each extra store must earn its place by answering a question the first one cannot. Search shows where the first one runs out. Four rungs, about 40 seconds each, each a different question. Rung one is the lookup from chapter 4: three or four levels of a tree, whatever the table size.',
      },
      {
        title: 'Rung two: “starts with” is a range',
        term: 'Prefix search: range scan',
        define: 'Values with the same beginning sit together in a sorted index. One seek finds the first, then the database reads along the index.',
        text: 'Everything that starts with <code>ORD-10</code> sits side by side in the same index. One seek, then read along.',
        state: { nodes: { query: query({ tag: 'starts ORD-10' }), sorted: sorted({ cls: 'is-active', tag: 'range: neighbours', tagTone: 'accent' }) }, links: { ...ask1() } },
        notes: 'The same index, a different question. This is the phone book from chapter 4: it finds every name that starts with "Sm", and cannot find every name that ends in "son".',
      },
      {
        title: 'Rung three: a word needs its own index',
        term: 'Full-text: inverted index',
        define: 'Full-text search uses an inverted index: a list of every word together with the rows that contain it. It answers which rows contain a word without reading the rows.',
        text: `<code>LIKE '%wireless%'</code> scans every row. A full-text index stores each word with the rows that contain it.`,
        points: [
          'Built into SQL Server and PostgreSQL.',
          'Elasticsearch adds ranking, typo tolerance and word stems.',
        ],
        state: { nodes: { query: query({ tag: 'contains wireless' }), sorted: sorted({ cls: 'is-out' }), fulltext: fulltext({ cls: 'is-active', tag: 'word to rows', tagTone: 'accent' }) }, links: { ...ask1('off'), ...ask2() } },
        notes: 'The sorted index is greyed out: a word in the middle of a text is not where the sorting helps. A full-text index is another layout: a list of words, each with the rows that contain it. SQL Server and PostgreSQL both have one built in, so this rung does not yet need a second store. A search engine earns its place when ranking, typing mistakes and word stems matter to the product.',
      },
      {
        title: 'Rung four: same meaning, no shared word',
        term: 'Vector search: embeddings',
        define: 'An embedding is a list of numbers that a model produces for a text, placed so that similar meanings are close together. A vector index finds the nearest neighbours of a query.',
        text: '“Something to keep my coffee hot” should find the thermal mug. An embedding turns text into a list of numbers; similar meanings land close together.',
        points: ['A vector index finds the nearest ones.'],
        state: { nodes: { query: query({ tag: 'keep my coffee hot' }), sorted: sorted({ cls: 'is-out' }), fulltext: fulltext({ cls: 'is-out', tag: 'no shared word' }), vector: vector({ cls: 'is-active', tag: 'nearest meaning', tagTone: 'accent' }) }, links: { ...ask1('off'), ...ask2('off'), ...ask3 } },
        notes: 'No word of the question appears in "thermal mug", so the word index is greyed out as well. A model turns each text into a list of numbers, the embedding, so that texts with similar meanings get lists that are close together. The vector index is a layout for finding the closest lists. Picture level only: no index algorithms today. By this rung the relational index has run out.',
      },
    ],
  },
  {
    chapter: 7, title: 'The one idea of Act 2',
    slides: [
      {
        kind: 'statement', title: 'Storage layout follows the question',
        text: 'The relational database answers “give me this one order and let me change it safely”. The four rungs showed two questions it answers poorly.',
        notes: 'The one idea that ties Act 2 together. An index is a sorted copy built for one question. A search index is a layout for "which rows contain this word". A vector index is a layout for "what is similar to this". A columnar store is a layout for "sum over millions of rows". So choosing a database is the index chapter continued, and not a new subject. There are a few more such questions; the rest of the chapter goes through them.',
      },
    ],
  },
  {
    chapter: 7, title: 'Polyglot persistence',
    slides: [
      {
        title: 'Most systems run one database',
        term: 'Polyglot persistence',
        define: 'Using more than one kind of database in one system, each for the question it answers best. Every extra one is one more to run.',
        text: 'A realistic growth path, not an architecture poster.',
        table: {
          head: ['Stage', 'What it runs', 'How common'],
          rows: [
            ['Most business systems', 'One relational database, with a JSON column and built-in full-text search', 'The large majority of what we build'],
            ['Busy web application', 'Relational plus Redis', 'Very common'],
            ['Search matters to the product', 'Plus a search engine', 'Common in e-commerce and content sites'],
            ['Reports slow down the live system', 'Plus a read replica or a columnar warehouse', 'Common once data is large'],
            ['One specific workload', 'A document, wide-column or vector store (MongoDB, Cassandra, Pinecone), for that workload only', 'Only when that workload exists'],
          ],
          hl: 0,
        },
        notes: 'Read the first row slowly. Attributes that vary go in a JSON column, search uses the built-in full-text index, and that covers the large majority of what we build. Each later row adds one store for one reason. Columnar means stored column by column, which suits sums over millions of rows; it comes back in a few slides. Optional chat prompt: how many different databases does your current project use?',
      },
      {
        title: 'A very busy site, three stores',
        text: 'Stack Overflow has served from SQL Server, Redis and Elasticsearch. Six kinds in one product is over-engineering outside the largest platforms.',
        figure: { value: 3, label: 'stores' },
        refs: ['BW-04'],
        notes: 'Stack Overflow is one of the busiest developer sites; the three stores are from its 2016 architecture write-up (checked), which is why the slide says "has served". One product running six kinds of database is real only at the scale of the largest platforms. Anywhere else it is over-engineering, which was the subject of the BW-04 pre-watch. We run six kinds as a company, across different systems. That is a different thing.',
      },
    ],
  },
  {
    chapter: 7, title: 'Database types',
    slides: [
      {
        title: 'SQL Server, Azure SQL: start here',
        term: 'Relational database',
        define: 'Tables, keys, SQL and ACID transactions. Also written RDBMS. The default choice for business data.',
        text: 'Six stores we run, each in a system where it fits. This is the first: most systems need only this one.',
        table: store(
          'Orders, billing, bookings, HR or ERP: anything with money and related records.',
          'Transactions, relationships, and rules enforced by the database.',
          'Keeping logs or click events for ever in the same database.',
          'Measure page reads, not seconds. Keep Query Store on.',
        ),
        notes: 'Six slides, about 45 seconds each: the fit, the wrong pick, one tip. They are six different systems, not one product running six stores. Where a project of our own uses a store, name it in place of the generic example. This first one is Act 1 on one slide. The longer list of tips for every store is in the field guide handout, part B.',
      },
      {
        title: 'Redis: fast, and allowed to forget',
        term: 'In-memory key-value store',
        define: 'Data is kept in memory and fetched by one key. Extremely fast, with expiry built in. Used as a cache, for sessions and for counters.',
        text: 'The question: what needs an answer in under a millisecond, and can be lost without harm?',
        table: store(
          'Login codes that expire in five minutes, sessions, API rate limiting, “drivers near me”.',
          'In memory: answers in under a millisecond, with expiry built in.',
          'The only copy of anything that matters: a restart can empty it.',
          'Give every key an expiry. Never run <code>KEYS *</code> in production: one slow command blocks everyone.',
        ),
        refs: ['BW-03'],
        notes: 'Rate limiting was in BW-03. The headline is the whole design: it is fast because the data is in memory, and what is in memory can vanish on a restart. Redis runs one command at a time, which is why one slow command blocks everyone. Caching strategies belong to BW-06. Handout: SCAN, not KEYS; a memory limit and an eviction policy chosen on purpose.',
      },
      {
        title: 'MongoDB: one document, any shape',
        term: 'Document database',
        define: 'Stores each record as one JSON-like document, and documents in one collection may have different fields. One of the NoSQL families.',
        text: 'The question: what if each record has its own shape, and is read whole?',
        table: store(
          'A catalogue where a phone and a shirt have different fields. Forms that all differ. Content management.',
          'One document holds the whole thing, whatever its shape.',
          'Heavily related data that needs reports across many collections.',
          'Store together what is read together. Use <code>explain()</code> and look for a collection scan.',
        ),
        notes: 'A phone has a screen size and a shirt has a sleeve length. In tables that is many empty columns or many small tables; a document simply holds the fields it has. The wrong pick is the mirror image: data that is mostly relationships. explain() is the execution plan from chapter 4 under another name, and a collection scan is the table scan. From chapter 6: it can spread data across machines by a shard key.',
      },
      {
        title: 'Cassandra: built for endless writes',
        term: 'Wide-column database',
        define: 'Rows are grouped by a partition key and spread over many machines. Built for very high write volume, read back by key.',
        text: 'The question: what if writes never stop, and every read goes by one key?',
        table: store(
          'Chat history, delivery tracking pings, sensor readings, audit trails.',
          'Enormous write volume, read back by one key in time order, over many machines and regions.',
          'Small data, ad hoc reports, anything that needs joins.',
          'One table per query. Keep partitions bounded. Needing <code>ALLOW FILTERING</code> means the table is wrong.',
          'Discord kept billions of messages in it. Netflix keeps viewing history in it.',
        ),
        notes: 'Discord: its 2017 engineering post (checked); it has since moved to another store of the same family, so "kept" is deliberate. Netflix: from its engineering blog; the page did not load when checked, so drop it if challenged. From chapter 6: every node accepts writes and there is no single primary. A table is designed backwards from the one query it serves, and the partition key decides where a row lives. ALLOW FILTERING is Cassandra warning that it must read across partitions: the full scan of chapter 4.',
      },
      {
        title: 'Vector search: not only Pinecone',
        term: 'Vector database',
        define: 'Stores embeddings and finds the nearest ones to a query. It can be a dedicated service or an extension of a relational database.',
        text: 'PostgreSQL (with pgvector) and Azure SQL hold vectors too. The question: what is nearest in meaning?',
        table: store(
          '“Ask our documents” assistants for support or HR policy. Duplicate tickets. Search by meaning.',
          'Finds the nearest neighbours among embeddings.',
          'Exact lookups and filters. Being the home of the documents themselves.',
          'Already on PostgreSQL with up to a few million vectors? pgvector keeps data and vectors in one database.',
          'A dedicated service such as Pinecone earns its place at larger scale, or when nobody should have to run it.',
        ),
        notes: 'Rung four from the start of this chapter. pgvector is an extension to PostgreSQL, not a built-in feature. The tip is in two parts: the last row says when the database we already run is enough, and the line under the table says when a dedicated service earns its place. The documents themselves live elsewhere; the vector store holds the numbers and a pointer back. Handout: use the same embedding model for writing and for querying.',
      },
      {
        title: 'Search engine: a copy that ranks',
        term: 'Search engine',
        define: 'A store built on inverted indexes that returns the best matches first, with typo tolerance and word stems.',
        text: 'Elasticsearch, OpenSearch. The question: which rows contain this word, best match first?',
        table: store(
          'Product or site search with typos and ranking. Log search.',
          'An index from each word to the rows that contain it, with ranking.',
          'The source of truth: it is fed from the main database and runs slightly behind.',
          'Deep paging is slow there too, for the same reason as <code>OFFSET</code>.',
        ),
        notes: 'Rung three, grown into a product. It is always fed from the main database, so it runs slightly behind and can be rebuilt from it. Deep paging has the OFFSET problem from chapter 4: everything before the page is read and thrown away. Handout: field mappings are decided up front, and changing them means re-indexing. That was the last of the six.',
      },
    ],
  },
  {
    chapter: 7, title: 'OLTP and OLAP',
    slides: [
      {
        title: 'Analysis asks the opposite question',
        term: 'OLTP and OLAP',
        define: 'OLTP (online transaction processing): many small reads and writes that run the business. OLAP (online analytical processing): a few very large read-only questions over history. A data warehouse holds cleaned, structured data for OLAP. A data lake holds raw files. A lakehouse, the model behind Databricks, adds tables and SQL on top of a lake.',
        text: 'Many small reads and writes run the business. Analysis asks a few huge questions across years. Climb only as far as needed.',
        table: {
          head: ['Step', 'What it is', 'Use it when'],
          rows: [
            ['Read replica', 'Reports read a copy of the live database', 'A handful of reports slow the live system'],
            ['Columnstore index', 'A column-by-column copy inside the same SQL Server', 'Reports scan millions of rows, but the data fits one database'],
            ['Data warehouse', 'A separate analysis database, loaded on a schedule: Synapse, Fabric, Snowflake, BigQuery', 'Several sources to combine, years of history, dashboards as a product'],
            ['Data lake', 'Cheap file storage for raw data of any shape', 'Too varied or too large for a warehouse, or questions not known yet'],
            ['Lakehouse', 'A lake with tables and query engines on top, such as Databricks', 'Machine learning and SQL analysis on the same data'],
          ],
        },
        notes: 'A huge question: revenue by category by month for three years. Running it on the live orders database slows customers down. The read replica is the one from chapter 6. A columnstore index reads only the columns a report needs; it is built into SQL Server and Azure SQL, and PostgreSQL has none built in. A warehouse arranges data as facts (orders) and dimensions (customer, product, date). A lake holds files: exports, logs, JSON, images. How data gets there: it is copied out of the operational databases, nightly or continuously, landed raw, then cleaned and shaped in stages.',
      },
      {
        title: 'A replica, not a data platform',
        text: 'That needs a replica or a columnstore index, not a platform. A lake nobody looks after becomes a swamp.',
        figure: { value: 20, unit: 'GB', label: 'of orders, and five reports' },
        notes: 'When not to. The size of the data and the number of questions decide, not the fashion. Handout, part B: never point dashboards at the live orders database, and give every dataset an owner and a description.',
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
        notes: 'One line each, under a minute in total. Skip if late: the last row, the graph database. A time series store keeps numbers over time. Loki indexes the labels, not the log text; Elasticsearch, in the ELK stack, indexes the text. WhatsApp keeps your messages in a SQLite file on your phone: widely documented, not checked against a source for this session. Two edits to one record is the chapter 3 problem again.',
      },
    ],
  },
  {
    chapter: 7, title: 'Before adding a database',
    slides: [
      {
        title: 'Five questions before adding a database',
        text: 'Each extra store must earn its place.',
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
    createScene: diagram('The orders database feeding Redis and a search index, with a warehouse and a vector index added only if needed'),
    slides: [
      {
        title: 'One source of truth',
        term: 'Source of truth',
        define: 'The one store where a fact is written, and which wins any disagreement. Every other store holds a copy derived from it.',
        text: 'Orders are written in one place. Every other store holds a copy made from it.',
        state: { nodes: { ordersDb: ordersDb({ cls: 'is-active', tag: 'source of truth', tagTone: 'accent' }), redis: redis(), search: search() }, links: feeds(false) },
        notes: 'This is the realistic final state of the picture that has grown all session: the orders database, with Redis and a search index beside it. Three stores, as in the Stack Overflow example.',
      },
      {
        title: 'Copies are fed one way',
        term: 'One-way synchronization',
        define: 'Copies are fed from the source of truth, either by change data capture, which reads the transaction log, or by events on a queue. The copies are eventually consistent and can be rebuilt.',
        text: 'Redis and the search index never write back. They run slightly behind, and can be rebuilt from the source.',
        refs: ['BW-06'],
        state: { nodes: { ordersDb: ordersDb({ tag: 'all writes' }), redis: redis({ tag: 'can be rebuilt' }), search: search({ cls: 'is-active', tag: 'slightly behind', tagTone: 'accent' }) }, links: feeds(true) },
        notes: 'One direction only. If a copy and the source disagree, the source is right and the copy is rebuilt. Slightly behind is the replica lag of chapter 6 again, so the same frontend advice applies. BW-06 shows how the feeding is done with queues.',
      },
      {
        title: 'Each extra store is one more to run',
        text: 'One more thing to secure, back up and monitor. A warehouse or a vector index joins only if needed.',
        state: { nodes: { ordersDb: ordersDb({ cls: 'is-found', tag: 'source of truth', tagTone: 'accent' }), redis: redis(), search: search(), warehouse: warehouse({ tag: 'only if needed' }), vectors: vectors({ tag: 'only if needed' }) }, links: { ...feeds(true), ...optional } },
        notes: 'The two boxes on dashed arrows are the honest part of the picture: they exist in some systems and not in most. Every box is one more thing to secure, back up and monitor, and chapter 8 asks for a backup answer for each of them.',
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
