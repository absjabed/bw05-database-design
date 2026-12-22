USE BW05Demo;
GO
-- ============================================================
-- L1  A tour in four queries                 (live, chapter 1)
--
-- Shows:  filter, join, group, and join plus group.
-- Window: one query window.
-- How to run: select one STEP block at a time and press F5.
--             Run the USE line at the top once first.
-- ============================================================


-- ------------------------------------------------------------
-- STEP 1  Filter: the orders placed on one day
--         (27 November 2026: 2,763 orders)
-- ------------------------------------------------------------
SELECT OrderId, OrderNumber, CustomerId, OrderDate, Status, TotalAmount
FROM dbo.Orders
WHERE OrderDate >= '2026-11-27'
  AND OrderDate <  '2026-11-28'
ORDER BY OrderDate;
GO


-- ------------------------------------------------------------
-- STEP 2  Join: the same orders, with the customer's name
-- ------------------------------------------------------------
SELECT o.OrderId, o.OrderNumber, o.OrderDate, c.FullName, c.City, o.TotalAmount
FROM dbo.Orders AS o
JOIN dbo.Customers AS c ON c.CustomerId = o.CustomerId
WHERE o.OrderDate >= '2026-11-27'
  AND o.OrderDate <  '2026-11-28'
ORDER BY o.OrderDate;
GO


-- ------------------------------------------------------------
-- STEP 3  Group: orders per customer, top 5
--         Customer 7 comes out on top with 180,000 orders.
--         Everyone else has 48 to 50.
-- ------------------------------------------------------------
SELECT TOP (5) CustomerId, COUNT(*) AS OrderCount
FROM dbo.Orders
GROUP BY CustomerId
ORDER BY OrderCount DESC, CustomerId;
GO


-- ------------------------------------------------------------
-- STEP 4  Join and group: revenue per category
--         OrderLines -> ProductCategories -> Categories.
--         A product in two categories counts in both.
-- ------------------------------------------------------------
SELECT cat.CategoryName,
       SUM(ol.Quantity * ol.UnitPrice) AS Revenue,
       COUNT(*)                        AS LinesSold
FROM dbo.OrderLines AS ol
JOIN dbo.ProductCategories AS pc ON pc.ProductId = ol.ProductId
JOIN dbo.Categories AS cat ON cat.CategoryId = pc.CategoryId
GROUP BY cat.CategoryName
ORDER BY Revenue DESC;
GO
