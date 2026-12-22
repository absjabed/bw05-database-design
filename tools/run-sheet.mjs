// Writes the presenter's run sheet (run-sheet.md, beside the packed deck) from
// the deck's own data, so slide numbers, live moments and chat votes are never
// out of step with the slides.
//
//   node tools/run-sheet.mjs

import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

// The deck's modules expect a browser; give them just enough to load.
globalThis.window ??= globalThis;
globalThis.document ??= { documentElement: { dataset: {} }, createElement: () => ({ getContext: () => null }), addEventListener() {} };
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });

const here = dirname(fileURLToPath(import.meta.url));
const { DECK } = await import(pathToFileURL(join(here, '../source/js/deck/slides.js')).href);

const slides = [];
for (const section of DECK.sections) for (const slide of section.slides) slides.push({ n: slides.length + 1, slide, chapter: section.chapter });
const plain = (s) => String(s ?? '').replace(/<[^>]+>/g, '');
const of = (chapter) => slides.filter((s) => s.chapter === chapter);
/** A clock time some minutes later: later('1:16', 10) is '1:26'. */
const later = (clock, minutes) => { const [h, m] = clock.split(':').map(Number); const t = h * 60 + m + minutes; return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const rows = (list, cells) => list.map((s) => `| ${cells(s).join(' | ')} |`).join('\n');

const minutes = (clock) => { const [h, m] = clock.split(':').map(Number); return h * 60 + m; };
const spare = 150 - minutes(DECK.chapters.at(-1).ends);
const live = slides.filter((s) => s.slide.live);
const extras = slides.filter((s) => s.slide.script);
const votes = slides.filter((s) => s.slide.vote);
const skips = slides.filter((s) => s.slide.skip);
const cards = slides.filter((s) => s.slide.board?.fresh);
const terms = slides.filter((s) => s.slide.term);
const views = slides.filter((s) => s.slide.viz?.views);

const md = `# BW-05 run sheet

${slides.length} slides. Hard stop at 2:30 after the start. One break of 10 minutes after chapter 4.
Clock times are minutes after the start: add them to the real start time before the session.

## Timeline

| # | Chapter | Slides | First slide | Must end at | Orders table |
|---|---|---|---|---|---|
${DECK.chapters.map((c) => { const mine = of(c.n); return `| ${c.n} | ${c.title} | ${mine.length} | ${mine[0]?.n ?? ''} | ${c.ends} | ${c.rows || ''} |${c.n === 4 ? `\n| | Break, 10 minutes | | | ${later(c.ends, 10)} | |` : ''}`; }).join('\n')}
| | ${spare > 0 ? `Spare time and questions, ${spare} min` : 'No spare time in the plan: questions come out of chapter time'} | | | 2:30 | |

## What each chapter checks

Shown on the slide that closes the chapter before, and above the title of the chapter's first slide.

| # | Question |
|---|---|
${DECK.chapters.filter((c) => c.question).map((c) => `| ${c.n} | ${c.question} |`).join('\n')}

If a chapter ends late: on the pictures with buttons, show one or two views and move on, and keep the extra demo scripts for the questions at the end.

## Live in SSMS

These are in the planned time. Each of these slides shows the file name above its title.

| Slide | Script | Steps | Slide title |
|---|---|---|---|
${rows(live, (s) => [s.n, `\`${s.slide.live}\``, s.slide.steps || '', plain(s.slide.title)])}

Rule: if a live moment does not work within 30 seconds, go to the next slide, which shows the result.

## Extra scripts, not in the planned time

Run one only if there is time or someone asks to see it. Each of these slides names its script in small print under the words, and the speaker notes repeat this line.

| Slide | Script | Steps | Before, and what to expect | Slide title |
|---|---|---|---|---|
${rows(extras, (s) => [s.n, `\`${s.slide.script}\``, s.slide.steps || '', s.slide.expect || '', plain(s.slide.title)])}

## Chat votes

| Slide | Ask |
|---|---|
${rows(votes, (s) => [s.n, plain(s.slide.vote)])}

## Suspect cards turned

| Slide | Cards face up after it | Slide title |
|---|---|---|
${rows(cards, (s) => [s.n, s.slide.board.turned, plain(s.slide.title)])}

## Skip if late

${skips.length ? `| Slide | Slide title |\n|---|---|\n${rows(skips, (s) => [s.n, plain(s.slide.title)])}` : 'None marked.'}

## Pictures with buttons

These pictures have several views. Click a button above the picture, or press its number (1 for the first button). The slide opens on the view marked with a star.

| Slide | Slide title | Buttons |
|---|---|---|
${rows(views, (s) => [s.n, plain(s.slide.title), s.slide.viz.views.map((v, i) => `${plain(v.label)}${i === (s.slide.viz.at ?? 0) ? ' ★' : ''}`).join(' · ')])}

## Concepts by slide

The standard name shown above the slide's title, and one line to say about it. The same line opens the speaker notes (N).

| Slide | Concept | In one line |
|---|---|---|
${rows(terms, (s) => [s.n, plain(s.slide.term), plain(s.slide.define)])}

## Before the session

- Close programs you do not need: SQL Server takes up to 3 GB of memory beside the video call.
- Start Docker, then the demo database (\`docker compose up -d\` in the demo folder; it is ready in about 15 seconds once seeded). Run \`reset.sql\`.
- SSMS open, connected, two query windows side by side for L2, large font for text and results.
- Share the whole screen, so moving between the deck and SSMS needs no re-share.
- Notifications off. Meet chat and this sheet on a second screen if there is one.
- Open the deck, press F for full screen, N for the notes on the first slide.

## Keys

Right arrow, Space or Page Down: next. Left arrow or Page Up: back. O: all slides. N: speaker notes with a timer and the chapter's end time. T: light or dark. F: full screen. 1 to 9: switch the view of a picture that has buttons above it. Click a number in the strip at the top to jump to a chapter.
`;

const out = join(here, '../run-sheet.md');
writeFileSync(out, md);
console.log(`wrote ${out}  (${slides.length} slides, ${live.length} live, ${votes.length} votes)`);
