/* ------------------------------------------------------------------
   BW05Demo: database and tables.
   Run by init/seed.sh. Not meant to be run by hand:
   it DROPS the BW05Demo database if it exists and creates it again.

   Some things here are wrong on purpose. They are the case file:
     - Orders.CustomerId has a foreign key but NO index.
     - Orders.Tags holds a comma-separated list.
     - Orders.CustomerEmail repeats Customers.Email.
     - Stock.Qty has no CHECK constraint.
   ------------------------------------------------------------------ */
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

USE master;
GO

IF DB_ID(N'BW05Demo') IS NOT NULL
BEGIN
    -- A healthy database is closed to other connections first.
    -- A damaged one cannot be opened at all, so it is dropped as it is.
    IF CONVERT(varchar(30), DATABASEPROPERTYEX(N'BW05Demo', 'Status')) = 'ONLINE'
        ALTER DATABASE BW05Demo SET SINGLE_USER WITH ROLLBACK IMMEDIATE;

    DROP DATABASE BW05Demo;
END
GO

RAISERROR('Schema: creating database BW05Demo ...', 0, 1) WITH NOWAIT;
CREATE DATABASE BW05Demo;
GO

-- SIMPLE recovery keeps the log small while five million rows are loaded.
ALTER DATABASE BW05Demo SET RECOVERY SIMPLE;
GO

-- Pre-size the files so they do not grow in small steps during the load.
-- (One property per statement. BW05Demo and BW05Demo_log are the default logical file names.)
ALTER DATABASE BW05Demo MODIFY FILE (NAME = N'BW05Demo',     SIZE = 2048MB);
ALTER DATABASE BW05Demo MODIFY FILE (NAME = N'BW05Demo',     FILEGROWTH = 256MB);
ALTER DATABASE BW05Demo MODIFY FILE (NAME = N'BW05Demo_log', SIZE = 512MB);
ALTER DATABASE BW05Demo MODIFY FILE (NAME = N'BW05Demo_log', FILEGROWTH = 64MB);
GO

-- READ_COMMITTED_SNAPSHOT is left at its default (OFF):
-- readers wait for writers, as in the case file.

USE BW05Demo;
GO

RAISERROR('Schema: creating tables ...', 0, 1) WITH NOWAIT;
GO

-- Marker table. The row SeedKey = 'SeedComplete' is written last, when seeding has finished.
CREATE TABLE dbo.SeedInfo
(
    SeedKey   varchar(50)  NOT NULL,
    SeedValue varchar(200) NOT NULL,
    CreatedAt datetime2(0) NOT NULL CONSTRAINT DF_SeedInfo_CreatedAt DEFAULT (SYSDATETIME()),
    CONSTRAINT PK_SeedInfo PRIMARY KEY CLUSTERED (SeedKey)
);
GO

CREATE TABLE dbo.Customers
(
    CustomerId int IDENTITY(1,1) NOT NULL,
    FullName   nvarchar(100)     NOT NULL,
    Email      nvarchar(200)     NOT NULL,
    City       nvarchar(60)      NOT NULL,
    CreatedAt  datetime2(0)      NOT NULL,
    CONSTRAINT PK_Customers PRIMARY KEY CLUSTERED (CustomerId)
);
GO

-- Used by X1: LIKE 'jab%' can seek this index, LIKE '%jab%' cannot.
CREATE UNIQUE NONCLUSTERED INDEX UX_Customers_Email ON dbo.Customers (Email);
GO

-- One to one with Customers: the primary key is also the foreign key.
CREATE TABLE dbo.CustomerProfiles
(
    CustomerId     int         NOT NULL,
    Phone          varchar(20) NULL,
    DateOfBirth    date        NULL,
    MarketingOptIn bit         NOT NULL CONSTRAINT DF_CustomerProfiles_MarketingOptIn DEFAULT (0),
    CONSTRAINT PK_CustomerProfiles PRIMARY KEY CLUSTERED (CustomerId),
    CONSTRAINT FK_CustomerProfiles_Customers FOREIGN KEY (CustomerId) REFERENCES dbo.Customers (CustomerId)
);
GO

CREATE TABLE dbo.Categories
(
    CategoryId   int IDENTITY(1,1) NOT NULL,
    CategoryName nvarchar(60)      NOT NULL,
    CONSTRAINT PK_Categories PRIMARY KEY CLUSTERED (CategoryId),
    CONSTRAINT UQ_Categories_CategoryName UNIQUE (CategoryName)
);
GO

CREATE TABLE dbo.Products
(
    ProductId   int IDENTITY(1,1) NOT NULL,
    Sku         varchar(20)       NOT NULL,
    ProductName nvarchar(100)     NOT NULL,
    Price       decimal(18,2)     NOT NULL,
    CONSTRAINT PK_Products PRIMARY KEY CLUSTERED (ProductId),
    CONSTRAINT UQ_Products_Sku UNIQUE (Sku)
);
GO

-- Many to many between Products and Categories: one row per pair.
CREATE TABLE dbo.ProductCategories
(
    ProductId  int NOT NULL,
    CategoryId int NOT NULL,
    CONSTRAINT PK_ProductCategories PRIMARY KEY CLUSTERED (ProductId, CategoryId),
    CONSTRAINT FK_ProductCategories_Products   FOREIGN KEY (ProductId)  REFERENCES dbo.Products (ProductId),
    CONSTRAINT FK_ProductCategories_Categories FOREIGN KEY (CategoryId) REFERENCES dbo.Categories (CategoryId)
);
GO

CREATE NONCLUSTERED INDEX IX_ProductCategories_CategoryId ON dbo.ProductCategories (CategoryId, ProductId);
GO

-- One row per product.
-- There is no CHECK (Qty >= 0) on purpose: the concurrency demos must be free to oversell.
-- (A CHECK would not stop the lost update in L2 anyway: both buyers write 0.)
CREATE TABLE dbo.Stock
(
    ProductId int        NOT NULL,
    Qty       int        NOT NULL,
    RowVer    rowversion NOT NULL,
    CONSTRAINT PK_Stock PRIMARY KEY CLUSTERED (ProductId),
    CONSTRAINT FK_Stock_Products FOREIGN KEY (ProductId) REFERENCES dbo.Products (ProductId)
);
GO

-- The case file table.
--   CustomerId    : foreign key, but deliberately NO index. This is the missing index.
--   LegacyRef     : digits stored as text (X1: comparing it to a number converts every row).
--   Tags          : comma-separated list such as 'red,sale,new'. A deliberate design smell.
--   CustomerEmail : copy of Customers.Email. Another deliberate smell.
-- The three nonclustered indexes (OrderNumber, LegacyRef, OrderDate) are created
-- after the data load, in 03-indexes-and-finish.sql.
CREATE TABLE dbo.Orders
(
    OrderId       bigint IDENTITY(1,1) NOT NULL,
    CustomerId    int                  NOT NULL,
    OrderNumber   varchar(20)          NOT NULL,
    LegacyRef     varchar(12)          NOT NULL,
    OrderDate     datetime2(0)         NOT NULL,
    Status        varchar(20)          NOT NULL,
    TotalAmount   decimal(18,2)        NOT NULL,
    Tags          varchar(200)         NULL,
    CustomerEmail nvarchar(200)        NOT NULL,
    RowVer        rowversion           NOT NULL,
    CONSTRAINT PK_Orders PRIMARY KEY CLUSTERED (OrderId),
    CONSTRAINT FK_Orders_Customers FOREIGN KEY (CustomerId) REFERENCES dbo.Customers (CustomerId)
);
GO

-- Lines exist only for the most recent 1,000,000 orders.
-- UnitPrice is a copy of Products.Price taken when the order was placed.
CREATE TABLE dbo.OrderLines
(
    OrderId    bigint        NOT NULL,
    LineNumber int           NOT NULL,
    ProductId  int           NOT NULL,
    Quantity   int           NOT NULL,
    UnitPrice  decimal(18,2) NOT NULL,
    CONSTRAINT PK_OrderLines PRIMARY KEY CLUSTERED (OrderId, LineNumber),
    CONSTRAINT FK_OrderLines_Orders   FOREIGN KEY (OrderId)   REFERENCES dbo.Orders (OrderId),
    CONSTRAINT FK_OrderLines_Products FOREIGN KEY (ProductId) REFERENCES dbo.Products (ProductId)
);
GO

-- Small table used by L2: one row per sale made in the demo.
CREATE TABLE dbo.DemoSales
(
    SaleId    int IDENTITY(1,1) NOT NULL,
    ProductId int               NOT NULL,
    Buyer     varchar(10)       NOT NULL,
    SoldAt    datetime2(3)      NOT NULL CONSTRAINT DF_DemoSales_SoldAt DEFAULT (SYSDATETIME()),
    CONSTRAINT PK_DemoSales PRIMARY KEY CLUSTERED (SaleId)
);
GO

RAISERROR('Schema: done.', 0, 1) WITH NOWAIT;
GO
