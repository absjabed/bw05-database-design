USE BW05Demo;
GO
-- ============================================================
-- reset  Back to the starting state
--
-- Does:   drops the demo indexes, restores the stock, clears the demo sales,
--         undoes any 'Archived' status, and empties the Query Store history.
-- Window: one query window.
-- How to run: select NOTHING and press F5, so the whole file runs.
--         Takes a few seconds. The last result shows the starting state.
-- When:   before each run: before the rehearsal, and again before the session.
--
-- It also reads the whole Orders table once, which loads it into memory,
-- so the first demo query afterwards is not slowed down by a cold start.
-- ============================================================

SET NOCOUNT ON;

IF @@TRANCOUNT > 0 ROLLBACK;      -- close anything left open in THIS window
GO


-- ------------------------------------------------------------
-- STEP 1  Stop if another window still has an open transaction
-- (for example X5 window 1, or a buyer window from L2).
-- Its locks would make this script wait for ever.
-- ------------------------------------------------------------
IF EXISTS (SELECT 1
           FROM sys.dm_exec_sessions
           WHERE is_user_process = 1
             AND session_id <> @@SPID
             AND database_id = DB_ID()
             AND open_transaction_count > 0)
BEGIN
    SELECT session_id             AS SessionWithOpenTransaction,
           open_transaction_count AS OpenTransactions,
           program_name           AS ProgramName,
           last_request_end_time  AS LastRequestEnded
    FROM sys.dm_exec_sessions
    WHERE is_user_process = 1
      AND session_id <> @@SPID
      AND database_id = DB_ID()
      AND open_transaction_count > 0;

    RAISERROR('Reset stopped. Another window still has an open transaction. Run ROLLBACK in that window (or close it), then run reset.sql again.', 16, 1);

    SET NOEXEC ON;      -- skip everything below
END
GO


-- ------------------------------------------------------------
-- STEP 2  Drop every index the demo scripts create
-- Starting state: Orders.CustomerId has NO index.
-- ------------------------------------------------------------
DROP INDEX IF EXISTS IX_Orders_CustomerId ON dbo.Orders;             -- L3, X2
DROP INDEX IF EXISTS IX_Orders_CustomerId_OrderDate ON dbo.Orders;   -- X2, X3
GO


-- ------------------------------------------------------------
-- STEP 3  Stock and demo sales
-- ------------------------------------------------------------
UPDATE dbo.Stock SET Qty = 1   WHERE ProductId = 1001;   -- the last Thermal Mug
UPDATE dbo.Stock SET Qty = 100 WHERE ProductId = 1002;

TRUNCATE TABLE dbo.DemoSales;
GO


-- ------------------------------------------------------------
-- STEP 4  Undo 'Archived' if X5 was ever committed by mistake
-- The CASE is the same rule the seed used (init/02-seed.sql).
-- ------------------------------------------------------------
UPDATE dbo.Orders
SET Status = CASE
                 WHEN OrderId % 20 = 0   THEN 'Cancelled'
                 WHEN OrderId <= 4980000 THEN 'Delivered'
                 WHEN OrderId % 20 <= 6  THEN 'Pending'
                 WHEN OrderId % 20 <= 12 THEN 'Paid'
                 ELSE                         'Shipped'
             END
WHERE Status = 'Archived';
GO


-- ------------------------------------------------------------
-- STEP 5  Show the starting state
-- Expect: four indexes on Orders, none starting with CustomerId;
--         Thermal Mug Qty 1; product 1002 Qty 100; no demo sales; no archived orders.
-- ------------------------------------------------------------
SELECT i.name      AS IndexOnOrders,
       i.type_desc AS IndexType,
       STRING_AGG(c.name, ', ') WITHIN GROUP (ORDER BY ic.key_ordinal) AS KeyColumns
FROM sys.indexes AS i
JOIN sys.index_columns AS ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id
JOIN sys.columns AS c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
WHERE i.object_id = OBJECT_ID(N'dbo.Orders')
  AND ic.is_included_column = 0
GROUP BY i.name, i.type_desc
ORDER BY i.name;

SELECT s.ProductId,
       p.ProductName,
       s.Qty,
       (SELECT COUNT(*) FROM dbo.DemoSales)                          AS DemoSales,
       (SELECT COUNT(*) FROM dbo.Orders WHERE Status = 'Archived')   AS ArchivedOrders
FROM dbo.Stock AS s
JOIN dbo.Products AS p ON p.ProductId = s.ProductId
WHERE s.ProductId IN (1001, 1002)
ORDER BY s.ProductId;
GO


-- ------------------------------------------------------------
-- STEP 6  Empty the Query Store history, so X8 shows this session only
-- ------------------------------------------------------------
ALTER DATABASE CURRENT SET QUERY_STORE CLEAR;
GO


-- ------------------------------------------------------------
-- Always last: switch execution back on (STEP 1 may have switched it off)
-- ------------------------------------------------------------
SET NOEXEC OFF;
GO
SET NOCOUNT OFF;
GO
