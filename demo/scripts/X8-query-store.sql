USE BW05Demo;
GO
-- ============================================================
-- X8  Query Store: ask the database for its expensive queries   (extra)
--
-- Shows:  step 3 of the debugging routine: "Find the query. Do not guess."
--         Query Store keeps a history of every query: how often it ran,
--         how long it took, how many pages it read, and its plan.
-- Window: one query window. Run it late in the session, after the other scripts.
-- How to run: select one STEP block at a time and press F5.
--         In the results, click a value in the LastPlan column to open that plan.
--
-- The lists cover the last 4 hours. reset.sql empties the history,
-- so after a reset they show this session only.
-- ============================================================


-- ------------------------------------------------------------
-- STEP 1  Write the newest measurements to the Query Store now
-- (Normally this happens by itself about once a minute.)
-- ------------------------------------------------------------
EXEC sys.sp_query_store_flush_db;
GO


-- ------------------------------------------------------------
-- STEP 2  Top 10 queries by total time
-- ------------------------------------------------------------
SELECT TOP (10)
       q.query_id                                                        AS QueryId,
       SUM(rs.count_executions)                                          AS Executions,
       CAST(SUM(rs.avg_duration * rs.count_executions) / 1000.0
            AS decimal(18,1))                                            AS TotalDurationMs,
       CAST(SUM(rs.avg_duration * rs.count_executions) / SUM(rs.count_executions) / 1000.0
            AS decimal(18,1))                                            AS AvgDurationMs,
       CAST(SUM(rs.avg_logical_io_reads * rs.count_executions) AS bigint) AS TotalLogicalReads,
       LEFT(qt.query_sql_text, 300)                                      AS QueryText,
       (SELECT TOP (1) TRY_CONVERT(xml, p2.query_plan)
        FROM sys.query_store_plan AS p2
        WHERE p2.query_id = q.query_id
        ORDER BY p2.last_execution_time DESC)                            AS LastPlan
FROM sys.query_store_query AS q
JOIN sys.query_store_query_text AS qt ON qt.query_text_id = q.query_text_id
JOIN sys.query_store_plan AS p ON p.query_id = q.query_id
JOIN sys.query_store_runtime_stats AS rs ON rs.plan_id = p.plan_id
WHERE q.is_internal_query = 0
  AND rs.last_execution_time >= DATEADD(HOUR, -4, SYSDATETIMEOFFSET())
  AND qt.query_sql_text NOT LIKE N'%query_store%'      -- leave out this script itself
  AND qt.query_sql_text NOT LIKE N'%dm_exec_%'         -- and the blocking queries from X5
GROUP BY q.query_id, qt.query_sql_text
ORDER BY TotalDurationMs DESC;
GO


-- ------------------------------------------------------------
-- STEP 3  Top 10 queries by pages read
-- Usually the same suspects: the scans from L3, X1 and X2.
-- ------------------------------------------------------------
SELECT TOP (10)
       q.query_id                                                        AS QueryId,
       SUM(rs.count_executions)                                          AS Executions,
       CAST(SUM(rs.avg_logical_io_reads * rs.count_executions) AS bigint) AS TotalLogicalReads,
       CAST(SUM(rs.avg_logical_io_reads * rs.count_executions) / SUM(rs.count_executions)
            AS bigint)                                                   AS AvgLogicalReads,
       CAST(SUM(rs.avg_duration * rs.count_executions) / 1000.0
            AS decimal(18,1))                                            AS TotalDurationMs,
       LEFT(qt.query_sql_text, 300)                                      AS QueryText,
       (SELECT TOP (1) TRY_CONVERT(xml, p2.query_plan)
        FROM sys.query_store_plan AS p2
        WHERE p2.query_id = q.query_id
        ORDER BY p2.last_execution_time DESC)                            AS LastPlan
FROM sys.query_store_query AS q
JOIN sys.query_store_query_text AS qt ON qt.query_text_id = q.query_text_id
JOIN sys.query_store_plan AS p ON p.query_id = q.query_id
JOIN sys.query_store_runtime_stats AS rs ON rs.plan_id = p.plan_id
WHERE q.is_internal_query = 0
  AND rs.last_execution_time >= DATEADD(HOUR, -4, SYSDATETIMEOFFSET())
  AND qt.query_sql_text NOT LIKE N'%query_store%'
  AND qt.query_sql_text NOT LIKE N'%dm_exec_%'
GROUP BY q.query_id, qt.query_sql_text
ORDER BY TotalLogicalReads DESC;
GO
