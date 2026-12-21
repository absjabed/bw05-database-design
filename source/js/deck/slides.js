// BW-05: Database Design & Data Fundamentals.
//
// The talk is nine chapters. Each chapter is one file (ch0.js … ch8.js) that
// exports a list of sections; the shared cast, numbers and suspects are in
// case.js. This file only puts them in order.
//
// A section:  { chapter, title, createScene?, slides }
//   chapter      0 to 8: which stop of the strip at the top is lit
//   title        the small label above each headline
//   createScene  diagram('…') for a section that keeps one picture on screen
//
// A slide (besides title, text, points, figure, state, kind, eyebrow, byline, notes):
//   code     { text, title?, lang?, hl? } or a list of them: beside the words; under them when there is a picture
//   table    { head?, rows, hl?, note? }
//   viz      { kind, …data, views?, at?, say?, note? }  a picture made from data:
//            bars, columns, lanes (a timeline), cells (a grid), plot, card, sides.
//            See viz.js. `codeFirst: true` puts the slide's code above it.
//   tab      { group, label }  slides of one group list each other above the panel
//   board    { turned, fresh? }          the suspect board
//   map      { done }                    the session map (a checkpoint shows it by itself)
//   kind: 'checkpoint' with know: the last slide of a chapter. It shows the
//         next chapter's question by itself; `next` and `nextLabel` replace it,
//         and `goal` adds a "You leave able to" line
//   term, define   the standard name of the slide's concept, shown above the
//         title, and one line to say about it (speaker notes and run sheet)
//   live     the script to run in SSMS   vote  a question for the Meet chat
//   refs     ['BW-02'] other sessions this slide links to
//   aside    a small line under the words   skip: true  may be dropped when late

import { CHAPTERS, SUSPECTS } from './case.js';
import { ch0 } from './ch0.js';
import { ch1 } from './ch1.js';
import { ch2 } from './ch2.js';
import { ch3 } from './ch3.js';
import { ch4 } from './ch4.js';
import { ch5 } from './ch5.js';
import { ch6 } from './ch6.js';
import { ch7 } from './ch7.js';
import { ch8 } from './ch8.js';

export const DECK = {
  title: 'BW-05 · Database Design & Data Fundamentals',
  chapters: CHAPTERS,
  suspects: SUSPECTS,
  sections: [...ch0, ...ch1, ...ch2, ...ch3, ...ch4, ...ch5, ...ch6, ...ch7, ...ch8],
};
