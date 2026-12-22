USE BW05Demo;
GO
-- ============================================================
-- L3  Scan versus seek                       (live, chapter 4)
--
-- Shows:  the same query before and after an index on CustomerId:
--         page reads and the actual execution plan.
-- Window: one query window.
-- Before: run reset.sql, so the index does not exist yet.
--         Switch on "Include Actual Execution Plan" (Ctrl+M).
-- How to run: select one STEP block at a time and press F5.
--         Page reads are on the Messages tab ("logical reads").
--         The plan is on the Execution plan tab.
-- After:  the index stays in place for the X scripts. reset.sql removes it.
-- ============================================================


-- ------------------------------------------------------------
-- STEP 1  Switch on page reads and timings (once per window)
-- The two DROP lines are a safety net in case reset.sql was not run:
-- they make sure no demo index exists yet.
-- ------------------------------------------------------------
SET STATISTICS IO, TIME ON;

DROP INDEX IF EXISTS IX_Orders_CustomerId ON dbo.Orders;
DROP INDEX IF EXISTS IX_Orders_CustomerId_OrderDate ON dbo.Orders;
GO


-- ------------------------------------------------------------
-- STEP 2  Which indexes does Orders have?
-- Expect four rows. None of them starts with CustomerId.
-- ------------------------------------------------------------
SELECT i.name      AS IndexName,
       i.type_desc AS IndexType,
       STRING_AGG(c.name, ', ') WITHIN GROUP (ORDER BY ic.key_ordinal) AS KeyColumns
FROM sys.indexes AS i
JOIN sys.index_columns AS ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id
JOIN sys.columns AS c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
WHERE i.object_id = OBJECT_ID(N'dbo.Orders')
  AND ic.is_included_column = 0
GROUP BY i.name, i.type_desc
ORDER BY i.name;
GO


-- ------------------------------------------------------------
-- STEP 3  The orders of one ordinary customer (48 rows)
-- Before the index. Ask the chat first: how many pages will it read?
-- Expect: Clustered Index Scan. It reads the whole table: 93,363 logical reads.
-- It still returns quickly (the table is in memory). Read out the page reads, not the time.
-- ------------------------------------------------------------
SELECT OrderId, OrderNumber, OrderDate, Status, TotalAmount
FROM dbo.Orders
WHERE CustomerId = 4242;
GO


-- ------------------------------------------------------------
-- STEP 4  Create the missing index (takes about 4 seconds)
-- ------------------------------------------------------------
CREATE INDEX IX_Orders_CustomerId ON dbo.Orders (CustomerId);
GO


-- ------------------------------------------------------------
-- STEP 5  The same query again
-- Expect: Index Seek plus Key Lookup. About 160 logical reads.
-- (159 once the pages are in memory. The first run after creating the index
-- can show up to about 210: run it a second time to see 159.)
-- ------------------------------------------------------------
SELECT OrderId, OrderNumber, OrderDate, Status, TotalAmount
FROM dbo.Orders
WHERE CustomerId = 4242;
GO


-- ------------------------------------------------------------
-- EXTRA (optional)  Why GET /orders/{id} never slowed down
-- A primary key lookup walks down the index: 3 logical reads here,
-- and three or four whatever the size of the table.
-- ------------------------------------------------------------
SELECT OrderId, OrderNumber, OrderDate, Status, TotalAmount
FROM dbo.Orders
WHERE OrderId = 2500000;
GO
