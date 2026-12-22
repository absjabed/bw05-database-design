USE BW05Demo;
GO
-- ============================================================
-- X5  Blocking: find the head blocker         (extra, the debugging routine)
--
-- Shows:  an archive job updates thousands of orders in one transaction
--         and does not commit. A reader of Orders hangs.
--         A third window asks the database who is blocking whom.
--
-- Windows: three. SSMS opens a file only once, so before the session:
--         open two more query windows (Ctrl+N), copy the WINDOW 2 block
--         into one and the WINDOW 3 block into the other.
--         This window is WINDOW 1.
--
-- How to run, in this order:
--   1. WINDOW 1 - STEP 1   the archive job starts and stays open
--   2. WINDOW 2            the reader: it hangs on "Executing query ..."
--   3. WINDOW 3            who is waiting, and who is the head blocker
--   4. WINDOW 1 - STEP 2   ROLLBACK: window 2 finishes at once
--
-- Nothing is changed for good: the job is rolled back, not committed.
-- ============================================================


-- ############################################################
-- WINDOW 1  THE ARCHIVE JOB
-- ############################################################

-- ------------------------------------------------------------
-- WINDOW 1 - STEP 1  Update about 163,000 old orders. Do NOT commit.
-- One statement that locks this many rows: SQL Server swaps the row locks
-- for one lock on the whole table (lock escalation).
-- The second result shows the locks this window now holds.
-- Expect a row with OBJECT and X: an exclusive lock on the table.
-- ------------------------------------------------------------
BEGIN TRAN;

UPDATE dbo.Orders
SET Status = 'Archived'
WHERE OrderDate < '2022-03-01';

SELECT @@TRANCOUNT AS OpenTransactionsInThisWindow;

SELECT resource_type AS LockedResource,
       request_mode  AS LockMode,
       COUNT(*)      AS Locks
FROM sys.dm_tran_locks
WHERE request_session_id = @@SPID
GROUP BY resource_type, request_mode
ORDER BY Locks DESC;
GO


-- ------------------------------------------------------------
-- WINDOW 1 - STEP 2  Run this LAST: end the job without keeping its changes
-- Watch window 2: it finishes the moment the locks are released.
-- Undoing the update takes a second or two first (about five with the index from X2).
-- Expect: ArchivedOrders = 0.
-- ------------------------------------------------------------
IF @@TRANCOUNT > 0 ROLLBACK;

SELECT COUNT(*) AS ArchivedOrders
FROM dbo.Orders
WHERE Status = 'Archived';
GO


-- ############################################################
-- WINDOW 2  THE READER          (copy this block into its own window)
-- ############################################################
-- An ordinary request: one customer's orders.
-- With default settings a reader waits for a writer, so this hangs.
-- SSMS waits for ever. An application gives up after 30 seconds:
-- that is the default command timeout, and the timeout in the case file.
-- ------------------------------------------------------------
USE BW05Demo;
GO

SELECT OrderId, OrderNumber, OrderDate, Status, TotalAmount
FROM dbo.Orders
WHERE CustomerId = 4242;
GO


-- ############################################################
-- WINDOW 3  WHO IS BLOCKING WHOM?   (copy this block into its own window)
-- ############################################################
-- Result 1: every request that is waiting for a lock:
--           who waits, for whom, for how long, and what it was trying to run.
-- Result 2: the head blocker: it blocks others and waits for nobody.
--           Its status is usually "sleeping": it is doing nothing,
--           but its transaction is still open and still holds the locks.
-- ------------------------------------------------------------
USE BW05Demo;
GO

SELECT r.session_id          AS WaitingSession,
       r.blocking_session_id AS BlockedBy,
       r.wait_time / 1000    AS WaitingSeconds,
       r.wait_type           AS WaitType,
       r.wait_resource       AS WaitResource,
       waiting_sql.[text]    AS WaitingStatement
FROM sys.dm_exec_requests AS r
OUTER APPLY sys.dm_exec_sql_text(r.sql_handle) AS waiting_sql
WHERE r.blocking_session_id <> 0
ORDER BY r.wait_time DESC;

SELECT s.session_id             AS HeadBlocker,
       s.status                 AS SessionStatus,
       s.open_transaction_count AS OpenTransactions,
       s.login_name             AS LoginName,
       s.host_name              AS HostName,
       s.program_name           AS ProgramName,
       s.last_request_end_time  AS LastRequestEnded,
       last_sql.[text]          AS LastStatement
FROM sys.dm_exec_sessions AS s
LEFT JOIN sys.dm_exec_connections AS c ON c.session_id = s.session_id
OUTER APPLY sys.dm_exec_sql_text(c.most_recent_sql_handle) AS last_sql
WHERE s.session_id IN     (SELECT r.blocking_session_id FROM sys.dm_exec_requests AS r WHERE r.blocking_session_id <> 0)
  AND s.session_id NOT IN (SELECT r.session_id          FROM sys.dm_exec_requests AS r WHERE r.blocking_session_id <> 0);
GO
