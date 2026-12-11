# sonic-ui

`@xsynaptic/sonic-ui`: native custom elements for audio interfaces. Light DOM, no framework, no runtime dependencies; Astro lives only in `playground/`.

## Where to look

- Vocabulary: `.claude/glossary.md` defines each control, part and value term and the words it replaces; read it before naming anything. Pick the most accurate name for a new thing, even when the glossary already has the word: give the new sense an entry in the form the glossary's opening sets out, and ask when both senses could be meant in one place.
- Reasons: `.claude/reference/controls.md` (gitignored, so it may be absent) records why each control behaves as it does. Read the control's section before changing a gesture, a default or an ARIA choice that looks arbitrary.
- Plans: `.claude/tasks/` (gitignored); each carries a frontmatter `status`, and only `ready` is live work.

## Public repo

Everything tracked is public and stands alone. Name no person and none of our other projects in code, comments, fixtures, docs, changesets or commit messages; describe the situation instead ("a docked player bar with `backdrop-filter`"). Dependencies and file formats are named as they are. The `author` field and the licence are the only exceptions. Gitignored notes under `.claude/` may name anything.

## Public surface

Tokens, hook classes, attributes, events and state names are the API. Renaming one, or nesting a hook class differently, breaks someone's theme; call it out in the changeset.

- Every public name carries the `sonic` prefix, data attributes and the layer included.
- Themes set public tokens only. When a theme needs a hook-class rule, add the missing token instead.
- Geometry is a ratio of the control's size, so a control scales as one piece; the few absolute lengths are deliberate.
- One light: every directional gradient or shadow derives from `--sonic-light-tilt`. What turns with a control or is radially symmetric stays evenly shaded.
- `.` exports the classes with no side effects; registration lives only in `./define` and `./define/<control>`.

## Design rules

- Drawn parts, styles and ARIA stay in the light DOM; the mirror's shadow root is the only one.
- Layout stays inside the control's box; only focus and the readout popover paint past it, and only a target (`--sonic-target-size`, unset by default; a press control's, or a slider's across its breadth) takes presses past it.
- A touch outside the part that owns a gesture still scrolls the page.
- Forced colours: drawn parts opt out and take system colours; the focusable element stays forced so its outline paints.
- CSS is written for the floor (Chrome 111, Safari 16.4, Firefox 128): where an older function, unit or property does the same job, use it. A newer one with no equal goes on `aboveFloor` in `stylelint.config.mjs`, with what an older browser loses.
- A private value that script or a canvas reads is registered with `@property`; a raw token does not resolve there.
- A control uses only the children it documents, and puts its control back when removed.
- A control draws on connect: until then attributes and properties are held as values, and the drawn parts, form value and states are written in the one render `connect` runs.

## Build gotchas

- Material sheets (`styles/material/`) sit in `sonic.material` and control sheets in `sonic.control`. Every control sheet opens with `@layer sonic.material, sonic.control;`, so sheets load in any order.
- Sheets never import each other, because bundlers duplicate a shared import. Only `material.css` and `controls.css` are import lists.
- Two material sheets never set the same private property on the same class. When one needs a say in another's, it sets a property of its own that the other reads (see `--_sonic-glass-own`).
- A control's material sheets are listed in `sheetMaterial` (`playground/src/scripts/solos.ts`) and in the README table; `solo.spec.ts` fails if the list is short, and `playground/test/sheet-material.test.ts` if the two differ.
- `sideEffects` lists `./src/define*`; without it the built `define` entries come out empty.
- `unbundle: true` in `tsdown.config.ts` emits each module once. The module-level `link` in `value-element.ts` and `region.ts`, the tint slot in `wave-tint-slot.ts`, and every `instanceof SonicValueElement` break if two entries each carry a copy.
- Development-only code sits behind `__DEV__`, never `process.env.NODE_ENV`.

## The gate

Run `pnpm fix` after a chunk of work; it autofixes, then runs the rest of `pnpm check`. `check` is green on main, so anything it reports is yours.

Run `pnpm test-e2e` after changing a gesture, a control's naming, or its drawn parts; reach for `pnpm test-e2e-full` when a change is engine-specific.

`pnpm check-perf` runs on pre-push: the `.size-limit.json` budgets and the `@trace` Playwright specs, which assert counts from a Chrome trace, never durations. Raise a budget in the change that grows it.

Library changes get a changeset (`pnpm changeset`). Until 1.0, keep changesets short and grouped. The operator commits the version bump and publishes, through `pnpm release`.

The package README is written for an agent wiring the library into an app. Until 1.0 it holds setup and the contracts every control shares, and nothing about one control. A single control's behaviour, however surprising, goes in the changeset; update the README only when a change adds or breaks a contract that crosses controls, or moves a row of its material table.

## Playground

- `@xsynaptic/sonic-ui/define` gets a `<script>` of its own ahead of the others; within one entry the bundler can hoist a shared chunk past it.
- Spacing belongs to `Section`, `SpecimenGrid` and `Cell`; a specimen sets only a control's size token, plus a panel's padding or a stereo meter pair's gap. A specimen that fits no existing grid size or cell span is a question for the operator.
- A specimen earns its place by showing something no other on its page shows. Captions name a use (Volume, Cutoff), except in the States group that closes a page.
- `/fixtures/` holds only what a test or `scripts/capture.ts` drives.

## Visual checks

When a person needs to judge how something looks, show it to them live in the playground and give them the URL.

To check your own work, take one look at the running dev server in a single browser. Never script batches of screenshots or launch extra engines for a look. When the right appearance can be stated as a fact (a size, a colour, an edge), assert it in an e2e test instead of looking.

## Tests

- A test earns its place by failing on a plausible bug. One that reads back template markup, or restates a constant as a table, fails only when someone edits that line; leave it out.
- Choose inputs that move the arithmetic: `step` other than 1, `min` other than 0.
- Listen for `input` and `change` on a parent, as consumers do; bubbling is API.
- happy-dom has no layout, computed styles, canvas, popover or `ElementInternals`. Test geometry as pure functions and mock `getBoundingClientRect` for pointer maths.
- E2E covers only what needs a real engine: trusted input, computed CSS, focus, forced colours, forms.
- The phone project runs only tests tagged `@mobile`. A new test that depends on touch, viewport width, 3dppx or a pointer that cannot hover must carry the tag; when unsure, tag it.
- `pnpm stryker-file <file>` audits a pure module's tests, property tests above all, when the module is written or reworked. Read the survivors, not the score, and confirm one with `pnpm stryker-confirm <file>:<line>-<line>` before writing a test for it.
