USE BW05Demo;
GO
-- ============================================================
-- X3  Paging: OFFSET versus keyset            (numbers for slides)
--
-- Shows:  customer 7, 50 orders per page, newest first.
--         OFFSET reads and throws away every row before the page.
--         Keyset paging starts where the last page ended.
-- Window: one query window.
-- Needs:  the covering index from X2 (STEP 0 creates it if it is missing).
-- How to run: select one STEP block at a time and press F5.
--         Read "logical reads" and "elapsed time" on the Messages tab.
--         Optional: Include Actual Execution Plan (Ctrl+M) and compare
--         the arrow thickness coming out of the Index Seek.
-- ============================================================


-- ------------------------------------------------------------
-- STEP 0  Starting point for this script (once)
-- ------------------------------------------------------------
SET STATISTICS IO, TIME ON;

IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE object_id = OBJECT_ID(N'dbo.Orders') AND name = N'IX_Orders_CustomerId_OrderDate')
    CREATE INDEX IX_Orders_CustomerId_OrderDate
        ON dbo.Orders (CustomerId, OrderDate DESC, OrderId DESC)
        INCLUDE (OrderNumber, Status, TotalAmount);
GO


-- ------------------------------------------------------------
-- STEP 1  OFFSET, page 1
-- Expect: a handful of page reads. The first page is always cheap.
-- ------------------------------------------------------------
SELECT OrderId, OrderNumber, OrderDate, Status, TotalAmount
FROM dbo.Orders
WHERE CustomerId = 7
ORDER BY OrderDate DESC, OrderId DESC
OFFSET 0 ROWS FETCH NEXT 50 ROWS ONLY;
GO


-- ------------------------------------------------------------
-- STEP 2  OFFSET, page 3,001
-- Same query, deeper page. It reads 150,050 rows and returns 50.
-- Expect: far more page reads than STEP 1.
-- ------------------------------------------------------------
SELECT OrderId, OrderNumber, OrderDate, Status, TotalAmount
FROM dbo.Orders
WHERE CustomerId = 7
ORDER BY OrderDate DESC, OrderId DESC
OFFSET 150000 ROWS FETCH NEXT 50 ROWS ONLY;
GO


-- ------------------------------------------------------------
-- STEP 3  Keyset paging, the same page
-- The client sends back the last row it saw (the last row of page 3,000):
--     OrderDate 2022-10-29 16:01:54, OrderId 833338
-- "Give me the 50 orders after that one."
-- OrderId is the tie-breaker when two orders share a date.
-- Expect: the same 50 rows as STEP 2, with a handful of page reads.
-- ------------------------------------------------------------
SELECT TOP (50) OrderId, OrderNumber, OrderDate, Status, TotalAmount
FROM dbo.Orders
WHERE CustomerId = 7
  AND OrderDate <= '2022-10-29T16:01:54'
  AND (OrderDate < '2022-10-29T16:01:54' OR OrderId < 833338)
ORDER BY OrderDate DESC, OrderId DESC;
GO


-- ------------------------------------------------------------
-- EXTRA (optional)  Where the values in STEP 3 come from
-- The last row of page 3,000. The seed data is the same on every run,
-- so this returns OrderId 833338, OrderDate 2022-10-29 16:01:54.
-- ------------------------------------------------------------
SELECT OrderId, OrderDate
FROM dbo.Orders
WHERE CustomerId = 7
ORDER BY OrderDate DESC, OrderId DESC
OFFSET 149999 ROWS FETCH NEXT 1 ROWS ONLY;
GO
