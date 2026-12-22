USE BW05Demo;
GO
-- ============================================================
-- L2  The last item in stock  -  WINDOW A (left)   (live, chapter 3)
--
-- Shows:  two buyers want the last Thermal Mug (ProductId 1001, Qty 1).
--   PART 1  Lost update: both buyers get it. Two sales, one item.
--   PART 2  Update lock: buyer B waits, then finds it sold out.
--   PART 3  One statement: no waiting and no double sale.
--
-- Windows: this file on the left (A), L2-buyer-B.sql on the right (B).
--          Run the USE line once in each window first.
--
-- How to run: select one STEP block, press F5. Steps starting with A are
-- in this file, steps starting with B are in the other file. Order:
--
--   PART 1:   A0   A1   B1   A2   B2   A3
--   PART 2:   A0   A1   B1 (waits)   A2   B2   A3
--   PART 3:   A0   A1   B1   A2
--
-- If a step hangs when it should not: run the last block of each file
-- in both windows, then start that part again at A0.
-- ============================================================


-- ############################################################
-- PART 1  THE LOST UPDATE
-- ############################################################

-- ------------------------------------------------------------
-- PART 1 - STEP A0  Reset: one mug in stock, no sales
-- Next: A1
-- ------------------------------------------------------------
IF @@TRANCOUNT > 0 ROLLBACK;

UPDATE dbo.Stock SET Qty = 1 WHERE ProductId = 1001;
TRUNCATE TABLE dbo.DemoSales;

SELECT p.ProductName, s.Qty
FROM dbo.Stock AS s
JOIN dbo.Products AS p ON p.ProductId = s.ProductId
WHERE s.ProductId = 1001;
GO


-- ------------------------------------------------------------
-- PART 1 - STEP A1  Buyer A reads the stock
-- An application keeps the value it read in memory.
-- Here the session keeps it, so the read and the write can be run separately.
-- Next: B1 (other window)
-- ------------------------------------------------------------
BEGIN TRAN;

DECLARE @qty int;
SELECT @qty = Qty FROM dbo.Stock WHERE ProductId = 1001;

EXEC sys.sp_set_session_context N'qty', @qty;      -- remember it for step A2
SELECT 'A' AS Buyer, @qty AS QtyRead;
GO


-- ------------------------------------------------------------
-- PART 1 - STEP A2  Buyer A writes "what I read, minus one" and commits
-- Next: B2 (other window)
-- ------------------------------------------------------------
DECLARE @qty int = CAST(SESSION_CONTEXT(N'qty') AS int);   -- what A read in step A1

IF @qty > 0
BEGIN
    UPDATE dbo.Stock SET Qty = @qty - 1 WHERE ProductId = 1001;
    INSERT INTO dbo.DemoSales (ProductId, Buyer) VALUES (1001, 'A');
    SELECT 'A' AS Buyer, 'Sold' AS Outcome;
END
ELSE
    SELECT 'A' AS Buyer, 'Sold out. Nothing sold.' AS Outcome;

COMMIT;
GO


-- ------------------------------------------------------------
-- PART 1 - STEP A3  Result
-- Expect: Qty 0 and TWO sales (A and B). One mug was sold twice.
-- ------------------------------------------------------------
SELECT p.ProductName, s.Qty
FROM dbo.Stock AS s
JOIN dbo.Products AS p ON p.ProductId = s.ProductId
WHERE s.ProductId = 1001;

SELECT SaleId, ProductId, Buyer, SoldAt
FROM dbo.DemoSales
ORDER BY SaleId;
GO


-- ############################################################
-- PART 2  THE FIX BY LOCKING (pessimistic)
-- ############################################################

-- ------------------------------------------------------------
-- PART 2 - STEP A0  Reset: one mug in stock, no sales
-- Next: A1
-- ------------------------------------------------------------
IF @@TRANCOUNT > 0 ROLLBACK;

UPDATE dbo.Stock SET Qty = 1 WHERE ProductId = 1001;
TRUNCATE TABLE dbo.DemoSales;

SELECT p.ProductName, s.Qty
FROM dbo.Stock AS s
JOIN dbo.Products AS p ON p.ProductId = s.ProductId
WHERE s.ProductId = 1001;
GO


-- ------------------------------------------------------------
-- PART 2 - STEP A1  Buyer A reads the stock AND takes an update lock
-- UPDLOCK: "I am going to change this row. Nobody else may plan the same."
-- The lock is held until A commits.
-- Next: B1 (other window). It will wait.
-- ------------------------------------------------------------
BEGIN TRAN;

DECLARE @qty int;
SELECT @qty = Qty FROM dbo.Stock WITH (UPDLOCK, ROWLOCK) WHERE ProductId = 1001;

EXEC sys.sp_set_session_context N'qty', @qty;      -- remember it for step A2
SELECT 'A' AS Buyer, @qty AS QtyRead;
GO


-- ------------------------------------------------------------
-- PART 2 - STEP A2  Buyer A writes and commits
-- Watch window B: the moment A commits, B's read finishes and shows Qty 0.
-- Next: B2 (other window)
-- ------------------------------------------------------------
DECLARE @qty int = CAST(SESSION_CONTEXT(N'qty') AS int);   -- what A read in step A1

IF @qty > 0
BEGIN
    UPDATE dbo.Stock SET Qty = @qty - 1 WHERE ProductId = 1001;
    INSERT INTO dbo.DemoSales (ProductId, Buyer) VALUES (1001, 'A');
    SELECT 'A' AS Buyer, 'Sold' AS Outcome;
END
ELSE
    SELECT 'A' AS Buyer, 'Sold out. Nothing sold.' AS Outcome;

COMMIT;
GO


-- ------------------------------------------------------------
-- PART 2 - STEP A3  Result
-- Expect: Qty 0 and ONE sale (A). The price was B's waiting time.
-- ------------------------------------------------------------
SELECT p.ProductName, s.Qty
FROM dbo.Stock AS s
JOIN dbo.Products AS p ON p.ProductId = s.ProductId
WHERE s.ProductId = 1001;

SELECT SaleId, ProductId, Buyer, SoldAt
FROM dbo.DemoSales
ORDER BY SaleId;
GO


-- ############################################################
-- PART 3  THE FIX IN ONE STATEMENT
-- ############################################################

-- ------------------------------------------------------------
-- PART 3 - STEP A0  Reset: one mug in stock, no sales
-- Next: A1
-- ------------------------------------------------------------
IF @@TRANCOUNT > 0 ROLLBACK;

UPDATE dbo.Stock SET Qty = 1 WHERE ProductId = 1001;
TRUNCATE TABLE dbo.DemoSales;

SELECT p.ProductName, s.Qty
FROM dbo.Stock AS s
JOIN dbo.Products AS p ON p.ProductId = s.ProductId
WHERE s.ProductId = 1001;
GO


-- ------------------------------------------------------------
-- PART 3 - STEP A1  Buyer A: check and change in ONE statement
-- No separate read. "Take one, but only if there is one."
-- Then look at how many rows changed: 1 = sold, 0 = sold out.
-- Next: B1 (other window)
-- ------------------------------------------------------------
BEGIN TRAN;

UPDATE dbo.Stock
SET Qty = Qty - 1
WHERE ProductId = 1001
  AND Qty > 0;

IF @@ROWCOUNT = 1
BEGIN
    INSERT INTO dbo.DemoSales (ProductId, Buyer) VALUES (1001, 'A');
    SELECT 'A' AS Buyer, 'Sold' AS Outcome;
END
ELSE
    SELECT 'A' AS Buyer, 'Sold out. Nothing sold.' AS Outcome;

COMMIT;
GO


-- ------------------------------------------------------------
-- PART 3 - STEP A2  Result
-- Expect: Qty 0 and ONE sale (A).
-- ------------------------------------------------------------
SELECT p.ProductName, s.Qty
FROM dbo.Stock AS s
JOIN dbo.Products AS p ON p.ProductId = s.ProductId
WHERE s.ProductId = 1001;

SELECT SaleId, ProductId, Buyer, SoldAt
FROM dbo.DemoSales
ORDER BY SaleId;
GO


-- ------------------------------------------------------------
-- IF SOMETHING GOES WRONG
-- Run this line in BOTH windows, then start the part again at A0.
-- ------------------------------------------------------------
IF @@TRANCOUNT > 0 ROLLBACK;
GO
