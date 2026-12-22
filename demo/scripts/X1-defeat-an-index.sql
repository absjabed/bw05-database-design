USE BW05Demo;
GO
-- ============================================================
-- X1  Queries that defeat an index: A or B?   (numbers for slides)
--
-- Shows:  three pairs. In each pair the index exists, but only one
--         of the two queries can use it to seek.
-- Window: one query window. No demo index is needed.
-- How to run: run STEP 0 once. Then select one query (A or B) at a time,
--         press F5, and note "logical reads" and "elapsed time" on the Messages tab.
--         Optional: Include Actual Execution Plan (Ctrl+M) to see scan versus seek.
-- ============================================================


-- ------------------------------------------------------------
-- STEP 0  Switch on page reads and timings (once per window)
-- ------------------------------------------------------------
SET STATISTICS IO, TIME ON;
GO


-- ############################################################
-- PAIR 1  A function on the column versus a range
--         Index: IX_Orders_OrderDate
-- ############################################################

-- ------------------------------------------------------------
-- STEP 1A  YEAR() on the column
-- The index is sorted by date, not by year: every row must be checked.
-- Expect: Index Scan (the whole index).
-- ------------------------------------------------------------
SELECT COUNT(*) AS OrdersIn2026
FROM dbo.Orders
WHERE YEAR(OrderDate) = 2026;
GO

-- ------------------------------------------------------------
-- STEP 1B  The same question as a date range
-- Expect: Index Seek (only the 2026 part of the index). Same answer.
-- ------------------------------------------------------------
SELECT COUNT(*) AS OrdersIn2026
FROM dbo.Orders
WHERE OrderDate >= '2026-01-01'
  AND OrderDate <  '2027-01-01';
GO


-- ############################################################
-- PAIR 2  LIKE with the wildcard at the end versus at the start
--         Index: UX_Customers_Email
-- ############################################################

-- ------------------------------------------------------------
-- STEP 2A  Starts with 'jab'
-- A phone book can find every name that starts with "Jab".
-- Expect: Index Seek.
-- ------------------------------------------------------------
SELECT CustomerId, Email
FROM dbo.Customers
WHERE Email LIKE N'jab%';
GO

-- ------------------------------------------------------------
-- STEP 2B  Contains 'jab'
-- A phone book cannot find every name that contains "jab".
-- Expect: Index Scan (the whole index). It also returns more rows:
-- it is a different question. The point is how it has to be answered.
-- ------------------------------------------------------------
SELECT CustomerId, Email
FROM dbo.Customers
WHERE Email LIKE N'%jab%';
GO


-- ############################################################
-- PAIR 3  A text column compared to a number versus to text
--         Index: IX_Orders_LegacyRef (LegacyRef is varchar, digits only)
-- ############################################################

-- ------------------------------------------------------------
-- STEP 3A  Compared to a number
-- Text and number cannot be compared directly, so SQL Server converts
-- the COLUMN: every row's LegacyRef is turned into a number first.
-- Expect: Index Scan, and a yellow warning sign on the plan.
-- ------------------------------------------------------------
SELECT OrderId, LegacyRef
FROM dbo.Orders
WHERE LegacyRef = 1234567;
GO

-- ------------------------------------------------------------
-- STEP 3B  Compared to text
-- Expect: Index Seek. Three or four page reads. Same row.
-- ------------------------------------------------------------
SELECT OrderId, LegacyRef
FROM dbo.Orders
WHERE LegacyRef = '1234567';
GO


-- ------------------------------------------------------------
-- EXTRA (optional)  The case file's tag filter: ?tag=sale
-- Tags is a comma-separated list, so the filter is LIKE '%sale%'.
-- It cannot use an index, and it is also wrong:
-- look at the tags it matches ('wholesale' is not 'sale').
-- ------------------------------------------------------------
SELECT Tags, COUNT(*) AS OrderCount
FROM dbo.Orders
WHERE CustomerId = 7
  AND Tags LIKE '%sale%'
GROUP BY Tags
ORDER BY OrderCount DESC;
GO
