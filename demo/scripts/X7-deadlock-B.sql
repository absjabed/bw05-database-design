USE BW05Demo;
GO
-- ============================================================
-- X7  Deadlock  -  WINDOW B (right)                   (extra)
--
-- Shows:  A holds row 1001 and wants row 1002.
--         B holds row 1002 and wants row 1001.
--         Neither can ever finish. SQL Server notices, picks one as the
--         victim and rolls it back with error 1205. The other one carries on.
--
-- Windows: X7-deadlock-A.sql on the left (A), this file on the right (B).
--          Run the USE line once in each window first.
--
-- How to run: select one STEP block, press F5, in this order:
--
--   A1   B1   A2 (waits)   B2 (error 1205 within about 5 seconds; A2 then finishes)   A3   B3
--
-- Nothing is changed for good: both windows end with ROLLBACK.
-- ============================================================


-- ------------------------------------------------------------
-- STEP B1  B locks row 1002
-- SQL Server normally picks the victim itself (the cheaper transaction to undo).
-- DEADLOCK_PRIORITY LOW makes this window the victim every time,
-- so the demo is predictable.
-- Next: A2 (other window). It will wait.
-- ------------------------------------------------------------
SET DEADLOCK_PRIORITY LOW;

BEGIN TRAN;

UPDATE dbo.Stock SET Qty = Qty - 1 WHERE ProductId = 1002;

SELECT 'B' AS WindowName, 'holds row 1002' AS WhatHappened;
GO


-- ------------------------------------------------------------
-- STEP B2  B now wants row 1001
-- A holds it, and A is waiting for B: a deadlock.
-- Expect here, on the Messages tab, within about 5 seconds:
--   Msg 1205 ... was deadlocked on lock resources with another process
--   and has been chosen as the deadlock victim. Rerun the transaction.
-- B's transaction is rolled back. Window A finishes its step A2.
-- An application should catch error 1205 and try the transaction again.
-- Next: A3 (other window)
-- ------------------------------------------------------------
UPDATE dbo.Stock SET Qty = Qty - 1 WHERE ProductId = 1001;

SELECT 'B' AS WindowName, 'got row 1001 as well: B survived' AS WhatHappened;
GO


-- ------------------------------------------------------------
-- STEP B3  Clean up
-- B's transaction is already gone (the victim is rolled back). This is a safety net.
-- ------------------------------------------------------------
IF @@TRANCOUNT > 0 ROLLBACK;

SET DEADLOCK_PRIORITY NORMAL;

SELECT ProductId, Qty FROM dbo.Stock WHERE ProductId IN (1001, 1002);
GO
