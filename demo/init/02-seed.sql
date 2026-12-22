/* ------------------------------------------------------------------
   BW05Demo: data.
   Run by init/seed.sh after 01-schema.sql. Not meant to be run by hand.

   Every value is plain integer arithmetic on the row number, so each
   run produces exactly the same data. No random functions are used.

   Fixed numbers (the slides quote these):
     Customers   100,000
     Orders      5,000,000
                 CustomerId 7    = the large customer, exactly 180,000 orders
                 CustomerId 4242 = the ordinary customer, 48 orders
                 every other customer has 48 to 50 orders
     Order dates 2022-01-01 to 2026-12-15, one order about every 31 seconds
     Products    5,000 in 40 categories, 1 to 3 categories each
     Stock       ProductId 1001 'Thermal Mug' has Qty 1
     OrderLines  for the newest 1,000,000 orders (OrderId above 4,000,000), 1 to 3 lines each

   Note on the arithmetic: every multiplier is below 2,147,483,648, so it is an
   int literal and all the maths stays in bigint. A larger literal would be typed
   as numeric and "/" would stop being integer division.
   ------------------------------------------------------------------ */
USE BW05Demo;
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

/* ------------------------------------------------------------------
   1. Helper: the numbers 1 to 1,000,000. Dropped again in 03-indexes-and-finish.sql.
   ------------------------------------------------------------------ */
RAISERROR('Seed: numbers helper ...', 0, 1) WITH NOWAIT;

CREATE TABLE dbo.SeedNumbers
(
    n int NOT NULL,
    CONSTRAINT PK_SeedNumbers PRIMARY KEY CLUSTERED (n)
);

WITH digits (d) AS
(
    SELECT v.d FROM (VALUES (0), (1), (2), (3), (4), (5), (6), (7), (8), (9)) AS v (d)
)
INSERT INTO dbo.SeedNumbers WITH (TABLOCK) (n)
SELECT 1 + a.d + 10 * b.d + 100 * c.d + 1000 * e.d + 10000 * f.d + 100000 * g.d
FROM digits AS a
CROSS JOIN digits AS b
CROSS JOIN digits AS c
CROSS JOIN digits AS e
CROSS JOIN digits AS f
CROSS JOIN digits AS g;
GO

/* ------------------------------------------------------------------
   2. Customers (100,000) and CustomerProfiles (one per customer)
   ------------------------------------------------------------------ */
RAISERROR('Seed: Customers ...', 0, 1) WITH NOWAIT;

CREATE TABLE #FirstNames (Idx int NOT NULL PRIMARY KEY, FirstName nvarchar(30) NOT NULL);
CREATE TABLE #LastNames  (Idx int NOT NULL PRIMARY KEY, LastName  nvarchar(30) NOT NULL);
CREATE TABLE #Cities     (Idx int NOT NULL PRIMARY KEY, City      nvarchar(60) NOT NULL);

-- 50 first names. 'Jabir' and 'Jabari' give e-mail addresses that START with 'jab' (X1).
INSERT INTO #FirstNames (Idx, FirstName) VALUES
    ( 0, N'Amina'),  ( 1, N'Jabir'),  ( 2, N'Liam'),   ( 3, N'Sofia'),  ( 4, N'Noah'),
    ( 5, N'Priya'),  ( 6, N'Mateo'),  ( 7, N'Yuki'),   ( 8, N'Omar'),   ( 9, N'Elena'),
    (10, N'Arjun'),  (11, N'Chloe'),  (12, N'Farid'),  (13, N'Hana'),   (14, N'Ivan'),
    (15, N'Jabari'), (16, N'Karim'),  (17, N'Lucia'),  (18, N'Marco'),  (19, N'Nadia'),
    (20, N'Oscar'),  (21, N'Rina'),   (22, N'Samir'),  (23, N'Tara'),   (24, N'Viktor'),
    (25, N'Wei'),    (26, N'Zara'),   (27, N'Daniel'), (28, N'Emma'),   (29, N'Felix'),
    (30, N'Grace'),  (31, N'Hasan'),  (32, N'Ines'),   (33, N'Jonas'),  (34, N'Kavya'),
    (35, N'Leo'),    (36, N'Maya'),   (37, N'Nikhil'), (38, N'Olga'),   (39, N'Pablo'),
    (40, N'Rahim'),  (41, N'Sara'),   (42, N'Tomas'),  (43, N'Uma'),    (44, N'Victor'),
    (45, N'Anika'),  (46, N'Bilal'),  (47, N'Clara'),  (48, N'Dmitri'), (49, N'Esra');

-- 40 last names. 'Jabbar' and 'Rajab' give addresses with 'jab' in the MIDDLE (X1).
INSERT INTO #LastNames (Idx, LastName) VALUES
    ( 0, N'Rahman'),    ( 1, N'Silva'),    ( 2, N'Tanaka'),  ( 3, N'Jabbar'),   ( 4, N'Novak'),
    ( 5, N'Khan'),      ( 6, N'Garcia'),   ( 7, N'Mueller'), ( 8, N'Okafor'),   ( 9, N'Rossi'),
    (10, N'Chowdhury'), (11, N'Petrov'),   (12, N'Nguyen'),  (13, N'Haddad'),   (14, N'Larsen'),
    (15, N'Rajab'),     (16, N'Mehta'),    (17, N'Costa'),   (18, N'Ivanov'),   (19, N'Sato'),
    (20, N'Ahmed'),     (21, N'Brown'),    (22, N'Fischer'), (23, N'Gomez'),    (24, N'Hossain'),
    (25, N'Iyer'),      (26, N'Jensen'),   (27, N'Kowalski'),(28, N'Lopez'),    (29, N'Martin'),
    (30, N'Nowak'),     (31, N'Ortiz'),    (32, N'Patel'),   (33, N'Quinn'),    (34, N'Reyes'),
    (35, N'Suzuki'),    (36, N'Torres'),   (37, N'Usman'),   (38, N'Weber'),    (39, N'Yilmaz');

INSERT INTO #Cities (Idx, City) VALUES
    ( 0, N'Dhaka'),    ( 1, N'Lisbon'), ( 2, N'Osaka'), ( 3, N'Toronto'), ( 4, N'Nairobi'),
    ( 5, N'Berlin'),   ( 6, N'Madrid'), ( 7, N'Mumbai'),( 8, N'Sydney'),  ( 9, N'Chicago'),
    (10, N'Istanbul'), (11, N'Warsaw'), (12, N'Lima'),  (13, N'Hanoi'),   (14, N'Oslo'),
    (15, N'Cairo'),    (16, N'Dublin'), (17, N'Seoul'), (18, N'Prague'),  (19, N'Austin');

SET IDENTITY_INSERT dbo.Customers ON;

INSERT INTO dbo.Customers WITH (TABLOCK) (CustomerId, FullName, Email, City, CreatedAt)
SELECT
    n.n,
    fn.FirstName + N' ' + ln.LastName,
    LOWER(fn.FirstName) + N'.' + LOWER(ln.LastName) + CAST(n.n AS nvarchar(10)) + N'@example.com',
    ci.City,
    DATEADD(DAY, CAST((CAST(n.n AS bigint) * 7919) % 1000 AS int), CAST('2019-01-01' AS datetime2(0)))
FROM dbo.SeedNumbers AS n
JOIN #FirstNames AS fn ON fn.Idx = (CAST(n.n AS bigint) * 1103515245 / 65536) % 50
JOIN #LastNames  AS ln ON ln.Idx = (CAST(n.n AS bigint) * 1299709 / 1024) % 40
JOIN #Cities     AS ci ON ci.Idx = (CAST(n.n AS bigint) * 40503 / 16) % 20
WHERE n.n <= 100000;

SET IDENTITY_INSERT dbo.Customers OFF;

-- The large customer is a company.
UPDATE dbo.Customers
SET FullName = N'Harbour Wholesale Ltd',
    Email    = N'purchasing@harbour-wholesale.example',
    City     = N'Lisbon'
WHERE CustomerId = 7;

INSERT INTO dbo.CustomerProfiles WITH (TABLOCK) (CustomerId, Phone, DateOfBirth, MarketingOptIn)
SELECT
    c.CustomerId,
    '+1-202-555-01' + RIGHT('00' + CAST(c.CustomerId % 100 AS varchar(2)), 2),
    CASE WHEN c.CustomerId % 10 = 0 THEN NULL
         ELSE DATEADD(DAY, (c.CustomerId * 7) % 14000, CAST('1960-01-01' AS date))
    END,
    CASE WHEN c.CustomerId % 3 = 0 THEN 1 ELSE 0 END
FROM dbo.Customers AS c;

DROP TABLE #FirstNames;
DROP TABLE #LastNames;
DROP TABLE #Cities;
GO

/* ------------------------------------------------------------------
   3. Categories (40), Products (5,000), ProductCategories, Stock
   ------------------------------------------------------------------ */
RAISERROR('Seed: Categories, Products, Stock ...', 0, 1) WITH NOWAIT;

SET IDENTITY_INSERT dbo.Categories ON;

INSERT INTO dbo.Categories (CategoryId, CategoryName) VALUES
    ( 1, N'Kitchen'),           ( 2, N'Office'),               ( 3, N'Outdoor'),   ( 4, N'Travel'),
    ( 5, N'Fitness'),           ( 6, N'Garden'),               ( 7, N'Toys'),      ( 8, N'Books'),
    ( 9, N'Stationery'),        (10, N'Lighting'),             (11, N'Storage'),   (12, N'Bedding'),
    (13, N'Bath'),              (14, N'Cleaning'),             (15, N'Tools'),     (16, N'Electronics'),
    (17, N'Audio'),             (18, N'Cables'),               (19, N'Phone Accessories'),
    (20, N'Computer Accessories'), (21, N'Gaming'),            (22, N'Pet Supplies'), (23, N'Baby'),
    (24, N'Beauty'),            (25, N'Health'),               (26, N'Snacks'),    (27, N'Coffee and Tea'),
    (28, N'Drinkware'),         (29, N'Cookware'),             (30, N'Tableware'), (31, N'Decor'),
    (32, N'Furniture'),         (33, N'Clothing'),             (34, N'Footwear'),  (35, N'Bags'),
    (36, N'Watches'),           (37, N'Jewellery'),            (38, N'Crafts'),    (39, N'Party'),
    (40, N'Gifts');

SET IDENTITY_INSERT dbo.Categories OFF;

CREATE TABLE #Adjectives (Idx int NOT NULL PRIMARY KEY, Adjective nvarchar(30) NOT NULL);
CREATE TABLE #Nouns      (Idx int NOT NULL PRIMARY KEY, Noun      nvarchar(30) NOT NULL);

INSERT INTO #Adjectives (Idx, Adjective) VALUES
    ( 0, N'Classic'),  ( 1, N'Compact'),   ( 2, N'Deluxe'),      ( 3, N'Eco'),      ( 4, N'Foldable'),
    ( 5, N'Insulated'),( 6, N'Lightweight'),( 7, N'Magnetic'),   ( 8, N'Mini'),     ( 9, N'Modern'),
    (10, N'Portable'), (11, N'Premium'),   (12, N'Recycled'),    (13, N'Rugged'),   (14, N'Slim'),
    (15, N'Smart'),    (16, N'Soft'),      (17, N'Stackable'),   (18, N'Travel'),   (19, N'Wireless');

INSERT INTO #Nouns (Idx, Noun) VALUES
    ( 0, N'Bottle'),   ( 1, N'Notebook'),  ( 2, N'Lamp'),        ( 3, N'Backpack'), ( 4, N'Kettle'),
    ( 5, N'Speaker'),  ( 6, N'Charger'),   ( 7, N'Blanket'),     ( 8, N'Planter'),  ( 9, N'Organizer'),
    (10, N'Keyboard'), (11, N'Mouse'),     (12, N'Headphones'),  (13, N'Tumbler'),  (14, N'Lunch Box'),
    (15, N'Towel'),    (16, N'Candle'),    (17, N'Clock'),       (18, N'Umbrella'), (19, N'Wallet'),
    (20, N'Pillow'),   (21, N'Tray'),      (22, N'Flask'),       (23, N'Stand'),    (24, N'Mat');

SET IDENTITY_INSERT dbo.Products ON;

-- Names look like 'Compact Lamp 0042'. Prices run from 2.00 to 199.99.
INSERT INTO dbo.Products (ProductId, Sku, ProductName, Price)
SELECT
    n.n,
    'SKU-' + RIGHT('00000' + CAST(n.n AS varchar(10)), 5),
    a.Adjective + N' ' + nn.Noun + N' ' + RIGHT('0000' + CAST(n.n AS varchar(10)), 4),
    CAST(2 + ((CAST(n.n AS bigint) * 40503 / 8) % 19800) / 100.0 AS decimal(18,2))
FROM dbo.SeedNumbers AS n
JOIN #Adjectives AS a  ON a.Idx  = (CAST(n.n AS bigint) * 1103515245 / 65536) % 20
JOIN #Nouns      AS nn ON nn.Idx = (CAST(n.n AS bigint) * 1299709 / 1024) % 25
WHERE n.n <= 5000;

SET IDENTITY_INSERT dbo.Products OFF;

-- The product used by the stock demos.
UPDATE dbo.Products
SET ProductName = N'Thermal Mug',
    Price       = 14.50
WHERE ProductId = 1001;

DROP TABLE #Adjectives;
DROP TABLE #Nouns;

-- Each product gets 1 to 3 categories. The three candidates are 13 apart, so they never repeat.
INSERT INTO dbo.ProductCategories (ProductId, CategoryId)
SELECT
    p.ProductId,
    CAST(1 + (k.CategorySlot + (s.Slot - 1) * 13) % 40 AS int)
FROM dbo.Products AS p
CROSS APPLY (SELECT (CAST(p.ProductId AS bigint) * 1103515245 / 4096) % 40    AS CategorySlot,
                    1 + (CAST(p.ProductId AS bigint) * 1299709 / 512) % 3     AS CategoryCount) AS k
JOIN (VALUES (1), (2), (3)) AS s (Slot)
  ON s.Slot <= k.CategoryCount;

-- Thermal Mug: Coffee and Tea (27), Drinkware (28).
DELETE FROM dbo.ProductCategories WHERE ProductId = 1001;
INSERT INTO dbo.ProductCategories (ProductId, CategoryId) VALUES (1001, 27), (1001, 28);

-- Plenty of stock for everything (50 to 499) ...
INSERT INTO dbo.Stock (ProductId, Qty)
SELECT p.ProductId, CAST(50 + (CAST(p.ProductId AS bigint) * 40503 / 16) % 450 AS int)
FROM dbo.Products AS p;

-- ... except the last Thermal Mug. Product 1002 gets a round number (used by X6 and X7).
UPDATE dbo.Stock SET Qty = 1   WHERE ProductId = 1001;
UPDATE dbo.Stock SET Qty = 100 WHERE ProductId = 1002;
GO

/* ------------------------------------------------------------------
   4. Orders: 5,000,000 rows in 10 batches of 500,000.

   j = OrderId - 1 (0 to 4,999,999).

   Customer:
     Nine values of (j % 250) pass the test "(j % 250) % 28 = 3"
     (3, 31, 59, 87, 115, 143, 171, 199, 227). Those orders go to CustomerId 7:
     9 of every 250 = 180,000 of 5,000,000 exactly.
     The other orders walk over the remaining 99,999 customers:
     slot = (j * 37199) % 99999, and 37199 shares no factor with 99999,
     so every customer gets the same share (48 to 50 orders).

   OrderDate:
     2022-01-01 00:00:00 plus j * 156,384,000 / 5,000,000 seconds.
     156,384,000 seconds = 1,810 days = 2022-01-01 up to and including 2026-12-15.
   ------------------------------------------------------------------ */
RAISERROR('Seed: Orders (5,000,000 rows, 10 batches) ...', 0, 1) WITH NOWAIT;

DECLARE @batch      int = 0;
DECLARE @batchSize  int = 500000;
DECLARE @batchCount int = 10;
DECLARE @msg        nvarchar(200);

SET IDENTITY_INSERT dbo.Orders ON;

WHILE @batch < @batchCount
BEGIN
    INSERT INTO dbo.Orders WITH (TABLOCK)
        (OrderId, CustomerId, OrderNumber, LegacyRef, OrderDate, Status, TotalAmount, Tags, CustomerEmail)
    SELECT
        k.OrderId,
        c.CustomerId,
        'ORD-' + RIGHT('0000000' + CAST(k.OrderId AS varchar(10)), 7),
        CAST(999999 + k.OrderId AS varchar(12)),
        DATEADD(SECOND, CAST(src.j * 156384000 / 5000000 AS int), CAST('2022-01-01' AS datetime2(0))),
        -- The same rule is repeated in scripts/reset.sql. Keep the two in step.
        CASE
            WHEN k.OrderId % 20 = 0   THEN 'Cancelled'
            WHEN k.OrderId <= 4980000 THEN 'Delivered'
            WHEN k.OrderId % 20 <= 6  THEN 'Pending'
            WHEN k.OrderId % 20 <= 12 THEN 'Paid'
            ELSE                           'Shipped'
        END,
        -- 5.00 to 499.99. Orders that get lines are corrected to the sum of their lines in section 5.
        CAST(5 + ((src.j * 1103515245 / 65536) % 49500) / 100.0 AS decimal(18,2)),
        -- Comma-separated tags: the design smell. Note that 'wholesale' contains 'sale'.
        CASE
            WHEN k.TagSlot <= 4  THEN NULL
            WHEN k.TagSlot <= 7  THEN 'sale'
            WHEN k.TagSlot <= 9  THEN 'red,sale,new'
            WHEN k.TagSlot <= 11 THEN 'new'
            WHEN k.TagSlot <= 13 THEN 'gift'
            WHEN k.TagSlot = 14  THEN 'blue,gift'
            WHEN k.TagSlot = 15  THEN 'wholesale'
            WHEN k.TagSlot = 16  THEN 'blue,wholesale,bulk'
            WHEN k.TagSlot = 17  THEN 'express'
            WHEN k.TagSlot = 18  THEN 'red,express,gift'
            ELSE                      'green,sale'
        END,
        c.Email
    FROM dbo.SeedNumbers AS n
    CROSS APPLY (SELECT CAST(@batch AS bigint) * @batchSize + n.n - 1 AS j) AS src
    CROSS APPLY (SELECT src.j + 1                     AS OrderId,
                        (src.j * 37199) % 99999       AS CustomerSlot,
                        (src.j * 1299709 / 1024) % 20 AS TagSlot) AS k
    JOIN dbo.Customers AS c
      ON c.CustomerId = CASE
                            WHEN (src.j % 250) % 28 = 3 THEN 7
                            WHEN k.CustomerSlot < 6     THEN CAST(k.CustomerSlot + 1 AS int)
                            ELSE                             CAST(k.CustomerSlot + 2 AS int)
                        END
    WHERE n.n <= @batchSize
    OPTION (RECOMPILE);

    SET @batch += 1;

    CHECKPOINT;   -- SIMPLE recovery: lets the log space be reused before the next batch

    SET @msg = CONCAT(N'  Orders: ', @batch * @batchSize, N' of 5000000 rows');
    RAISERROR(@msg, 0, 1) WITH NOWAIT;
END

SET IDENTITY_INSERT dbo.Orders OFF;
GO

/* ------------------------------------------------------------------
   5. OrderLines for the newest 1,000,000 orders (OrderId 4,000,001 to 5,000,000).
      1 to 3 lines per order. The products on one order are 1667 apart, so they never repeat.
      UnitPrice is copied from Products.Price.
   ------------------------------------------------------------------ */
RAISERROR('Seed: OrderLines (about 2,000,000 rows, 2 batches) ...', 0, 1) WITH NOWAIT;

DECLARE @batch int = 0;
DECLARE @msg   nvarchar(200);

WHILE @batch < 2
BEGIN
    INSERT INTO dbo.OrderLines WITH (TABLOCK) (OrderId, LineNumber, ProductId, Quantity, UnitPrice)
    SELECT
        k.OrderId,
        s.LineNumber,
        p.ProductId,
        CAST(1 + (k.OrderId * 40503 / 16 + s.LineNumber) % 4 AS int),
        p.Price
    FROM dbo.SeedNumbers AS n
    CROSS APPLY (SELECT CAST(4000000 + @batch * 500000 + n.n AS bigint) AS OrderId) AS o
    CROSS APPLY (SELECT o.OrderId,
                        1 + (o.OrderId * 1299709 / 1024) % 3    AS LineCount,
                        (o.OrderId * 1103515245 / 65536) % 5000 AS ProductSlot) AS k
    JOIN (VALUES (1), (2), (3)) AS s (LineNumber)
      ON s.LineNumber <= k.LineCount
    JOIN dbo.Products AS p
      ON p.ProductId = CAST(1 + (k.ProductSlot + (s.LineNumber - 1) * 1667) % 5000 AS int)
    WHERE n.n <= 500000
    OPTION (RECOMPILE);

    SET @batch += 1;

    CHECKPOINT;

    SET @msg = CONCAT(N'  OrderLines: orders ', @batch * 500000, N' of 1000000 done');
    RAISERROR(@msg, 0, 1) WITH NOWAIT;
END
GO

-- Orders that have lines: make TotalAmount the sum of the lines (4 batches of 250,000 orders).
RAISERROR('Seed: order totals for orders with lines ...', 0, 1) WITH NOWAIT;

DECLARE @from bigint = 4000001;

WHILE @from <= 5000000
BEGIN
    UPDATE o
    SET o.TotalAmount = t.Total
    FROM dbo.Orders AS o
    JOIN (
            SELECT ol.OrderId, SUM(ol.Quantity * ol.UnitPrice) AS Total
            FROM dbo.OrderLines AS ol
            WHERE ol.OrderId BETWEEN @from AND @from + 249999
            GROUP BY ol.OrderId
         ) AS t
      ON t.OrderId = o.OrderId
    WHERE o.OrderId BETWEEN @from AND @from + 249999;

    SET @from += 250000;

    CHECKPOINT;
END
GO

RAISERROR('Seed: data loaded.', 0, 1) WITH NOWAIT;
GO
