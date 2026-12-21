# BW-05: Database Design & Data Fundamentals

A presentation that runs in the browser. Session 5 of the Backend Track: from one table to a billion rows, told as one investigation into a slow endpoint.

Open `index.html` in any modern browser. It is one file with nothing to install, so it can also be saved and opened from disk. Fonts load from the network when there is one and fall back to system fonts when there is not.

## Keys

| Key | Does |
|---|---|
| Right arrow, Space, Page Down | Next slide |
| Left arrow, Page Up | Previous slide |
| O | All slides, grouped by chapter |
| N | Speaker notes, with a timer and the chapter's planned end time |
| T | Light or dark |
| F | Full screen |

The strip at the top shows where the session is: finished chapters are ticked, the current one is named, and a click on a number jumps to that chapter. The counter beside it shows how large the Orders table is at that point of the story. Every slide has its own address (`#/12`), so a link can point at one slide.

## What is inside

- Nine chapters, 0 to 8, in two acts. Act 1 asks why a query is slow; Act 2 is about changing, growing and placing data.
- A case file with six suspects. Cards on the suspect board turn as the evidence comes in.
- Pictures that change as you click: a request path, two buyers and the last item in stock, a table and its index, a release pipeline.
- The standard name of each concept (normalization, optimistic locking, B-tree, sargable, and so on) above the slide's title, with one line about it in the speaker notes.
- A checkpoint slide at the end of every chapter: what we now know, and the question the next chapter checks. That chapter's first slide shows the same question above its title.

## Folders

| Path | What it is |
|---|---|
| `index.html` | The packed presentation: everything in one file |
| `source/` | The presentation's source: `deck.html`, `css/`, `js/` |
| `source/js/deck/ch0.js` to `ch8.js` | The slides, one file per chapter |
| `source/js/deck/case.js` | Chapters, suspects and the numbers the slides quote |
| `tools/run-sheet.mjs` | Writes `run-sheet.md`, a one-page sheet for the presenter (timeline, live moments, chat votes), from the slides |

## Changing a slide

Slides are plain data in `source/js/deck/ch*.js`. The comment at the top of `source/js/deck/slides.js` lists every field.

The source uses ES modules, so it needs a small web server to run unpacked (opening `source/deck.html` from disk will not work). Any static server will do, for example:

```
npx serve source
```

Then open `/deck.html`. The packed single file is rebuilt from `source/` with the packing script of the tool this was built with; if you only change words, editing a chapter file and repacking is all there is to it.

## Numbers

Page-read counts on the slides were measured on the session's demo database (SQL Server 2022, five million orders). The case file itself is a made-up story: its response times (2 ms, 40 ms, 9 s) are not measurements. The replica lag is an illustration and the EF Core log output is what EF Core is expected to print; those slides say so on screen.
