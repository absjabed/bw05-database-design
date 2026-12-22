# BW-05 demo kit

SQL Server 2022 in a Docker container, with a seeded database `BW05Demo` and the scripts for the live demos. You start it with one command and work from SSMS.

## Before you start

- Starting the kit accepts Microsoft's licence terms for SQL Server Developer edition (the compose file sets `ACCEPT_EULA=Y`) and downloads an image of roughly 1.5 GB. Developer edition is for development and testing, not for production.
- SQL Server is capped at 3 GB of memory (`MSSQL_MEMORY_LIMIT_MB` and `mem_limit` in `docker-compose.yml`), so Docker Desktop needs at least 4 GB (Settings > Resources). Do not remove the cap: without it SQL Server takes about 80% of Docker's memory, and on a machine with no Windows page file that stopped Docker in the middle of seeding.
- Keep about 6 GB of disk free on the drive that holds Docker's data (the image is 1.7 GB, the database 2.5 GB).
- The `sa` password comes from a `.env` file in this folder. That file is not in the repository, so you make your own (next section). The password is applied the first time the container starts.

## Start

Make the password file once. Copy the example, then open `.env` and set a password of your own (the rules are in the file):

```
cp .env.example .env
```

Then run these in this folder:

```
docker compose up -d
docker compose logs -f seed
```

The second command shows the seeding. Wait for the line `SEED COMPLETE`. The first start downloads the image and then loads five million orders. On the test machine (4 CPUs) the server was ready after 22 seconds and the seeding took 104 seconds. Later starts skip the seeding and print `SEED COMPLETE (already seeded)` straight away.

If the log ends with `SEED FAILED`, the lines above it say why.

If Docker itself stops while the seeding runs, start Docker again and run `docker compose up -d` once more. The seed notices the unfinished or damaged database, drops it and starts over.

## Connect from SSMS

| Field | Value |
|---|---|
| Server name | `localhost,1433` |
| Authentication | SQL Server Authentication |
| Login | `sa` |
| Password | the value of `MSSQL_SA_PASSWORD` in the `.env` file |
| Trust server certificate | ticked |

Tip: in the Connect dialog choose Options > Connection Properties > Connect to database, and enter `BW05Demo`. Every new query window then starts in the right database. Each script also begins with `USE BW05Demo;`. Run that line once in every window you open.

## Run order

All scripts are in the `scripts` folder. The header of each one says what it shows and which block to run in which window. Nothing needs to be typed: select a block and press F5.

| Order | Script | Windows | Needs |
|---|---|---|---|
| 0 | `reset.sql` | 1 | Run it before every rehearsal and before the session |
| 1 | `L1-tour.sql` | 1 | |
| 2 | `L2-buyer-A.sql`, `L2-buyer-B.sql` | 2, side by side | |
| 3 | `L3-scan-vs-seek.sql` | 1 | Actual Execution Plan on (Ctrl+M). Creates the index on `CustomerId` |
| 4 | `X1-defeat-an-index.sql` | 1 | No slide goes with it: its slides were removed on 22 December 2026 |
| 5 | `X2-large-customer.sql` | 1 | The index from L3 (creates it if missing) |
| 6 | `X3-paging.sql` | 1 | The index from X2 (creates it if missing) |
| 7 | `X4-n-plus-one.sql` | 1 | Actual Execution Plan off |
| 8 | `X5-blocking.sql` | 3 | Copy the WINDOW 2 and WINDOW 3 blocks into two new windows first |
| 9 | `X6-row-version.sql` | 1 | Run the whole file |
| 10 | `X7-deadlock-A.sql`, `X7-deadlock-B.sql` | 2, side by side | |
| 11 | `X8-query-store.sql` | 1 | Run it last: it lists the expensive queries of the session |
| Any time | `X9-small-examples.sql` | 1 | Works in `tempdb`, not in `BW05Demo`. Run the STEP 0 of a part before its other steps |

L1 to L3 are the planned live moments. The X scripts are extras: each one creates what it needs, so any of them can be run on its own.

The deck names the script on every slide that goes with one: "Live in SSMS" above the title for the planned moments, "Demo script" in small print for the extras, each with the steps to run. `run-sheet.md` lists slide, script, steps and expected result; `tools/run-sheet.mjs` in the presentation's folder writes it.

`X9` holds the small examples of chapter 1 (slides 18 to 22): join types, NULL, HAVING, a subquery, UNION, three kinds of CTE, a view, a stored procedure and a trigger. It builds its own few rows in `tempdb`, so it does not change the demo database and needs no reset. It was added and run against this kit on 22 December 2026. Each block was also run alone from a window that was in `BW05Demo`: the block switched to `tempdb`, and the demo database had the same tables and row counts afterwards.

## What you should see

Every script was run against this kit on 21 December 2026 (SQL Server 2022, build 16.0.4335). The data is the same on every seed, so the page reads ("logical reads" on the Messages tab) of a scan repeat exactly. A seek that goes back to the table (`L3` step 5, `X2` step 3) can read a few dozen pages more on its first run after an index is built, because some pages come from disk; a second run gives the figure below. Times are from a 4-CPU laptop with the data already in memory and will differ on yours.

| Script | Step | Result |
|---|---|---|
| `L1` | 1 and 2 | 2,763 orders on 27 November 2026 |
| `L1` | 3 | Customer 7: 180,000 orders. The next four (1, 15983, 37201, 41584): 50 each |
| `L2` | Part 1 | `Qty` 0 and two sales, A and B |
| `L2` | Part 2 | B waits until A commits, then reads 0. One sale |
| `L2` | Part 3 | No waiting. One sale, B gets "Sold out" |
| `L3` | 3, no index | 93,363 logical reads, about 0.2 s. Plan: Clustered Index Scan |
| `L3` | 4 | The index is built in about 4 s |
| `L3` | 5, with the index | 159 logical reads (up to about 210 on the first run). Plan: Index Seek plus Key Lookup |
| `L3` | Extra | 3 logical reads |
| `X1` | 1A, 1B | 12,563 against 2,397 logical reads. Both answer 964,088 |
| `X1` | 2A, 2B | 41 against 892 logical reads (4,001 and 8,850 rows) |
| `X1` | 3A, 3B | 15,756 against 3 logical reads |
| `X2` | 1 | 93,363 logical reads: the index from L3 is ignored |
| `X2` | 2 | 551,712 logical reads when the index is forced |
| `X2` | 3 | 166 logical reads. The index takes about 7 s to build |
| `X2` | 4 | 3 logical reads. The index takes about 12 s to build |
| `X3` | 1, 2, 3 | 3, then 1,103, then 4 logical reads. Steps 2 and 3 return the same 50 rows |
| `X4` | 1, 2 | 51 statements, then 1. The same 50 rows |
| `X5` | Window 1 | 162,984 rows changed, one `OBJECT` lock in mode `X`. Window 2 hangs, window 3 names window 1 |
| `X6` | Whole file | Step 3: 0 rows changed, "Conflict" |
| `X7` | B2 | Error 1205 after about 4 s. A2 then finishes |
| `X8` | 2 and 3 | The scans from L3, X1 and X2 at the top. A reader blocked in X5 shows as long duration with 3 reads |
| `X9` | Part 1, step 1 | The five joins return 2, 3, 3, 4 and 9 rows |
| `X9` | Part 1, step 2 | 1003, then 1005, then no rows, then 1004, then 2 and 3 |
| `X9` | Part 2, steps 1 to 3 | `7 \| 3` and `42 \| 2`. Average 309.92, orders 1001 and 1002. Five stacked rows |
| `X9` | Part 2, steps 4 to 6 | Nadia Rahman 1730.00, Kazi Traders 71.50, Imran Hossain 58.00. Then `42 \| 1730.00`. Then Home 0, Lighting 1, Office 1, Desk lamps 2 |
| `X9` | Part 2, steps 7 to 9 | Orders 1003, 1005 and 1006. Then order 1004 with coupon 3 and FREESHIP used once. Then price 31.00 and one `PriceHistory` row, `501 \| 29.00 \| 31.00` |

In `X9`, step 8 adds one to `TimesUsed` on every run, so a second run shows 2. Part 2 step 0 puts the rows back. Step 9 can be run twice: the second run changes nothing and adds no history row.

The scan in `L3` returns in a fraction of a second because the table is in memory. The point of the demo is the page reads, not the time.

In `X5`, the `ROLLBACK` in window 1 takes one to two seconds (about five when the index from `X2` exists), so window 2 finishes a moment after you press F5, not instantly.

## Reset between rehearsal and delivery

Open `scripts/reset.sql` and press F5 with nothing selected. It drops the demo indexes, puts the stock back (Thermal Mug: 1), clears the demo sales, and empties the Query Store history. The last result shows the starting state: four indexes on `Orders`, none of them on `CustomerId`.

If it stops with "Another window still has an open transaction", run `ROLLBACK` in that window (or close it) and run the reset again.

Run it shortly before the session as well. It reads the `Orders` table once, so the first demo query is not slowed down by a cold start.

## Stop

```
docker compose stop
```

The data stays in a Docker volume. `docker compose up -d` starts it again without reseeding.

## Wipe and reseed

```
docker compose down -v
docker compose up -d
```

`down -v` deletes the volume, so the next start seeds from scratch. Use this too if you change the password in `.env`: the old password stays in force until the volume is wiped.

## If port 1433 is already taken

Another SQL Server on your machine may already use port 1433. In `docker-compose.yml`, change the left side of the port mapping:

```
ports:
  - "14330:1433"
```

Run `docker compose up -d` again and connect to `localhost,14330`.

## What is in the database

| Table | Rows | Notes |
|---|---|---|
| `Customers` | 100,000 | `CustomerId` 7 is the large customer, 4242 is the ordinary one |
| `CustomerProfiles` | 100,000 | One to one with `Customers` |
| `Products` | 5,000 | `ProductId` 1001 is 'Thermal Mug' |
| `Categories` | 40 | |
| `ProductCategories` | about 10,000 | Many to many: 1 to 3 categories per product |
| `Stock` | 5,000 | One row per product. Thermal Mug has `Qty` 1 |
| `Orders` | 5,000,000 | 180,000 for customer 7, 48 for customer 4242. Dates from 2022-01-01 to 2026-12-15 |
| `OrderLines` | about 2,000,000 | For the newest 1,000,000 orders only |
| `DemoSales` | 0 | Filled by the L2 demo |
| `SeedInfo` | 13 | The fixed numbers, and the marker row that says seeding finished |

The data is the same on every seed: no random values are used.

Deliberately wrong, because they are the case file: no index on `Orders.CustomerId`, comma-separated `Orders.Tags`, `Orders.CustomerEmail` copied from `Customers`, and no check that `Stock.Qty` stays at or above zero.

## Files

| Path | What it is |
|---|---|
| `docker-compose.yml` | The SQL Server container and the one-off seed container |
| `.env.example` | The format of the password file |
| `.env` | Your copy of it, with the `sa` password. Do not share or commit it |
| `init/seed.sh` | Waits for the server, skips if already seeded, starts over if the database is unfinished or damaged, runs the SQL files below |
| `init/00-check-seeded.sql` | The "already seeded?" check used by `seed.sh` |
| `init/01-schema.sql` | Database and tables |
| `init/02-seed.sql` | Data |
| `init/03-indexes-and-finish.sql` | Indexes, statistics, Query Store, checks, marker row |
| `scripts/` | The demo scripts and `reset.sql` |
