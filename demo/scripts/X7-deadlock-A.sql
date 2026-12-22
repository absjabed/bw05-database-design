USE BW05Demo;
GO
-- ============================================================
-- X7  Deadlock  -  WINDOW A (left)                    (extra)
--
-- Shows:  A holds row 1001 and wants row 1002.
--         B holds row 1002 and wants row 1001.
--         Neither can ever finish. SQL Server notices, picks one as the
--         victim and rolls it back with error 1205. The other one carries on.
--
-- Windows: this file on the left (A), X7-deadlock-B.sql on the right (B).
--          Run the USE line once in each window first.
--
-- How to run: select one STEP block, press F5, in this order:
--
--   A1   B1   A2 (waits)   B2 (error 1205 within about 5 seconds; A2 then finishes)   A3   B3
--
-- Nothing is changed for good: both windows end with ROLLBACK.
-- ============================================================


-- ------------------------------------------------------------
-- STEP A1  A locks row 1001
-- Next: B1 (other window)
-- ------------------------------------------------------------
BEGIN TRAN;

UPDATE dbo.Stock SET Qty = Qty - 1 WHERE ProductId = 1001;

SELECT 'A' AS WindowName, 'holds row 1001' AS WhatHappened;
GO


-- ------------------------------------------------------------
-- STEP A2  A now wants row 1002
-- B holds it, so this window waits ("Executing query ...").
-- Next: B2 (other window). After B2 this step finishes by itself.
-- ------------------------------------------------------------
UPDATE dbo.Stock SET Qty = Qty - 1 WHERE ProductId = 1002;

SELECT 'A' AS WindowName, 'got row 1002 as well: A survived' AS WhatHappened;
GO


-- ------------------------------------------------------------
-- STEP A3  Clean up: A's changes are not kept
-- Next: B3 (other window)
-- ------------------------------------------------------------
IF @@TRANCOUNT > 0 ROLLBACK;

SELECT ProductId, Qty FROM dbo.Stock WHERE ProductId IN (1001, 1002);
GO
