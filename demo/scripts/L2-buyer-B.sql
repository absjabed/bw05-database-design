USE BW05Demo;
GO
-- ============================================================
-- L2  The last item in stock  -  WINDOW B (right)   (live, chapter 3)
--
-- Shows:  two buyers want the last Thermal Mug (ProductId 1001, Qty 1).
--   PART 1  Lost update: both buyers get it. Two sales, one item.
--   PART 2  Update lock: buyer B waits, then finds it sold out.
--   PART 3  One statement: no waiting and no double sale.
--
-- Windows: L2-buyer-A.sql on the left (A), this file on the right (B).
--          Run the USE line once in each window first.
--
-- How to run: select one STEP block, press F5. Steps starting with A are
-- in the other file, steps starting with B are in this file. Order:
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
-- PART 1 - STEP B1  Buyer B reads the stock
-- B sees the same quantity as A: 1.
-- Next: A2 (other window)
-- ------------------------------------------------------------
BEGIN TRAN;

DECLARE @qty int;
SELECT @qty = Qty FROM dbo.Stock WHERE ProductId = 1001;

EXEC sys.sp_set_session_context N'qty', @qty;      -- remember it for step B2
SELECT 'B' AS Buyer, @qty AS QtyRead;
GO


-- ------------------------------------------------------------
-- PART 1 - STEP B2  Buyer B writes "what I read, minus one" and commits
-- B still believes there is 1 in stock. A's sale is overwritten.
-- Next: A3 (other window)
-- ------------------------------------------------------------
DECLARE @qty int = CAST(SESSION_CONTEXT(N'qty') AS int);   -- what B read in step B1

IF @qty > 0
BEGIN
    UPDATE dbo.Stock SET Qty = @qty - 1 WHERE ProductId = 1001;
    INSERT INTO dbo.DemoSales (ProductId, Buyer) VALUES (1001, 'B');
    SELECT 'B' AS Buyer, 'Sold' AS Outcome;
END
ELSE
    SELECT 'B' AS Buyer, 'Sold out. Nothing sold.' AS Outcome;

COMMIT;
GO


-- ############################################################
-- PART 2  THE FIX BY LOCKING (pessimistic)
-- ############################################################

-- ------------------------------------------------------------
-- PART 2 - STEP B1  Buyer B reads the stock AND asks for an update lock
-- A already holds that lock, so this window WAITS ("Executing query ...").
-- Leave it waiting.
-- Next: A2 (other window). When A commits, this step finishes and shows Qty 0.
-- ------------------------------------------------------------
BEGIN TRAN;

DECLARE @qty int;
SELECT @qty = Qty FROM dbo.Stock WITH (UPDLOCK, ROWLOCK) WHERE ProductId = 1001;

EXEC sys.sp_set_session_context N'qty', @qty;      -- remember it for step B2
SELECT 'B' AS Buyer, @qty AS QtyRead;
GO


-- ------------------------------------------------------------
-- PART 2 - STEP B2  Buyer B decides with the fresh value
-- B read 0, so B sells nothing.
-- Next: A3 (other window)
-- ------------------------------------------------------------
DECLARE @qty int = CAST(SESSION_CONTEXT(N'qty') AS int);   -- what B read in step B1

IF @qty > 0
BEGIN
    UPDATE dbo.Stock SET Qty = @qty - 1 WHERE ProductId = 1001;
    INSERT INTO dbo.DemoSales (ProductId, Buyer) VALUES (1001, 'B');
    SELECT 'B' AS Buyer, 'Sold' AS Outcome;
END
ELSE
    SELECT 'B' AS Buyer, 'Sold out. Nothing sold.' AS Outcome;

COMMIT;
GO


-- ############################################################
-- PART 3  THE FIX IN ONE STATEMENT
-- ############################################################

-- ------------------------------------------------------------
-- PART 3 - STEP B1  Buyer B: check and change in ONE statement
-- A has already taken the last one, so zero rows change.
-- Next: A2 (other window)
-- ------------------------------------------------------------
BEGIN TRAN;

UPDATE dbo.Stock
SET Qty = Qty - 1
WHERE ProductId = 1001
  AND Qty > 0;

IF @@ROWCOUNT = 1
BEGIN
    INSERT INTO dbo.DemoSales (ProductId, Buyer) VALUES (1001, 'B');
    SELECT 'B' AS Buyer, 'Sold' AS Outcome;
END
ELSE
    SELECT 'B' AS Buyer, 'Sold out. Nothing sold.' AS Outcome;

COMMIT;
GO


-- ------------------------------------------------------------
-- IF SOMETHING GOES WRONG
-- Run this line in BOTH windows, then start the part again at A0.
-- ------------------------------------------------------------
IF @@TRANCOUNT > 0 ROLLBACK;
GO
