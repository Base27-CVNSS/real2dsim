# Design: real2Dsim

How the page is laid out, where every feature belongs, and how future additions stay inside one frame so returning users never have to relearn the interface. Read this before adding, moving, or removing any control, panel, modal, or README section. `node test/frames.mjs` enforces every rule a program can check.

## The look

- An app screen. The dark spruce frame holds the top bar and the bottom console, white sheets are for reading, and sign yellow marks the single main action to press.
- One typeface, IBM Plex Sans, in weights 400 and 600.
- Colours, sizes, spacing and corners are tokens in the first `:root` block of `site/style.css`. Nothing below that block names a colour of its own.

## The shell contract (fixed 4-tab frame)

The top bar (`#bar`) has a fixed budget defined in `site/ux_frame.js`. Never add a fifth tab to `<nav>`.

| Zone | Contents | Rules |
|---|---|---|
| Left (`#brand`) | `real2Dsim` brand + prominent Mode Switcher (`#roboconLink` to `robocon.html`, `#mainLink` back to `./`) | Robocon mode stays visible in the top bar across all levels (`1`, `2`, `3`). |
| Center (`<nav>`) | **Exactly 4 main tabs**: `Robot` (`robot`), `Environment` (`env`), `Hardware` (`hardware`, L2+), `Control` (`control`, L3+) | Every tab keeps its own fixed heading in `#title` (`TAB_TITLE()`). Never overwrite a tab title with a robot or ground name. |
| Right (`#barRight`) | Level dropdown (`#level`), Export / Download modal button (`#exportBtn`, L3+), Help & Citations modal button (`#help`), Language switch (`#tongue`) | Level selector is one compact dropdown, never three wide buttons. Citations live inside Help & Citations, never as a top-bar tab. |
| Left drawer (`#panel`) | Fixed `#head` (`#title` + `#close`) + sticky horizontal `#subhead` (`subtabs()`) + scrollable `#body` | Normal width `clamp(23rem, 29vw, 28rem)`. Diagnostics / Block diagram (`body.mapping`) caps at `clamp(24rem, 32vw, 34rem)` so the 3D scene stays open. |
| Stage overlays (`#stage`) | Top-left stack `#stageLeft` (`#setupHud` L2+ above `#eye`), top-right `#air`, bottom-left `#credit` (opens Citations), bottom-center `#preWarn` (critical hardware hazard pill), `#mapGo` | Overlays stay separated without overlap. `#preWarn` jumps directly to the fixing sub-tab. |
| Shared modal (`#modalRoot`) | Export / Download, Help & Citations, Component Photo Card, Bill of Materials (BOM) | Built with `modal()` from `site/frame.js`. Closes on X, backdrop click, or `Esc`. Never pauses or resets the running simulation. |

### Where new features go (adding or removing without breaking layout)

| Feature kind | Where to register it | Files to update |
|---|---|---|
| New robot model, URDF loader, or joint/weight control | Sub-tab under **`Robot`** (`models` \| `mech`) | `site/ux_frame.js`, `site/panels.js` |
| New ground, surface override, terrain physics, weather, or obstacle | Sub-tab under **`Environment`** (`ground` \| `weather` \| `obstacles`) | `site/ux_frame.js`, `site/panels.js` |
| New actuator, battery, regulator, wire, MCU, or sensor | Sub-tab under **`Hardware`** (`motors` \| `power` \| `sense`) + catalog record | `site/supply.js` or `site/panels.js`, `site/component_catalog.js` (auto-wires photo pop-up & BOM), `site/component_photos.js` (whose photo it is, shown by the (i) on the photo), `site/assets/components/README.md` |
| New controller, layer, noise model, or diagnostics view | Sub-tab under **`Control`** (`policy` \| `diag`) | `site/ux_frame.js`, `site/panels.js`, `site/map.js` |
| New file download, Python kit, log, or self-verify export | Section inside **`Export & Download`** modal | `site/panels.js` (`exportHub`), `site/app.js` |
| New data provenance, attribution, or license entry | **`Help & Citations`** modal (`source` sub-tab) | `site/panels.js` (`source`), `LICENSES.md` |
| New pre-run hardware safety hazard | Yellow pill **`#preWarn`** above `#run` | `site/app.js` (`updatePreWarn`) |
| Anything that names a sensor on the robot | Ask `sensing(S)` for the sensors and what becomes of their readings, never `S.sense` alone | `site/sensing.js` |
| New persistent user setting across grounds | Versioned snapshot in **`site/setup_store.js`** (`real2dsim_user_setup_v1`) | `site/setup_store.js` (never mix ephemeral run state) |
| Announcement, weekly ground release, or sponsor banner | Dismissible strip **`#bannerBar`** under `#bar` (collapses to 0px when empty) | `site/data/banners.json` (rendered by `site/banner.js`; never add extra header bars) |

### Level visibility (`level=1 / 2 / 3`)

Each level reveals more controls without ever changing MuJoCo physics:
- **Level 1 (Beginner / Làm quen):** `Robot` (`Models`), `Environment` (`Ground`, `Weather`, `Obstacles`), `Robocon 2027`, `Help`.
- **Level 2 (Intermediate / Tìm hiểu):** adds `Robot` (`Mechanics`), `Hardware` (`Motors`, `Power & Wire`, `Sensors`), Mini Setup HUD (`Save setup`, `Export BOM`, `Reset default`), `Why did it fall?`.
- **Level 3 (Engineer / Kỹ sư):** adds `Control` (`Policy`, `Diagnostics`), `Export / Download` modal, per-joint table, ground surface override, and raw telemetry logs.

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
| `axisMap(id, label, views, heads, L)` | A sensor on the robot: two pictures of where it sits, and for X, Y and Z where the arrow points and what is read along it. The readings change without drawing the panel again |
| `versus(heads, L)` | The same thing measured two ways. The last column is the one to read |
| `compare(kind, heads, L)` | Parts to choose from, one per row, with what each gives and costs. The row is the button |
| `partEye(id, name, label)` | Small photo-preview icon beside any hardware or sensor row; opens the component modal without changing selection |
| `photoInfo(label, html)` | The (i) in the corner of a photo and the pop-up with its source. Every photo we did not take ourselves has one |
| `working(text, share, ids, stop)` | Work that takes a while, with a bar and a way to stop it |
| `subtabs(items, active, label)` | Horizontal sub-tabs under a panel or modal heading to keep the top bar fixed at 4 main tabs |
| `modal(id, title, body, foot, closeLabel, tabs)` | Shared modal sheet for exports, citations, part photos and BOM previews without resetting the simulation |

These classes were there before and stay in use: `.go` for the yellow button (`.go.lead` for a wide one), `.row` for buttons beside each other, `.segment` for two to four choices (`.segment.stack` puts longer ones below each other), `.pick` for a long list, `.field` for something to type or choose, `.slide` for a number to drag, `.facts` for a few figures, `.fine` for small print. `fold()` hides what most visitors do not need.

If nothing fits, add a frame to `site/frame.js` and a line to this table. Do not style a single panel.

## Rules

- No box inside a box. A part is set off by the space above its heading.
- No coloured stripe down one side of a message. A tag says it in words.
- No inline `style="..."` or inline event handlers (`onclick`, `onerror`) in HTML/JS — CSP blocks inline handlers and `test/frames.mjs` rejects inline styles in frame panels.
- A photo or a figure before a sentence. Beside a field stands one short line at most, and anything longer goes into a fold.
- Local photos only (never third-party hotlinks): square part strips live in `site/pictures/parts/` (`site/parts.js`), and 4:3 component pop-up photos live in `site/assets/components/` (`site/component_catalog.js`, manifest in `site/assets/components/README.md`). Missing photos fall back to a placeholder naming the local path. Name the author and licence in `LICENSES.md`. A drawn or generated picture is called an illustration, never a photo.
- A figure appears once in a panel.
- Every text in Vietnamese and in English, through `T(vi, en)` or `data-vi`. Write each one for its reader, do not translate word by word. Run `node test/words.mjs` after every UI edit.
- Say what is simulated, guessed or never tried on a real robot, next to the result it concerns.
- Each level of the page (Beginner, Intermediate, Engineer) shows more. None of them changes the physics.
- It works at 375 px wide, with a keyboard, and without scrolling sideways.

## The README

- One line in "What you can do" for each feature, two sentences at most. It names the section that has the rest.
- The section says what the feature does, then has a table if there are figures, then what has not been checked.
- `README.md` and `README.vi.md` have the same sections in the same order.
