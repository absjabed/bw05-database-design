USE BW05Demo;
GO
-- ============================================================
-- X2  The large customer                      (numbers for slides)
--
-- Shows:  customer 7 has 180,000 orders. The index from L3 is not enough.
--         Fix: an index on customer and date, fetch one page, then make it covering.
-- Window: one query window.
-- Needs:  the index from L3 (STEP 0 creates it if it is missing).
-- How to run: select one STEP block at a time and press F5.
--         Read "logical reads" and "elapsed time" on the Messages tab.
--         Optional: Include Actual Execution Plan (Ctrl+M).
-- After:  IX_Orders_CustomerId_OrderDate stays in place for X3 and X4.
--         reset.sql removes it.
-- ============================================================


-- ------------------------------------------------------------
-- STEP 0  Starting point for this script (once)
-- Page reads on. The L3 index present. The X2 index absent.
-- ------------------------------------------------------------
SET STATISTICS IO, TIME ON;

IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE object_id = OBJECT_ID(N'dbo.Orders') AND name = N'IX_Orders_CustomerId')
    CREATE INDEX IX_Orders_CustomerId ON dbo.Orders (CustomerId);

DROP INDEX IF EXISTS IX_Orders_CustomerId_OrderDate ON dbo.Orders;
GO


-- ------------------------------------------------------------
-- STEP 1  All orders of customer 7, newest first (180,000 rows come back)
-- The index on CustomerId exists, but SQL Server does not use it:
-- 180,000 trips back to the table would cost more than reading the whole table.
-- Expect: Clustered Index Scan plus Sort.
-- ------------------------------------------------------------
SELECT OrderId, OrderNumber, OrderDate, Status, TotalAmount
FROM dbo.Orders
WHERE CustomerId = 7
ORDER BY OrderDate DESC, OrderId DESC;
GO


-- ------------------------------------------------------------
-- STEP 2  The same query, forced to use the index (to prove the point)
-- Expect: Index Seek plus 180,000 Key Lookups.
-- More page reads than the scan in STEP 1.
-- ------------------------------------------------------------
SELECT OrderId, OrderNumber, OrderDate, Status, TotalAmount
FROM dbo.Orders WITH (INDEX (IX_Orders_CustomerId))
WHERE CustomerId = 7
ORDER BY OrderDate DESC, OrderId DESC;
GO


-- ------------------------------------------------------------
-- STEP 3  Index on customer and date, and fetch one page only
-- Inside the index, one customer's orders now sit together, newest first.
-- OrderId is the tie-breaker when two orders share a date (X3 needs it for paging).
-- Expect: Index Seek that stops after 50 rows, plus 50 Key Lookups.
-- ------------------------------------------------------------
DROP INDEX IF EXISTS IX_Orders_CustomerId_OrderDate ON dbo.Orders;

CREATE INDEX IX_Orders_CustomerId_OrderDate
    ON dbo.Orders (CustomerId, OrderDate DESC, OrderId DESC);
GO

SELECT TOP (50) OrderId, OrderNumber, OrderDate, Status, TotalAmount
FROM dbo.Orders
WHERE CustomerId = 7
ORDER BY OrderDate DESC, OrderId DESC;
GO


-- ------------------------------------------------------------
-- STEP 4  The same index, now covering
-- INCLUDE stores the displayed columns in the index itself,
-- so there are no trips back to the table.
-- Expect: Index Seek only. A handful of page reads.
-- ------------------------------------------------------------
DROP INDEX IF EXISTS IX_Orders_CustomerId_OrderDate ON dbo.Orders;

CREATE INDEX IX_Orders_CustomerId_OrderDate
    ON dbo.Orders (CustomerId, OrderDate DESC, OrderId DESC)
    INCLUDE (OrderNumber, Status, TotalAmount);
GO

SELECT TOP (50) OrderId, OrderNumber, OrderDate, Status, TotalAmount
FROM dbo.Orders
WHERE CustomerId = 7
ORDER BY OrderDate DESC, OrderId DESC;
GO


-- ------------------------------------------------------------
-- NOTE  Indexes are not free
-- IX_Orders_CustomerId is now redundant: the new index starts with the same column.
-- A real system would drop it. Each index is one more copy to maintain on every write.
-- The demo keeps both; reset.sql removes both.
-- ------------------------------------------------------------
