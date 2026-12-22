# BW-05: Database Design & Data Fundamentals

A presentation that runs in the browser. Session 5 of the Backend Track: from one table to a billion rows, told as one investigation into a slow endpoint.

Open `index.html` in any modern browser. It is one file with nothing to install, so it can also be saved and opened from disk. Fonts load from the network when there is one and fall back to system fonts when there is not.

The slides are also here as PDF. `BW-05-database-design.pdf` has one page per slide, so page 66 is slide 66. `BW-05-database-design-all-views.pdf` adds a page for every view behind the buttons of a picture. The PDFs have no motion and no speaker notes.

## Keys

| Key | Does |
|---|---|
| Right arrow, Space, Page Down | Next slide |
| Left arrow, Page Up | Previous slide |
| 1 to 9 | Switch the view of a picture that has buttons above it |
| R | Play the picture's motion again |
| O | All slides, grouped by chapter |
| N | Speaker notes, with a timer and the chapter's planned end time |
| T | Light or dark |
| F | Full screen |

The strip at the top shows where the session is: finished chapters are ticked, the current one is named, and a click on a number jumps to that chapter. The counter beside it shows how large the Orders table is at that point of the story. Every slide has its own address (`#/12`), so a link can point at one slide.

## What is inside

- Nine chapters, 0 to 8, in two acts. Act 1 asks why a query is slow; Act 2 is about changing, growing and placing data.
- A case file with six suspects. Cards on the suspect board turn as the evidence comes in.
- Join types on one pair of tables: the query for each of inner, left, right, full and cross, and the rows it returns. Then five tests that show how NULL behaves.
- Pictures that move to show what the database does: result rows travel from the rows they were read from, a scan lights the rows one at a time, an UPDATE shows the old value before the new one, and timelines play from left to right. Only what changed moves, and R plays the picture again.
- Timelines use the full width of the slide, with the words above them.
- Queries that take two steps, each with the rows it returns: groups filtered with HAVING, a subquery and UNION ALL, then a CTE in three shapes (basic, chained and recursive).
- One example each of a view, a stored procedure and a trigger: the definition, the statement that uses it, and the rows afterwards.
- The connection pool drawn as its 100 connections, in a normal second and with the Orders table locked, next to the error an empty pool leaves in the log.
- How a design is made, as six questions in order. Six slides then answer them for the Orders shop, one question per slide, and its tables are built up on screen from one slide to the next.
- In Act 1, pictures made of sample rows and timelines: the response times of two endpoints on one scale, four small tables joined by their keys, a normalized table before and after a change, two buyers and the last mug in stock on a timeline, readers queueing behind one long job, sixteen orders read with and without an index, a walk down an index tree, an execution plan written as a table, and the debugging routine as seven steps.
- In Act 2, pictures drawn from the data itself: a release on a timeline, a grid of which database has run which migration, the scaling steps as a staircase, shards as columns that fill, a sorted index and an index of words, a map of meanings, backups and a restore on a timeline. Most have buttons that switch between cases, such as the four ways a release can fail.
- Seven things an Orders shop has to do, each with the kind of database that fits and what to try first in the database already there. Then a realistic growth path: how many stores a system ends up running.
- The standard name of each concept (normalization, optimistic locking, B-tree, execution plan, and so on) above the slide's title, with one line about it in the speaker notes.
- A checkpoint slide at the end of every chapter: what we now know, and the question the next chapter checks. That chapter's first slide shows the same question above its title.

## Folders

| Path | What it is |
|---|---|
| `index.html` | The packed presentation: everything in one file |
| `source/` | The presentation's source: `deck.html`, `css/`, `js/` |
| `source/js/deck/ch0.js` to `ch8.js` | The slides, one file per chapter |
| `source/js/deck/case.js` | Chapters, suspects and the numbers the slides quote |
| `tools/run-sheet.mjs` | Writes `run-sheet.md`, a one-page sheet for the presenter (timeline, live moments, chat votes), from the slides |
| `BW-05-database-design.pdf` | The slides as PDF, one page per slide |
| `BW-05-database-design-all-views.pdf` | The same, with every view of every picture |
| `demo/` | The demo database: SQL Server 2022 in Docker, the seed, and the SQL scripts for SSMS. Start with `demo/README.md` |

## Changing a slide

Slides are plain data in `source/js/deck/ch*.js`. The comment at the top of `source/js/deck/slides.js` lists every field.

The source uses ES modules, so it needs a small web server to run unpacked (opening `source/deck.html` from disk will not work). Any static server will do, for example:

```
npx serve source
```

Then open `/deck.html`. The packed single file is rebuilt from `source/` with the packing script of the tool this was built with; if you only change words, editing a chapter file and repacking is all there is to it.

## Demo scripts

The session has a demo database with SQL scripts for SSMS. A slide that goes with a script names the file and the steps to run. The four planned live moments show it above the title ("Live in SSMS"). Extra scripts, which are run only if there is time or someone asks, are named in small print under the words ("Demo script"). The speaker notes of those slides start with the same line and say what the steps return, and `run-sheet.md` lists all of them.

The demo database and its scripts are in `demo/`. One command starts SQL Server 2022 in Docker and loads five million orders; `demo/README.md` has the steps, the run order of the scripts and the result each one should give. The `sa` password is yours to set: copy `demo/.env.example` to `demo/.env` first.

## Numbers

Page-read counts on the slides were measured on the session's demo database (SQL Server 2022, five million orders). The SQL on the join, NULL, HAVING, subquery, CTE, UNION, view, stored procedure and trigger slides was run on SQL Server 2022, and the rows shown are what came back. The pool size of 100 and the wait of 15 seconds are the .NET defaults; the traffic on that slide is an example, and the slide says so. The case file itself is a made-up story: its response times (2 ms, 40 ms, 9 s) are not measurements. The replica lag is drawn wide so that it can be seen, the staircase of scaling steps shows the order of cost only, and the EF Core log output is what EF Core is expected to print; those slides say so on screen. The weekly backup schedule and the map of meanings are examples. So are the sample rows in Act 1 (six orders, three customers, two products, and the three coupons of the join slide), the execution plan written as a table, and the ten requests on the slide that compares a slow query with blocking. The C# on the slide of six EF Core calls follows the EF Core documentation and was not compiled.
