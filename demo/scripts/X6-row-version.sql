USE BW05Demo;
GO
-- ============================================================
-- X6  Row version: detect a change, do not lock       (extra)
--
-- Shows:  optimistic concurrency. Stock.RowVer changes by itself on every update.
--         "Update this row only if its version is still the one I read."
--         Someone else changed the row in between, so zero rows are updated.
--         EF Core turns that into a concurrency exception; an API answers 409 Conflict.
-- Window: one query window.
-- How to run: select NOTHING and press F5, so the whole file runs.
--         The steps are ONE batch: the variables must stay alive between them.
--         Read the four results from top to bottom.
-- Uses ProductId 1002. The last step puts its quantity back.
-- ============================================================

SET NOCOUNT ON;

DECLARE @productId   int = 1002;
DECLARE @qtyRead     int;
DECLARE @versionRead binary(8);
DECLARE @rowsChanged int;

-- ------------------------------------------------------------
-- STEP 1  I read the row and remember its version
-- ------------------------------------------------------------
SELECT @qtyRead = Qty, @versionRead = RowVer
FROM dbo.Stock
WHERE ProductId = @productId;

SELECT '1. I read the row' AS Step, @productId AS ProductId, @qtyRead AS Qty, @versionRead AS RowVer;

-- ------------------------------------------------------------
-- STEP 2  Meanwhile another user sells five. The version changes by itself.
-- ------------------------------------------------------------
UPDATE dbo.Stock
SET Qty = Qty - 5
WHERE ProductId = @productId;

SELECT '2. Someone else changed it' AS Step, ProductId, Qty, RowVer
FROM dbo.Stock
WHERE ProductId = @productId;

-- ------------------------------------------------------------
-- STEP 3  I save my change, but only if the version is still the one I read
-- ------------------------------------------------------------
UPDATE dbo.Stock
SET Qty = @qtyRead - 1
WHERE ProductId = @productId
  AND RowVer = @versionRead;

SET @rowsChanged = @@ROWCOUNT;

SELECT '3. My update' AS Step,
       @rowsChanged   AS RowsChanged,
       CASE WHEN @rowsChanged = 0
            THEN 'Conflict: the row changed since I read it. Reload and try again.'
            ELSE 'Saved.'
       END            AS Outcome;

-- ------------------------------------------------------------
-- STEP 4  Put the quantity back, so the script can be run again
-- ------------------------------------------------------------
UPDATE dbo.Stock
SET Qty = @qtyRead
WHERE ProductId = @productId;

SELECT '4. Put back' AS Step, ProductId, Qty, RowVer
FROM dbo.Stock
WHERE ProductId = @productId;

SET NOCOUNT OFF;
GO
