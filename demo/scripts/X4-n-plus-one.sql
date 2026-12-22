USE BW05Demo;
GO
-- ============================================================
-- X4  N+1 queries                             (numbers for slides)
--
-- Shows:  one page of the order history: 50 orders, each with its number of lines.
--         N+1: one query for the 50 orders, then one more query per order = 51 statements.
--         Fix: one statement with a join.  Same result.
-- Window: one query window.
-- Needs:  nothing. With the index from X2 the first query is quicker;
--         without it both versions pay for the same table scan.
-- Before: switch OFF "Include Actual Execution Plan" (Ctrl+M).
--         Otherwise STEP 1 draws more than 150 plans.
-- How to run: select one whole STEP block (it is one batch) and press F5.
--         The Results tab shows the page. The Messages tab shows the statement count.
--
-- Note: here the loop runs inside the database, so it is still quick.
-- From an application every one of the 51 statements is also a network round trip.
-- ============================================================


-- ------------------------------------------------------------
-- STEP 1  N+1: 51 statements
-- ------------------------------------------------------------
SET NOCOUNT ON;
SET STATISTICS IO, TIME OFF;

DECLARE @started    datetime2(7) = SYSDATETIME();
DECLARE @statements int = 0;
DECLARE @pageRows   int;

DECLARE @page TABLE
(
    RowNo       int IDENTITY(1,1) NOT NULL PRIMARY KEY,
    OrderId     bigint            NOT NULL,
    OrderNumber varchar(20)       NOT NULL,
    OrderDate   datetime2(0)      NOT NULL,
    LineCount   int               NULL
);

-- Statement 1: the page of orders
INSERT INTO @page (OrderId, OrderNumber, OrderDate)
SELECT TOP (50) OrderId, OrderNumber, OrderDate
FROM dbo.Orders
WHERE CustomerId = 7
ORDER BY OrderDate DESC, OrderId DESC;

SET @pageRows = @@ROWCOUNT;
SET @statements += 1;

-- Statements 2 to 51: one more query for every order on the page
DECLARE @row int = 1;
DECLARE @orderId bigint;
DECLARE @lineCount int;

WHILE @row <= @pageRows
BEGIN
    SELECT @orderId = OrderId FROM @page WHERE RowNo = @row;     -- the application already has this in memory

    SELECT @lineCount = COUNT(*)                                 -- this is the extra statement
    FROM dbo.OrderLines
    WHERE OrderId = @orderId;

    UPDATE @page SET LineCount = @lineCount WHERE RowNo = @row;

    SET @statements += 1;
    SET @row += 1;
END

SELECT OrderId, OrderNumber, OrderDate, LineCount
FROM @page
ORDER BY RowNo;

PRINT CONCAT('N+1:           statements = ', @statements,
             ',  time inside the database = ', DATEDIFF(MILLISECOND, @started, SYSDATETIME()), ' ms');
GO


-- ------------------------------------------------------------
-- STEP 2  The fix: 1 statement
-- The same 50 orders, joined to their lines and counted.
-- ------------------------------------------------------------
SET NOCOUNT ON;
SET STATISTICS IO, TIME OFF;

DECLARE @started datetime2(7) = SYSDATETIME();

SELECT o.OrderId, o.OrderNumber, o.OrderDate, COUNT(ol.OrderId) AS LineCount
FROM (
        SELECT TOP (50) OrderId, OrderNumber, OrderDate
        FROM dbo.Orders
        WHERE CustomerId = 7
        ORDER BY OrderDate DESC, OrderId DESC
     ) AS o
LEFT JOIN dbo.OrderLines AS ol ON ol.OrderId = o.OrderId
GROUP BY o.OrderId, o.OrderNumber, o.OrderDate
ORDER BY o.OrderDate DESC, o.OrderId DESC;

PRINT CONCAT('One statement: statements = 1',
             ',  time inside the database = ', DATEDIFF(MILLISECOND, @started, SYSDATETIME()), ' ms');
GO


-- ------------------------------------------------------------
-- STEP 3  Back to the usual settings for this window
-- ------------------------------------------------------------
SET NOCOUNT OFF;
GO
