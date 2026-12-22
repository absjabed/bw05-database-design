/* ------------------------------------------------------------------
   BW05Demo: indexes, statistics, Query Store, checks, marker row.
   Run by init/seed.sh after 02-seed.sql. Not meant to be run by hand.

   The indexes on Orders are built after the load because that is much
   faster than maintaining them during five million inserts.
   ------------------------------------------------------------------ */
USE BW05Demo;
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

/* ------------------------------------------------------------------
   1. Nonclustered indexes on Orders.
      There is deliberately NO index on Orders.CustomerId: that is the case file.
   ------------------------------------------------------------------ */
RAISERROR('Finish: index on Orders.OrderNumber ...', 0, 1) WITH NOWAIT;
CREATE UNIQUE NONCLUSTERED INDEX UX_Orders_OrderNumber ON dbo.Orders (OrderNumber);
GO

RAISERROR('Finish: index on Orders.LegacyRef ...', 0, 1) WITH NOWAIT;
CREATE NONCLUSTERED INDEX IX_Orders_LegacyRef ON dbo.Orders (LegacyRef);
GO

RAISERROR('Finish: index on Orders.OrderDate ...', 0, 1) WITH NOWAIT;
CREATE NONCLUSTERED INDEX IX_Orders_OrderDate ON dbo.Orders (OrderDate);
GO

/* ------------------------------------------------------------------
   2. Statistics.
      ST_Orders_CustomerId is a statistics object, not an index. It lets the optimizer
      know how many orders each customer has, so the plans in L3 and X2 show
      realistic row estimates on the very first run.
   ------------------------------------------------------------------ */
RAISERROR('Finish: statistics ...', 0, 1) WITH NOWAIT;

CREATE STATISTICS ST_Orders_CustomerId ON dbo.Orders (CustomerId) WITH FULLSCAN;

UPDATE STATISTICS dbo.Orders PK_Orders     WITH FULLSCAN;   -- the other Orders indexes were just built
UPDATE STATISTICS dbo.OrderLines           WITH FULLSCAN;
UPDATE STATISTICS dbo.Customers            WITH FULLSCAN;
UPDATE STATISTICS dbo.CustomerProfiles     WITH FULLSCAN;
UPDATE STATISTICS dbo.Products             WITH FULLSCAN;
UPDATE STATISTICS dbo.Categories           WITH FULLSCAN;
UPDATE STATISTICS dbo.ProductCategories    WITH FULLSCAN;
UPDATE STATISTICS dbo.Stock                WITH FULLSCAN;
GO

DROP TABLE dbo.SeedNumbers;
GO

CHECKPOINT;
GO

/* ------------------------------------------------------------------
   3. Query Store (X8 reads it): on, read-write, capture every query.
   ------------------------------------------------------------------ */
RAISERROR('Finish: Query Store ...', 0, 1) WITH NOWAIT;

-- Only X8 depends on this, so a problem here is reported but does not stop the seed.
BEGIN TRY
    ALTER DATABASE BW05Demo SET QUERY_STORE = ON
    (
        OPERATION_MODE = READ_WRITE,
        QUERY_CAPTURE_MODE = ALL,
        DATA_FLUSH_INTERVAL_SECONDS = 60,
        INTERVAL_LENGTH_MINUTES = 15,
        MAX_STORAGE_SIZE_MB = 256
    );
END TRY
BEGIN CATCH
    RAISERROR('WARNING: could not configure the Query Store. X8 may show little or nothing.', 0, 1) WITH NOWAIT;
END CATCH
GO

/* ------------------------------------------------------------------
   4. Check the fixed numbers.
      If a check fails, no marker row is written and seed.sh reports a failure.
   ------------------------------------------------------------------ */
RAISERROR('Finish: checking the fixed numbers ...', 0, 1) WITH NOWAIT;

DECLARE @customers int, @profiles int, @products int, @categories int, @stockRows int;
DECLARE @orders bigint, @largeOrders bigint, @ordinaryOrders bigint, @orders2026 bigint;
DECLARE @firstDate datetime2(0), @lastDate datetime2(0);
DECLARE @lines bigint, @firstOrderWithLines bigint, @ordersWithLines bigint, @maxLinesPerOrder int;
DECLARE @productsWithCategories int, @minCategories int, @maxCategories int;
DECLARE @mugName nvarchar(100), @mugQty int;
DECLARE @customerIdIndexes int, @readersSeeSnapshots bit;
DECLARE @problem nvarchar(400);

SELECT @customers  = COUNT(*) FROM dbo.Customers;
SELECT @profiles   = COUNT(*) FROM dbo.CustomerProfiles;
SELECT @products   = COUNT(*) FROM dbo.Products;
SELECT @categories = COUNT(*) FROM dbo.Categories;
SELECT @stockRows  = COUNT(*) FROM dbo.Stock;

SELECT @orders         = COUNT_BIG(*),
       @largeOrders    = SUM(CASE WHEN CustomerId = 7    THEN 1 ELSE 0 END),
       @ordinaryOrders = SUM(CASE WHEN CustomerId = 4242 THEN 1 ELSE 0 END),
       @orders2026     = SUM(CASE WHEN OrderDate >= '2026-01-01' THEN 1 ELSE 0 END),
       @firstDate      = MIN(OrderDate),
       @lastDate       = MAX(OrderDate)
FROM dbo.Orders;

SELECT @lines = COUNT_BIG(*), @firstOrderWithLines = MIN(OrderId)
FROM dbo.OrderLines;

SELECT @ordersWithLines = COUNT_BIG(*), @maxLinesPerOrder = MAX(x.LineCount)
FROM (SELECT OrderId, COUNT(*) AS LineCount FROM dbo.OrderLines GROUP BY OrderId) AS x;

SELECT @productsWithCategories = COUNT(*), @minCategories = MIN(x.CategoryCount), @maxCategories = MAX(x.CategoryCount)
FROM (SELECT ProductId, COUNT(*) AS CategoryCount FROM dbo.ProductCategories GROUP BY ProductId) AS x;

SELECT @mugName = p.ProductName, @mugQty = s.Qty
FROM dbo.Products AS p
JOIN dbo.Stock AS s ON s.ProductId = p.ProductId
WHERE p.ProductId = 1001;

-- Any index on Orders whose first key column is CustomerId?
SELECT @customerIdIndexes = COUNT(*)
FROM sys.index_columns AS ic
JOIN sys.columns AS col ON col.object_id = ic.object_id AND col.column_id = ic.column_id
WHERE ic.object_id = OBJECT_ID(N'dbo.Orders')
  AND ic.key_ordinal = 1
  AND col.name = N'CustomerId';

SELECT @readersSeeSnapshots = is_read_committed_snapshot_on
FROM sys.databases
WHERE database_id = DB_ID();

IF      @customers <> 100000                 SET @problem = CONCAT(N'Customers has ', @customers, N' rows, expected 100000.');
ELSE IF @profiles <> 100000                  SET @problem = CONCAT(N'CustomerProfiles has ', @profiles, N' rows, expected 100000.');
ELSE IF @products <> 5000                    SET @problem = CONCAT(N'Products has ', @products, N' rows, expected 5000.');
ELSE IF @categories <> 40                    SET @problem = CONCAT(N'Categories has ', @categories, N' rows, expected 40.');
ELSE IF @stockRows <> 5000                   SET @problem = CONCAT(N'Stock has ', @stockRows, N' rows, expected 5000.');
ELSE IF @orders <> 5000000                   SET @problem = CONCAT(N'Orders has ', @orders, N' rows, expected 5000000.');
ELSE IF @largeOrders <> 180000               SET @problem = CONCAT(N'Customer 7 has ', @largeOrders, N' orders, expected 180000.');
ELSE IF @ordinaryOrders NOT BETWEEN 30 AND 60 SET @problem = CONCAT(N'Customer 4242 has ', @ordinaryOrders, N' orders, expected 30 to 60.');
ELSE IF @firstDate < '2022-01-01' OR @lastDate >= '2026-12-16'
                                             SET @problem = N'Order dates fall outside 2022-01-01 to 2026-12-15.';
ELSE IF @orders2026 < 500000                 SET @problem = CONCAT(N'Only ', @orders2026, N' orders in 2026.');
ELSE IF @ordersWithLines <> 1000000 OR @firstOrderWithLines <> 4000001
                                             SET @problem = N'OrderLines does not cover exactly the newest 1,000,000 orders.';
ELSE IF @maxLinesPerOrder > 3                SET @problem = N'An order has more than 3 lines.';
ELSE IF @productsWithCategories <> 5000 OR @minCategories < 1 OR @maxCategories > 3
                                             SET @problem = N'A product does not have 1 to 3 categories.';
ELSE IF ISNULL(@mugName, N'') <> N'Thermal Mug' OR ISNULL(@mugQty, -1) <> 1
                                             SET @problem = N'Product 1001 is not Thermal Mug with Qty 1.';
ELSE IF @customerIdIndexes <> 0              SET @problem = N'Orders.CustomerId has an index. The starting state must have none.';
ELSE IF @readersSeeSnapshots = 1             SET @problem = N'READ_COMMITTED_SNAPSHOT is ON. The blocking demos need it OFF.';

IF @problem IS NOT NULL
BEGIN
    RAISERROR(N'SEED CHECK FAILED: %s', 16, 1, @problem);
    RETURN;
END

INSERT INTO dbo.SeedInfo (SeedKey, SeedValue) VALUES
    ('Customers',              CAST(@customers AS varchar(20))),
    ('Orders',                 CAST(@orders AS varchar(20))),
    ('OrdersCustomer7',        CAST(@largeOrders AS varchar(20))),
    ('OrdersCustomer4242',     CAST(@ordinaryOrders AS varchar(20))),
    ('OrdersIn2026',           CAST(@orders2026 AS varchar(20))),
    ('FirstOrderDate',         CONVERT(varchar(19), @firstDate, 120)),
    ('LastOrderDate',          CONVERT(varchar(19), @lastDate, 120)),
    ('OrderLines',             CAST(@lines AS varchar(20))),
    ('OrdersWithLines',        CAST(@ordersWithLines AS varchar(20))),
    ('Products',               CAST(@products AS varchar(20))),
    ('Categories',             CAST(@categories AS varchar(20))),
    ('ChecksPassed',           'yes');

RAISERROR('Finish: all checks passed.', 0, 1) WITH NOWAIT;
GO

/* ------------------------------------------------------------------
   5. Forget the queries that seeding itself ran, then write the marker row.
      The marker row is written last: seed.sh looks for it.
   ------------------------------------------------------------------ */
IF EXISTS (SELECT 1 FROM dbo.SeedInfo WHERE SeedKey = 'ChecksPassed')
BEGIN
    BEGIN TRY
        ALTER DATABASE BW05Demo SET QUERY_STORE CLEAR ALL;
    END TRY
    BEGIN CATCH
        RAISERROR('WARNING: could not clear the Query Store. scripts/reset.sql clears it as well.', 0, 1) WITH NOWAIT;
    END CATCH

    INSERT INTO dbo.SeedInfo (SeedKey, SeedValue) VALUES ('SeedComplete', 'yes');

    RAISERROR('Finish: marker row written.', 0, 1) WITH NOWAIT;
END
GO
