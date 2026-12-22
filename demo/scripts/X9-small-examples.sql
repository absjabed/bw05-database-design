USE tempdb;
GO
-- ============================================================
-- X9  The small examples of chapter 1        (extra, slides 18 to 22)
--
-- Shows:  the queries on the slides about join types, NULL, HAVING, a
--         subquery, UNION, three kinds of CTE, a view, a stored procedure
--         and a trigger. The rows are the ones on the slides, so every
--         result matches its slide.
-- Where:  tempdb, not BW05Demo. The demo database is not touched and
--         reset.sql is not needed afterwards. Every block starts with
--         USE tempdb, so a block can be run on its own.
-- Window: one query window.
-- How to run: select one STEP block at a time and press F5.
--         PART 1 (slides 18 and 19) works on three orders.
--         PART 2 (slides 20 to 22) works on six orders.
--         Run the STEP 0 of a part before any other step of that part.
--         Inside a step, one query can be selected and run alone.
-- ============================================================


-- ############################################################
-- PART 1  THREE ORDERS: JOIN TYPES, NULL
-- ############################################################

-- ------------------------------------------------------------
-- PART 1 - STEP 0  Load the rows of slides 18 and 19
--         Three orders (1004 has no coupon) and three coupons
--         (FREESHIP was never used).
-- ------------------------------------------------------------
USE tempdb;
DROP VIEW IF EXISTS dbo.OrderSummary;
DROP PROCEDURE IF EXISTS dbo.ApplyCoupon;
DROP TABLE IF EXISTS tempdb.dbo.PriceHistory, tempdb.dbo.OrderLines, tempdb.dbo.Orders,
                     tempdb.dbo.Coupons, tempdb.dbo.Products, tempdb.dbo.Customers, tempdb.dbo.Categories;

CREATE TABLE Customers  (CustomerId int PRIMARY KEY, FullName nvarchar(100) NOT NULL);
CREATE TABLE Coupons    (CouponId int PRIMARY KEY, Code varchar(20) NOT NULL, TimesUsed int NOT NULL);
CREATE TABLE Products   (ProductId int PRIMARY KEY, ProductName nvarchar(100) NOT NULL, Price decimal(10,2) NOT NULL);
CREATE TABLE Orders     (OrderId int PRIMARY KEY,
                         CustomerId int NOT NULL REFERENCES Customers,
                         OrderDate date NOT NULL,
                         TotalAmount decimal(10,2) NOT NULL,
                         CouponId int NULL REFERENCES Coupons);
CREATE TABLE OrderLines (OrderId int NOT NULL REFERENCES Orders,
                         ProductId int NOT NULL REFERENCES Products,
                         Qty int NOT NULL,
                         UnitPrice decimal(10,2) NOT NULL);

INSERT INTO Customers VALUES (7, N'Kazi Traders'), (15, N'Imran Hossain'), (42, N'Nadia Rahman');
INSERT INTO Coupons   VALUES (1, 'WELCOME10', 1), (2, 'EID25', 1), (3, 'FREESHIP', 0);
INSERT INTO Products  VALUES (501, N'Desk Lamp', 29.00), (502, N'Notebook', 4.50);
INSERT INTO Orders    VALUES (1003,  7, '2026-12-09', 33.50, 1),
                             (1004, 15, '2026-12-12', 58.00, NULL),
                             (1005,  7, '2026-12-12',  9.00, 2);
INSERT INTO OrderLines VALUES (1003, 501, 1, 29.00), (1003, 502, 1, 4.50),
                              (1004, 501, 2, 29.00), (1005, 502, 2, 4.50);

SELECT OrderId, CouponId FROM Orders;      -- 1003 | 1,  1004 | NULL,  1005 | 2
SELECT CouponId, Code FROM Coupons;        -- 1 WELCOME10,  2 EID25,  3 FREESHIP
GO


-- ------------------------------------------------------------
-- PART 1 - STEP 1  Join types                       (slide 18)
--         Same two tables, five joins. Run one query at a time.
-- ------------------------------------------------------------
USE tempdb;

-- INNER: only the pairs that match.            2 rows: 1003, 1005
SELECT o.OrderId, c.Code
FROM Orders AS o
INNER JOIN Coupons AS c ON c.CouponId = o.CouponId;

-- LEFT: every order, NULL where no coupon.     3 rows: 1004 | NULL is added
SELECT o.OrderId, c.Code
FROM Orders AS o
LEFT JOIN Coupons AS c ON c.CouponId = o.CouponId;

-- RIGHT: every coupon, NULL where no order.    3 rows: NULL | FREESHIP is added
SELECT o.OrderId, c.Code
FROM Orders AS o
RIGHT JOIN Coupons AS c ON c.CouponId = o.CouponId;

-- FULL: every row of both tables.              4 rows
SELECT o.OrderId, c.Code
FROM Orders AS o
FULL JOIN Coupons AS c ON c.CouponId = o.CouponId;

-- CROSS: every order with every coupon.        9 rows (3 x 3)
SELECT o.OrderId, c.Code
FROM Orders AS o
CROSS JOIN Coupons AS c;
GO


-- ------------------------------------------------------------
-- PART 1 - STEP 2  NULL means unknown               (slide 19)
--         Five tests on CouponId. Order 1004 has NULL there.
-- ------------------------------------------------------------
USE tempdb;

SELECT OrderId FROM Orders WHERE CouponId = 1;        -- 1003
SELECT OrderId FROM Orders WHERE CouponId <> 1;       -- 1005 only: 1004 is left out
SELECT OrderId FROM Orders WHERE CouponId = NULL;     -- no rows
SELECT OrderId FROM Orders WHERE CouponId IS NULL;    -- 1004
SELECT COUNT(CouponId) AS CountColumn,                -- 2
       COUNT(*)        AS CountStar                   -- 3
FROM Orders;
GO


-- ############################################################
-- PART 2  SIX ORDERS: HAVING, SUBQUERY, UNION, CTE, VIEW, PROCEDURE, TRIGGER
-- ############################################################

-- ------------------------------------------------------------
-- PART 2 - STEP 0  Load the rows of slides 20 to 22
--         The six sample orders, and four categories for the recursive CTE.
--         Run it again to put every row back after steps 8 and 9.
-- ------------------------------------------------------------
USE tempdb;
DROP VIEW IF EXISTS dbo.OrderSummary;
DROP PROCEDURE IF EXISTS dbo.ApplyCoupon;
DROP TABLE IF EXISTS tempdb.dbo.PriceHistory, tempdb.dbo.OrderLines, tempdb.dbo.Orders,
                     tempdb.dbo.Coupons, tempdb.dbo.Products, tempdb.dbo.Customers, tempdb.dbo.Categories;

CREATE TABLE Customers    (CustomerId int PRIMARY KEY, FullName nvarchar(100) NOT NULL);
CREATE TABLE Coupons      (CouponId int PRIMARY KEY, Code varchar(20) NOT NULL, TimesUsed int NOT NULL);
CREATE TABLE Products     (ProductId int PRIMARY KEY, ProductName nvarchar(100) NOT NULL, Price decimal(10,2) NOT NULL);
CREATE TABLE Orders       (OrderId int PRIMARY KEY,
                           CustomerId int NOT NULL REFERENCES Customers,
                           OrderDate date NOT NULL,
                           TotalAmount decimal(10,2) NOT NULL,
                           CouponId int NULL REFERENCES Coupons);
CREATE TABLE PriceHistory (ProductId int NOT NULL, OldPrice decimal(10,2) NOT NULL, NewPrice decimal(10,2) NOT NULL);
CREATE TABLE Categories   (CategoryId int PRIMARY KEY, Name nvarchar(50) NOT NULL, ParentId int NULL);

INSERT INTO Customers  VALUES (7, N'Kazi Traders'), (15, N'Imran Hossain'), (42, N'Nadia Rahman');
INSERT INTO Coupons    VALUES (1, 'WELCOME10', 1), (2, 'EID25', 1), (3, 'FREESHIP', 0);
INSERT INTO Products   VALUES (501, N'Desk Lamp', 29.00), (502, N'Notebook', 4.50);
INSERT INTO Orders     VALUES (1001, 42, '2026-12-01', 1250.00, NULL),
                              (1002, 42, '2026-12-09',  480.00, NULL),
                              (1003,  7, '2026-12-09',   33.50, 1),
                              (1004, 15, '2026-12-12',   58.00, NULL),
                              (1005,  7, '2026-12-12',    9.00, 2),
                              (1006,  7, '2026-12-15',   29.00, NULL);
INSERT INTO Categories VALUES (1, N'Home', NULL), (2, N'Lighting', 1), (3, N'Desk lamps', 2), (4, N'Office', 1);

SELECT OrderId, CustomerId, TotalAmount FROM Orders;   -- 6 rows
GO


-- ------------------------------------------------------------
-- PART 2 - STEP 1  HAVING: filter the groups        (slide 20, button 1)
--         Result: 7 | 3  and  42 | 2.  Customer 15 has one order and is left out.
-- ------------------------------------------------------------
USE tempdb;

SELECT CustomerId, COUNT(*) AS OrderCount
FROM Orders
GROUP BY CustomerId
HAVING COUNT(*) >= 2;
GO


-- ------------------------------------------------------------
-- PART 2 - STEP 2  A subquery supplies a value      (slide 20, button 2)
--         The average is 309.92. Result: 1001 | 1250.00  and  1002 | 480.00
-- ------------------------------------------------------------
USE tempdb;

SELECT AVG(TotalAmount) AS Average FROM Orders;       -- the inner query alone

SELECT OrderId, TotalAmount
FROM Orders
WHERE TotalAmount > (SELECT AVG(TotalAmount) FROM Orders);
GO


-- ------------------------------------------------------------
-- PART 2 - STEP 3  UNION ALL stacks two results     (slide 20, button 3)
--         Result: 5 rows, three customers then two products.
-- ------------------------------------------------------------
USE tempdb;

SELECT 'Customer' AS Kind, FullName AS Name FROM Customers
UNION ALL
SELECT 'Product', ProductName FROM Products;
GO


-- ------------------------------------------------------------
-- PART 2 - STEP 4  CTE, basic: one named step       (slide 21, button 1)
--         Result: Nadia Rahman 1730.00, Kazi Traders 71.50, Imran Hossain 58.00
-- ------------------------------------------------------------
USE tempdb;

WITH Spend AS (
  SELECT CustomerId, SUM(TotalAmount) AS Total
  FROM Orders
  GROUP BY CustomerId
)
SELECT c.FullName, s.Total
FROM Spend AS s
JOIN Customers AS c ON c.CustomerId = s.CustomerId
ORDER BY s.Total DESC;
GO


-- ------------------------------------------------------------
-- PART 2 - STEP 5  CTE, chained: the second step reads the first   (slide 21, button 2)
--         The average spend is 619.83. Result: 42 | 1730.00
-- ------------------------------------------------------------
USE tempdb;

WITH Spend AS (
  SELECT CustomerId, SUM(TotalAmount) AS Total
  FROM Orders
  GROUP BY CustomerId
),
Average AS (
  SELECT AVG(Total) AS AvgTotal FROM Spend
)
SELECT s.CustomerId, s.Total
FROM Spend AS s
CROSS JOIN Average AS a
WHERE s.Total > a.AvgTotal;
GO


-- ------------------------------------------------------------
-- PART 2 - STEP 6  CTE, recursive: walk a tree      (slide 21, button 3)
--         Result: Home 0, Lighting 1, Office 1, Desk lamps 2
-- ------------------------------------------------------------
USE tempdb;

SELECT CategoryId, Name, ParentId FROM Categories;    -- the tree as stored

WITH Tree AS (
  SELECT CategoryId, Name, 0 AS Depth
  FROM Categories
  WHERE ParentId IS NULL
  UNION ALL
  SELECT c.CategoryId, c.Name, t.Depth + 1
  FROM Categories AS c
  JOIN Tree AS t ON c.ParentId = t.CategoryId
)
SELECT Name, Depth FROM Tree
ORDER BY Depth, Name;
GO


-- ------------------------------------------------------------
-- PART 2 - STEP 7  A view: a stored query           (slide 22, button 1)
--         Result: the three orders of Kazi Traders: 1003, 1005, 1006
--         (OR ALTER lets the step be run twice. The slide says CREATE VIEW.)
-- ------------------------------------------------------------
USE tempdb;
GO
CREATE OR ALTER VIEW OrderSummary AS
SELECT o.OrderId, c.FullName, o.TotalAmount
FROM Orders AS o
JOIN Customers AS c ON c.CustomerId = o.CustomerId;
GO
SELECT * FROM OrderSummary WHERE FullName = N'Kazi Traders';
GO


-- ------------------------------------------------------------
-- PART 2 - STEP 8  A stored procedure: two statements, one call   (slide 22, button 2)
--         Before: order 1004 has no coupon, FREESHIP was used 0 times.
--         After:  order 1004 has coupon 3, FREESHIP was used 1 time.
--         Run PART 2 - STEP 0 to put the rows back.
-- ------------------------------------------------------------
USE tempdb;
GO
CREATE OR ALTER PROCEDURE ApplyCoupon @OrderId int, @CouponId int AS
BEGIN
  UPDATE Orders SET CouponId = @CouponId
  WHERE OrderId = @OrderId;
  UPDATE Coupons SET TimesUsed = TimesUsed + 1
  WHERE CouponId = @CouponId;
END;
GO
EXEC ApplyCoupon @OrderId = 1004, @CouponId = 3;

SELECT OrderId, CouponId FROM Orders WHERE OrderId IN (1003, 1004, 1005);
SELECT CouponId, Code, TimesUsed FROM Coupons;
GO


-- ------------------------------------------------------------
-- PART 2 - STEP 9  A trigger: code that runs by itself   (slide 22, button 3)
--         The UPDATE names Products only. The trigger writes one row
--         to PriceHistory: 501 | 29.00 | 31.00
-- ------------------------------------------------------------
USE tempdb;
GO
CREATE OR ALTER TRIGGER LogPriceChange ON Products AFTER UPDATE AS
INSERT INTO PriceHistory (ProductId, OldPrice, NewPrice)
SELECT d.ProductId, d.Price, i.Price
FROM deleted AS d
JOIN inserted AS i ON i.ProductId = d.ProductId
WHERE i.Price <> d.Price;
GO
UPDATE Products SET Price = 31.00 WHERE ProductId = 501;

SELECT ProductId, ProductName, Price FROM Products;
SELECT ProductId, OldPrice, NewPrice FROM PriceHistory;
GO


-- ------------------------------------------------------------
-- CLEAN UP (optional)  Remove everything this script made in tempdb
-- ------------------------------------------------------------
USE tempdb;
DROP VIEW IF EXISTS dbo.OrderSummary;
DROP PROCEDURE IF EXISTS dbo.ApplyCoupon;
DROP TABLE IF EXISTS tempdb.dbo.PriceHistory, tempdb.dbo.OrderLines, tempdb.dbo.Orders,
                     tempdb.dbo.Coupons, tempdb.dbo.Products, tempdb.dbo.Customers, tempdb.dbo.Categories;
GO
