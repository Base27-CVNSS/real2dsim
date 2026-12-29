# Design: real2Dsim

How the page looks, and what a new feature has to use so that it still looks like one page. Read this before you add anything to a panel or to the README. `node test/frames.mjs` checks the rules a program can check.

## The look

- An app screen. The dark spruce frame holds the tabs and the console, white sheets are for reading, and sign yellow marks the one thing to press.
- One typeface, IBM Plex Sans, in weights 400 and 600.
- Colours, sizes, spacing and corners are tokens in the first `:root` block of `site/style.css`. Nothing below that block names a colour of its own.

## The order inside a panel

1. What this is: one short sentence, and photos of the parts if there are real ones.
2. What you have: the robot, the ground, the file that is open.
3. The one yellow button, and at most one other button beside or below it.
4. The answer, right under the button that asked for it.
5. What else you can look at or change.
6. What you can take with you: files and code.
7. How it was judged, folded.

A missing item moves to the top, with the field that fixes it right below. When everything is fine, one folded line says so.

## The frames

They are in `site/frame.js`. Give them text and they bring the spacing, the borders and the roles for screen readers.

| Frame | For |
|---|---|
| `part(title, html)` | A part of a panel: a heading and what belongs to it |
| `note(kind, text, loud)` | One message in one colour: `good`, `warn` or `bad`. `loud` is for the answer the visitor waited for |
| `lines(L)` | Findings below each other, each with a tag on the right if it needs one |
| `gear(L)` | Photos of real parts side by side, in the order the signal takes them, each with its name and two or three words |
| `credits(L)` | Whose photos they are, in the last fold of the panel |
| `versus(heads, L)` | The same thing measured two ways. The last column is the one to read |
| `compare(kind, heads, L)` | Parts to choose from, one per row, with what each gives and costs. The row is the button |
| `working(text, share, ids, stop)` | Work that takes a while, with a bar and a way to stop it |

These classes were there before and stay in use: `.go` for the yellow button (`.go.lead` for a wide one), `.row` for buttons beside each other, `.segment` for two to four choices (`.segment.stack` puts longer ones below each other), `.pick` for a long list, `.field` for something to type or choose, `.slide` for a number to drag, `.facts` for a few figures, `.fine` for small print. `fold()` hides what most visitors do not need.

If nothing fits, add a frame to `site/frame.js` and a line to this table. Do not style a single panel.

## Rules

- No box inside a box. A part is set off by the space above its heading.
- No coloured stripe down one side of a message. A tag says it in words.
- A photo or a figure before a sentence. Beside a field stands one short line at most, and anything longer goes into a fold.
- Photos show real parts, under a licence that lets others use them, cut to a square, in `site/pictures/parts/`. Each has one line in `site/parts.js`, which also feeds `credits()`. A part without a line is shown without a picture. Name the author and the licence in `LICENSES.txt` next to the photo and in `LICENSES.md` too. A drawn or generated picture is called an illustration, never a photo.
- A figure appears once in a panel.
- Every text in Vietnamese and in English, through `T(vi, en)`. Write each one for its reader, do not translate word by word.
- Say what is simulated, guessed or never tried on a real robot, next to the result it concerns.
- Each level of the page (Beginner, Intermediate, Engineer) shows more. None of them changes the physics.
- It works at 375 px wide, with a keyboard, and without scrolling sideways.

## The README

- One line in "What you can do" for each feature, two sentences at most. It names the section that has the rest.
- The section says what the feature does, then has a table if there are figures, then what has not been checked.
- `README.md` and `README.vi.md` have the same sections in the same order.
