# @xsynaptic/sonic-ui

## 0.42.0

### Minor Changes

- Breaking: the waveform draws from a `source`, replacing `peaks`, `bands`, `pending` and `requestPeaks`; `formatClock` and `parseClock` move to `./clock`; `button.css` and `dial.css` need more material sheets (see the README table). New: hints, `popovertarget` on the button, `.sonic-well`, `data-sonic-element`, `--sonic-corner-shape`, `zoom-steps` and the strip's `renderReadout`.

## 0.41.0

### Minor Changes

- Renamed skins to themes (`./themes/*.css`, `.sonic-theme-*`), `data-sonic-overlay` to `data-sonic-stacked`, `--sonic-button-overlay-font-ratio` to `--sonic-button-stacked-font-ratio`, `--sonic-focus-outline-offset` to `--sonic-focus-offset` and `--sonic-focus-outline` to `--sonic-focus-width` (a length); removed `--sonic-button-face-radius-ratio`; a reduced-motion reset should spare `[data-sonic-essential-motion]` (the busy spinner).

## 0.40.0

### Minor Changes

- `<sonic-waveform>` and `<sonic-wavestrip>` draw minor and major time ticks once `--sonic-waveform-ticks` or `--sonic-wavestrip-ticks` is `top`, `bottom` or `both`; intervals, colours and lengths come from the `--sonic-*-tick-*` tokens.

## 0.39.0

### Minor Changes

- Adjacent waves take `bands` and tint with `--sonic-waveform-adjacent-tint-palette`.

## 0.38.0

### Minor Changes

- The wave tint moves to `./define/wave-tint`, which `./define` imports.

## 0.37.2

### Patch Changes

- `<sonic-waveform>` keeps its outline across frames; an in-place `peaks` write needs `repaint()` to show.

## 0.37.1

### Patch Changes

- `<sonic-waveform>` builds an adjacent wave's outline only for the part in view.

## 0.37.0

### Minor Changes

- `<sonic-waveform>` draws `previousWave` and `nextWave` either side of its range, inert, styled by `--sonic-waveform-adjacent-base`, `-peaks` and `-opacity`, typed by the exported `AdjacentWave`.

  **Breaking:** a marker outside `min` to `max` is dropped rather than drawn at the bound, in the waveform and the wavestrip.

## 0.36.2

### Patch Changes

- `<sonic-wavestrip>` no longer forces a restyle on every scrub move, and `<sonic-ticker>` no longer forces layout as it connects.

## 0.36.1

### Patch Changes

- Rules that matched through a `:has()` outside their subject no longer make Chrome restyle the whole page on every text change. Under forced colours a lit toggle legend now drops its glow, as an unlit one does.

## 0.36.0

### Minor Changes

- **Breaking:** the numbered tint stops `--sonic-waveform-tint-1` to `-5` and `--sonic-wavestrip-tint-1` to `-5` are replaced by `--sonic-waveform-tint-palette` and `--sonic-wavestrip-tint-palette`, which take a comma-separated list of any number of colours, bass end first.

## 0.35.0

### Minor Changes

- Waveform and wave strip: any stylesheet change now repaints the canvas, such as a theme switched by an attribute on an ancestor, with no call to `repaint()`.

  **Breaking:** the `tint-hue` and `tint-dynamics` attributes and their properties are replaced by `--sonic-waveform-tint-hue`, `--sonic-waveform-tint-dynamics`, `--sonic-wavestrip-tint-hue` and `--sonic-wavestrip-tint-dynamics`, which take the same values.

## 0.34.1

### Patch Changes

- `<sonic-waveform>` and `<sonic-wavestrip>` read new `--sonic-*-tint-1` to `-5` stops after `repaint()` even when the bands or peaks are still loading at the time; before, the old stops held until something else rebuilt the surface, such as a resize.

## 0.34.0

### Minor Changes

- Button: a child marked `data-sonic-overlay` is drawn centered over the icon, sized by `--sonic-button-overlay-font-ratio` (0.15), and takes no padding or width of its own, so a seek icon can carry its seconds.

## 0.33.0

### Minor Changes

- Waveform: new tint and outline tokens, each off by default.

  - `--sonic-waveform-tint-smoothing` also takes a wide and a close time (`2s 45ms`), met on a log scale between `zoom-min` and `zoom-max`.
  - `--sonic-waveform-tint-onset-edge` (0 to 1) stops the hue's window at a hit; with a pair of smoothing times it fades in from off at `zoom-min`.
  - `--sonic-waveform-tint-hardness` (0 to 1) narrows the blend between tint columns; at 1 there is none.
  - `--sonic-waveform-outline-curve: 1` curves the outline through the midpoints between buckets, so a lone peak draws lower.
  - `--sonic-waveform-peaks-spread` (a time) folds the peaks within that time either side into each bucket, in whole buckets, so a spread shorter than a bucket does nothing when zoomed out.
  - `tint-hue="centroid"`, on the wave strip too, weighs every band against its median, the middle ones included.
  - A hue with `tint-dynamics="energy"` and no `rms` keeps its hue instead of drawing untinted.

  Changed: with a hue, the brightness from `tint-dynamics` averages over the hue's smoothing window, so at the default 60 ms an onset spreads across its neighbouring band frames and reads dimmer.

## 0.32.1

### Patch Changes

- Waveform and wave strip: marker layout settles in a microtask after a `markers` write, batched across controls, so read marker parts or call `markersFromPoint` after an await.

## 0.32.0

### Minor Changes

- Waveform: `wheel-zoom` lets a plain wheel zoom a `zoomable` waveform.

## 0.31.0

### Minor Changes

- Waveform and wave strip: `tint-hue` and `tint-dynamics` colour the wave from a palette set with `--sonic-waveform-tint-1` to `-5` (`--sonic-wavestrip-tint-*` on the strip). The readings take their references from `WaveformBands.medians` and `WaveformPeaks.rmsRange`, or from the strip's new `bands` and `peaksRange`.

  Breaking: the band colour and mix tokens (`--sonic-waveform-band-*` and `--sonic-waveform-peaks-band-*`) are removed, and bands alone no longer tint a waveform.

## 0.30.0

### Minor Changes

- Waveform: send RMS with the peaks (`WaveformPeaks.rms`, linear, one value per pair) and the waveform draws it as a body inside them. `--sonic-waveform-base` colours the body and `--sonic-waveform-peaks` the area around it; both should be opaque. Each band tint token has a `peaks-` twin for that area which falls back to it, except `--sonic-waveform-peaks-band-amount`, which defaults to 0.5. Like a band colour, `--sonic-waveform-peaks-band-N` needs `repaint()` after a change.

  Breaking: `--sonic-waveform-band-opacity` is renamed `--sonic-waveform-band-amount`. Dimmed and disabled waveforms no longer scale the tint; they default both band amounts to 0, and a token you set applies in every state.

## 0.29.2

### Patch Changes

- The arrows on a switch or toggle with labelled positions wrap from one end to the other, as in a radio group, except onto a momentary end; presses and drags still stop at the ends.

## 0.29.1

### Patch Changes

- - A value control's and the XY pad's `input` and `change` are an exported `SonicValueEvent`, whose `reason` says what moved the value: `drag`, `tap`, `arrow`, `key`, `entry`, `reset` or `spring`.
  - `<sonic-meter taper="iec">` spreads decibels by IEC 60268-18's deflection, and its zones follow.
  - A double press or a reset press on an envelope's curve handle resets its curve dial.
  - Envelope curves are drawn closer to their true shape.
- A control removed and put back in one task (a persisting router without `moveBefore`) lets go of a held gesture a microtask later: a drag, an arrow or momentary hold, a region drag or key scrub, or a pressed option ends as it would on a lost capture, with its `change`. Until now the gesture stayed held until the next press, and a later pointer move could still drive it.
- - A key on a slider or wave strip hides its hover readout until the pointer next moves, as typing hides a tooltip; the hover no longer returns under a still pointer when a key reveal lapses. A region's key on the strip now shows the strip's `preview` under a resting mouse.
  - A zero-length `<sonic-region>` takes a press across the bracket it draws, which is two line widths wide; before, only one sub-pixel point picked it up.

## 0.29.0

### Minor Changes

- Keyboard: `<sonic-keyboard>` (`./define/keyboard`, `keyboard.css` on `material/core.css` and `material/cap.css`) draws whole octaves from `octave` (default 4) for `octaves` (default 2).

  - Pointer, touch, or held Space or Enter fires `sonic-noteon` and `sonic-noteoff` with the MIDI note in `detail.note`; both bubble and are composed. A click with no pointer or key behind it plays a short note. A removed keyboard fires its offs on itself.
  - `held` draws notes down silently; `highlighted` and `accented` mark keys with a dot, and an accented key is highlighted too. All three take lists of MIDI notes.
  - `formatNote` names the keys; `formatSpokenNote(note, mark)` overrides the spoken name only.
  - Hooks: `.sonic-keyboard`, `.sonic-keyboard-octave`, `.sonic-keyboard-key`, `.sonic-keyboard-cap`, with `data-sonic-note`, `data-sonic-key`, `data-sonic-pressed`, `data-sonic-highlighted`, `data-sonic-accented` and `data-sonic-label` on each key.
  - Tokens: `--sonic-keyboard-size`, `-white`, `-black`, and the ratios `white-width`, `black-length`, `black-width`, `gap`, `radius`, `front`, `press` and `dot`.

- Number box: `arrows` draws `.sonic-number-decrement` and `.sonic-number-increment` at the ends of the box. A press steps as the arrow keys do; held, an arrow repeats and speeds up (never over `positions`), stops at a bound, reports `input` per step and one `change` on release, and carries `data-sonic-pressed`. The arrows take room from the digits, so a box with units may want a wider `--sonic-number-aspect-ratio`.

### Patch Changes

- Drawn lines floor at one device pixel and land on whole device pixels, at each Windows scale (1.25 to 2.5dppx) as well as 1, 2 and 3dppx, so scale ticks, notches and the slider's modulation tick no longer smear, vary in width or drop out on a small control. A slider's scale tick sits on a whole pixel instead of straddling two. Lines that floored at `1px` now floor at one device pixel, so on a small control they draw thinner above 1dppx.
- `--sonic-disabled-opacity` defaults to 0.5, so disabled controls dim under every skin.
- An endless dial snaps a dragged or written value to the nearest step again: with a whole-number step such as 2 or 90, or a step such as 0.2, a value past the step's places could land on the farther step (`0.7` on `0` to `10` in steps of 2 went to `2`), and near the seam of a step that does not divide the range, the last step could win over `min` round the turn. A scale mark or modulation reach between steps is placed where it is, not rounded to the step.

  Envelope: a source attribute such as `release` written while the envelope is moved by a persisting router (removed and put back in one task) now binds once it is back, and no longer warns that the source is missing.

  A lit legend on a toggle or segmented control keeps its hue in Chromium 158, which drops it converting an oklab colour to oklch.

- The drawn controls set `direction: ltr`, so a right-to-left page no longer half-mirrors them (a toggle's cap resting over the wrong position, slider ticks parting from their labels), and the README's "no control mirrors" holds.

  Number box: a value too wide for the box ends in an ellipsis instead of being cut mid-glyph.

- On a log or `midpoint` taper, the arrow keys step between fixed stops a hundredth of the travel apart, so Right then Left comes back where it started; a page key is ten arrow presses.

## 0.28.2

### Patch Changes

- An endless dial now spaces its `positions` evenly round the turn and wraps from the last to the first, and an endless value that rounds onto `max` wraps to `min`. The waveform and wavestrip ignore a typed time that isn't in clock form, such as `1:75` or `1e2`.
- In development, a warning now flags a second copy of the package defining a tag that's already registered.

## 0.28.1

### Patch Changes

- Ticker: setting `text` to the text it already shows no longer sends the tape back to the start, and `disabled` now holds the ticker at rest with no scrolling and no drag.

## 0.28.0

### Minor Changes

- `--sonic-gloss` scales a cap's sheen apart from `--sonic-relief`: 0 is matte, 1 the default. A slider cap has no sheen until the token is set, so there `1` is not the same as unset.
- - `<sonic-ticker>`: one line of content that scrolls there and back when it does not fit its box, registered by `./define/ticker` with `ticker.css`, which needs no material sheet. It stands still with an ellipsis under reduced motion, and pauses under a mouse, while a link round it has keyboard focus, off screen, and while `paused` is set. A drag along the line moves the tape; with `cancellable` a drag that strays past `--sonic-cancel-zone`, shared with the wave strip, puts it back. `text` replaces the content. A link among the children is copied and still navigates.
  - Ticker surface: tokens `--sonic-ticker-rate` (a length a second, `40px`), `--sonic-ticker-hold` (`2s`) and `--sonic-ticker-fade` (`0.75rem`); hook classes `.sonic-ticker` and `.sonic-ticker-tape`; states `data-sonic-overflowing`, `data-sonic-dragging`, `data-sonic-cancelling` and `data-sonic-paused`, and `data-sonic-clipped` naming each end with content past it.

### Patch Changes

- Switch and toggle: the bat and the cap land with a small overshoot, and the switch's flip takes 120ms, up from 90ms.
- Split: a move the siblings cannot absorb on their own steps is turned back, so the total holds across mixed step grids.

## 0.27.0

### Minor Changes

- - Envelope: a handle drag reports its reveal as the other controls with a readout do, with `data-sonic-revealed` on `.sonic-envelope`, a bubbling `sonic-reveal` event and a read-only `revealed` property.
  - The `FieldAxis` and `SplitMode` types are exported.

## 0.26.0

### Minor Changes

- - Breaking: a state is an attribute on the control's drawn part, `data-sonic-<state>`, and no longer a custom state on the host. `sonic-slider:state(dragging) > .sonic-slider` becomes `.sonic-slider[data-sonic-dragging]`; a region's is on its `.sonic-region`. Every look that follows a state now draws at the browser floor, a meter's ladder included.
  - Breaking: the mark on a button, an option or a toggle position held down by a key or a pointer is `data-sonic-active`, renamed from `data-sonic-pressed`, which on `.sonic-button` is now the `pressed` state.
  - Wave controls and the spectrum: a canvas that parses no `color-mix()` is handed a colour it does take, so in an older Chrome the wave strip's unplayed bars no longer paint black and the waveform's edge shade no longer throws.
  - Region: `tabindex="-1"` on `<sonic-region>` takes its part out of the tab order, as on a value control.

### Patch Changes

- - Value controls: the spoken formatter runs only when the spoken value or the formatter changes, and a wave strip with no `<sonic-region>` no longer calls it twice per write. A changed `lang` is heard at the next spoken value.
  - Older browsers: a closed readout stays out of the layout without the popover API, snapped edges fall back to a hairline without `round()`, and three rules no longer drop where `:state()` is missing.

## 0.25.1

### Patch Changes

- `formatClock` writes a time that is not finite (a duration not yet known, a live stream's) as an empty string, where it wrote `NaN:NaN`.

## 0.25.0

### Minor Changes

- - `<sonic-region>`: an editable region, a child of a wave strip, drawn as a bracket and registered by `./define/region` with `region.css`. A drag of its body or a key moves it and keeps its length. It has `start`, `end`, `kind`, `name` (submitting `name.start` and `name.end`) and `disabled`, speaks its start, carries `:state(dragging)`, and fires `input` and `change`, which bubble through the strip.
  - Region surface: tokens `--sonic-region-bracket`, `--sonic-region-fill`, `--sonic-region-bracket-width` and `--sonic-region-bracket-radius`; hook classes `.sonic-wavestrip-regions`, `.sonic-region` and `.sonic-region-bracket`; `data-sonic-clipped` on a region written past a bound.
  - Wave strip: `formatSpokenRegion(start, end)` words what a region speaks, and `preview` draws a time as a scrub's edge without scrubbing to it.
  - Wave strip and waveform: `valueFromPoint(clientX, clientY)` is the inverse of `clientXOf`.
  - Wave strip, breaking: the slider role, the tab stop and the focus glow are on `.sonic-wavestrip-canvas`, so `.sonic-wavestrip:focus-visible` no longer matches (`:focus-within` does).
- - XY pad and envelope: the arcs round a held puck or handle are the reticle. Breaking: `.sonic-xy-bracket` is `.sonic-xy-reticle`, `.sonic-envelope-bracket` is `.sonic-envelope-reticle`, and `material/bracket.css` is `material/reticle.css`.
- - Waveform: `clientXOf(seconds)` is the viewport x where a time was last drawn, as on the wave strip, so a layer over the wave follows a paged window and a drag. The x is not clamped to the window.
  - Wave strip and waveform: `markersFromPoint(clientX, clientY)` lists the markers at a point, nearest first.
  - Wave strip: `renderMarker(marker, element)` draws a point marker; the element lasts until the next `markers` or `renderMarker` write.
  - Waveform: a marker outside the bounds paints its line at the bound.
  - Wave strip: `--sonic-wave` is renamed `--sonic-unplayed`, beside `--sonic-buffered` and `--sonic-scrub`. Breaking for a skin or host that sets it.

### Patch Changes

- Older browsers, down to Chrome 111, Safari 16.4 and Firefox 128: the built sheets carry vendor prefixes (`-webkit-mask`, `-webkit-user-select`), shading no longer needs relative colour, a dial's scale and the XY pad's lines no longer need the `cap` unit or `sign()`, and typed entry stays shut without the popover API. With no skin, glass follows `Canvas`: an off-white in light, the engine's dark canvas in dark.

## 0.24.1

### Patch Changes

- Older browsers: controls connect without custom states or `Intl.DurationFormat`, a `<label>` without an id is given one where `ariaLabelledByElements` is missing, the readout and typed entry stay shut without anchor positioning, and the shipped sheets no longer use CSS nesting or `sign()`.

## 0.24.0

### Minor Changes

- Waveform: three number tokens shape the band mix, each watched, so a change repaints with no `repaint()`. Unset, the tint is unchanged.

  - `--sonic-waveform-band-normalize`, 0 to 1 (default 1): at 0 the mix is the weighted average of the band colours and stays inside the palette
  - `--sonic-waveform-band-contrast` (default 1): the exponent on each band's weight
  - `--sonic-waveform-band-tilt` (default 0): decibels of gain per band above the lowest

## 0.23.0

### Minor Changes

- - Waveform: `bands` (`WaveformBands`) tints the wave from levels per frequency band, coloured by `--sonic-waveform-band-1` upward and scaled by `--sonic-waveform-band-opacity`. Call `repaint()` after changing a band token.
  - Breaking: `--sonic-waveform-edge` is replaced by `--sonic-waveform-edge-shade`, 0 to 1, how far the wave's edges mix towards `--sonic-shade`. Unset, the wave is flat; the skins with relief set 0.55.

## 0.22.0

### Minor Changes

- - `--sonic-entry-selection` colours the selected text of a typed entry, which opens with its value selected. Unset, it stays the control's lit colour.
  - `--sonic-slider-groove-hover-delay` is how long a slider's groove waits under a pointer before it thickens to `--sonic-slider-groove-hover-ratio`. A press or a keyboard focus thickens it at once and leaving thins it at once. Unset, there is no wait.
  - `--sonic-readout-depth` scales a readout's cast shadow, inner shine and lighter center from 0 to 1. Unset, it follows the relief.
  - Behaviour change: a readout no longer takes `--sonic-glass-depth` from a screen around it. Inside a screen flattened with `--sonic-glass-depth: 0` its center follows the relief again, as its shadow always did; set `--sonic-readout-depth: 0` to flatten it.

## 0.21.0

### Minor Changes

- - Breaking: the number box is plain: its digits alone in the text colour, with no glass, edge or corner. Wrap it in `.sonic-screen` for the box (`--sonic-screen-size` set to the number's size and `--sonic-screen-inset-ratio: 0` gives the old one). `--sonic-number-radius-ratio` and `--sonic-number-inset-ratio` are removed, `--sonic-radius` and the glass tokens no longer reach it, and `number.css` needs only the core, cap and value material sheets.
  - With no skin a meter no longer draws a near-black bar: its bed is clear and its unlit segments are a faint tint of the text colour, like the LED. Skins are unchanged.
  - A screen now shrinks in a flex row; give one that holds a text readout a `min-inline-size`.
  - A button sets `user-select: none`, as every other control does, so a text legend no longer selects under a long press on touch.
  - A held XY puck stays solid, as a held envelope handle does; the hold shows as the glow, or as the bracket on a skin with no relief. It no longer turns hollow.
  - `--sonic-focus-radius` rounds the focus outline and glow of the plain boxes (number box, waveform, wave strip), which have no corner of their own. Unset, they stay square.
- - With no skin, every unlit part follows the text colour at 30%, as the LED and the meter did: a dial's ring, a slider's groove, the ring, the pad's lines, the wave strip. Glass, a disabled envelope handle and a disabled puck stay solid. Skins are unchanged.
  - Tokens: `--sonic-touch-action` reaches the dial and the number box, so one set on a wrapper for a slider now reaches dials inside it. `--sonic-radius` reaches every readout; `--sonic-readout-radius-ratio` is new and wins when set. `--sonic-focus-radius` also rounds the focus of a slider and a switch position.
  - Focus: a visible `--sonic-focus-outline` is drawn on the cap of a button, a segmented option and a dial, where the cap covered it.
  - Waveform: a repeating key scrubs, as on the wave strip: `input` on each repeat and one `change` on keyup.
  - Split: `disabled` freezes the members against gestures; a written `value` still lands.
  - XY pad: `double-press="reset"` (default `none`), `:state(revealed)`, `dragging` and `revealed` getters, and `sonic-reveal`. A form reset during a drag is dropped.
  - Toggle: a press that slides a few pixels is still a press. A coloured lit toggle takes system colours in forced colours.
  - Button and switch: a key prevented in a capture listener no longer holds a momentary button, a bat press let go off the switch is cancelled, and an LED in a disabled latched button or option dims where it stayed lit.
  - Screen: its text can be selected (a screen that is itself a button sets its own `user-select`), and its `--sonic-glass-depth` no longer flattens the well of a button inside it.
  - The keycap sheen follows `--sonic-light-tilt`.

## 0.20.0

### Minor Changes

- - Breaking: the wave strip, waveform, spectrum, envelope and XY pad draw no glass. Each is plain, in the text colour around it, with no fill, edge or corner. For the encased look wrap one in `<div class="sonic-screen">`, whose padding is the inset.
  - Breaking: `.sonic-screen` is sized like a `div`. It fills a block, hugs in a flex row and is never shorter than `--sonic-screen-size`; `--sonic-screen-aspect-ratio` is removed, so a text readout sets its own width. A control with `fill` needs the screen given a height.
  - Removed tokens: `--sonic-wavestrip-inset-ratio`, `--sonic-waveform-inset-ratio`, `--sonic-spectrum-inset-ratio`, `--sonic-xy-inset-ratio`, and the `-radius-ratio` of the wave strip, waveform, spectrum, envelope and XY pad. `--sonic-radius` no longer reaches those five, and `--sonic-glass` with its depth, texture, edge, text and font reaches only the screen, the number box and the readouts. The four relief skins drop their wave strip inset.
  - New token: `--sonic-wavestrip-marker-edge` colours the ring round a marker, which is clear when unset. A held puck and the gap in its focus ring are clear too, and the pad's lines stop at the puck. A held or disabled envelope handle is filled in its ring's colour.
  - A plain control takes its colour from `color`, where it took `--sonic-glass-text`, and its canvas repaints when `color` changes. It ignores `--sonic-ink`, as before.
  - With no token set: the XY pad and the spectrum lose their default insets (0.04 and 0.06), a wave strip's regions stop at the wave's height, and a screen's well takes the full depth where the waveform's took 0.6.
  - `spectrum.css` needs only `material/core.css`; the envelope, waveform, wave strip and XY pad sheets no longer need `pane` or `well`. Importing sheets one by one, the glass comes back with `screen.css` and `material/glass.css`, `pane.css` and `well.css`.

### Patch Changes

- - Development warnings name a control's own sheet and `material/core.css` when missing, and no longer any other material sheet; the README table lists what each sheet needs.

## 0.19.0

### Minor Changes

- - Shared tokens, each unset or at today's value: `--sonic-press-duration` (60ms) and `--sonic-fade-duration` (120ms) time a cap's press and every fade; `--sonic-shade` (black) and `--sonic-shine` (white) are the poles the light mixes a surface towards.
  - `--sonic-legend-font-size` sets the text of a button, a segmented option, a switch and a toggle. `--sonic-radius` sets the outer corner of a button, a segmented control, a number box, a screen, a slider's cap, a wave strip, a waveform, a spectrum, an envelope and an XY pad. A control's own `-font-ratio` or `-radius-ratio` still wins, and under the shared radius a button's face follows its corner.
  - Waveform and wave strip: the inset ratio now defaults to 0, so the wave fills its glass; set `--sonic-waveform-inset-ratio: 0.06` or `--sonic-wavestrip-inset-ratio: 0.1` for the inset each had. The slate, amber, ivory and lime skins keep the wave strip's 0.1, which holds its markers clear of the well's shadow.
  - Spectrum and wave strip: the canvas is rounded to the glass, so a large radius no longer leaves corners poking out.
  - A cast shadow or highlight now computes to `color(srgb …)` where it was `rgba()`; nothing drawn changes.
  - In development a control warns about a box property on its host, a padding zeroed by an unlayered rule, and a missing `material/scale.css` or `material/bracket.css`. The README has the recipe for layering a reset.
- - A waveform or a wave strip now shows, reads and speaks a clock when no formatter is set: `1:23` in the readout and the typed entry, and a duration in the nearest `lang` for assistive technology. Setting `formatValue`, `parseValue` or `formatSpokenValue` replaces that part.
  - `formatClock` and `parseClock` are exported, so your own time text can match. A negative time is written with `−` (U+2212), not the ASCII hyphen; `parseClock` reads either.
  - `fullScale` is optional on `peaks` and follows the array when unset.
  - `./dat` is removed. Pass `peaks` as `{ pairsPerSecond, samples }`, where the first is a header's `sampleRate / samplesPerPixel`.

## 0.18.0

### Minor Changes

- - Button: an icon keeps its `viewBox` proportions at `--sonic-button-icon-ratio` of the button's height, and the button widens to fit it, never under `--sonic-button-aspect-ratio`; at 0 the button is as wide as its icon. Breaking for an icon wider than it is tall, which was shrunk into a square.
  - Waveform: a dimmed marker's label dims by opacity, so `renderLabel` children with their own colour dim too, as does the label's scrim. Drop any rule that dimmed them by hand.

### Patch Changes

- Internals restructured into smaller modules; no change to the public surface.
- Switch and toggle internals restructured around position indices; no change to the public surface.
- The types say the unit or the contract on the properties whose type alone does not, such as a meter's `level` and a waveform's `zoom`.

## 0.17.0

### Minor Changes

- - Waveform: `renderLabel(marker, element)` draws a marker's label in place of its text. A marker keeps a consumer's own keys for it to draw from.
  - Waveform: `--sonic-waveform-label-fade-start` (0) and `--sonic-waveform-label-fade-end` (1) replace `--sonic-waveform-label-fade-ratio`. They place the parked label's fade between the next marker crossing the playhead, 0, and its label reaching the park, 1; equal values give no fade. By default the label now holds until the crossing and is gone as the next one lands.

## 0.16.0

### Minor Changes

- - Button: a text legend widens the button to fit, never under `--sonic-button-aspect-ratio`. `--sonic-button-font-ratio` (0.34) and `--sonic-button-padding-ratio` (0.25) size it, replacing a font size set on the host, and it takes an icon's engraving and lit glow.
  - Segmented: `--sonic-segmented-padding-ratio` (0.25) sets an option's inline padding.
- - Button and segmented: `--sonic-button-latched-scale` and `--sonic-segmented-latched-scale` scale a cap that stays down; unset, the press scale. A press still dips.
  - Focus: `--sonic-focus-glow` scales the glow, 0 to 1; `--sonic-focus-outline` and `--sonic-focus-outline-offset` draw an outline on keyboard focus.
  - Disabled: `--sonic-disabled-opacity` fades a disabled control.

## 0.15.0

### Minor Changes

- - Slider: `--sonic-target-size` now extends a slider's target across its breadth, so a page that already sets it gives its sliders more reach.
  - Value controls: `entry="none"` turns typed entry off. With `spoken-step`, `formatSpokenValue` receives the rounded value that `aria-valuenow` carries.
  - Button: a button with `expanded="true"` is drawn as a pressed one. `--sonic-ink-disabled` colours a disabled control's legend, label, digits and indicator.
  - Waveform: a trackpad pinch in Safari zooms a `zoomable` waveform.

## 0.14.0

### Minor Changes

- Slider: three tokens for a capless progress strip. `--sonic-slider-groove-radius-ratio` rounds the groove's ends as a ratio of its thickness (0.5 by default; at 0 a capless groove is exactly the control's length and its fills stop at their proportions of it). `--sonic-slider-groove-anchor` places the groove across the breadth, 0 at the start, 0.5 by default, 1 at the end, so a thickening groove grows one way. `--sonic-slider-indicator` colours the indicator line apart from the ink.

## 0.13.0

### Minor Changes

- The material is split into sheets under `material/*.css`, so you can load only what your controls need; the README lists them. `material.css` and `controls.css` work as before, and sheets now load in any order.

  New public surface: the material sheets, and the sublayers `sonic.material` and `sonic.control`. A rule written directly in `@layer sonic` now always wins over the control sheets.

- Waveform: `zoomable` opts in to zoom by ctrl or cmd wheel, two-finger pinch and the `+` and `-` keys, between `zoom-min` and `zoom-max` (20 and 280 by default). `sonic-zoom` fires for a gesture and never for a write to `zoom`. A second finger ends a scrub without a seek. Without `zoomable` nothing changes.

## 0.12.0

### Minor Changes

- Wave controls: `requestPeaks` may return one promise or an iterable of them, each repainting once however often it is returned, and its `PeaksRequest` type is exported. A write to `pending` or `peaks` inside the call no longer asks again for the same window, and `pending` ignores an unchanged list. The waveform now asks when its window moves, its data is written or a promise settles, not on every repaint. `<sonic-wavestrip>` gains `clientXOf(value)`, the viewport x where a value sits.

## 0.11.0

### Minor Changes

- - Breaking: lit colours take status names. `data-sonic-lit` values `alt`, `hot`, `clip` and `dim` are now `ok`, `warning`, `danger` and `idle`; `--sonic-lit-alt`, `--sonic-hot` and `--sonic-clip` are now `--sonic-lit-ok`, `--sonic-lit-warning` and `--sonic-lit-danger`. A meter's and a spectrum's hot and clip zones keep their names and draw in the warning and danger colours.
  - Toggle: new `<sonic-toggle>`, a round cap sliding in a well, two or three positions or on/off, with lit, momentary and disabled positions and an optional LED or icon on the cap.
  - Segmented control and switch: `data-sonic-disabled` on a position child disables that one position; arrows skip it, a press and the bat pass it by. A disabled switch position's label is drawn faint, which also dims the labels of a wholly disabled switch.
  - Switch: a press on the rest label of a two-position switch holds its momentary position instead of latching it.
  - Button and segmented control: a held Space shows the press in Firefox. `data-sonic-pressed` marks a part held by a key as well as by a pointer.
  - Segmented control: on a skin whose ink is dark the chosen legend is drawn in the ink, so it reads on a light cap; the lit well still marks the choice.

## 0.10.4

### Patch Changes

- - Value controls: `dragging`, `revealed` and `cancelling` read the states of the same names as properties, so script need not match `:state()`.
  - Waveform: every promise `requestPeaks` returns repaints as it settles, not only the latest; connecting no longer throws where `document.fonts` is missing.
  - Wave strip: `--sonic-wavestrip-groove-size`, a length, overrides `--sonic-wavestrip-groove-ratio` so the empty groove keeps its thickness on a `fill` strip.
  - Waveform: `--sonic-waveform-label-font-size`, a length, overrides `--sonic-waveform-label-font-ratio`; `--sonic-waveform-label-line-height` sets the label's line height.
  - Wave strip: the marker band holds one part per marker in the order `markers` reads back; the README now lists what the wave controls make public.

## 0.10.3

### Patch Changes

- - Value controls: a release outside the control fires no `sonic-hover`, and `pointerType` holds through the `change` of a release, a tap or a reset press.
  - XY pad: `:state(dragging)` is set before a press's first `input`.
  - XY pad and envelope: `pointerType`, as on value controls.

## 0.10.2

### Patch Changes

- - Wave strip: a drag held past the cancel zone stays at its start again; 0.10.1 let it seek.
  - Value controls: `pointerType` is set by a press's first `input`, and `hoverValue` returns under a still mouse when a key reveal lapses.
  - Wave strip: marker dots are in the DOM in ascending `start` order, regions apart.
  - `CHANGELOG.md` ships in the package, and `sonic-hover`, `sonic-reveal` and `sonic-marker` are typed on `addEventListener`.

## 0.10.1

### Patch Changes

- Value controls: `hoverValue` returns on release, `:state(revealed)` covers a key reveal, and `dragging` and `revealed` are set before the `input` they describe.

## 0.10.0

### Minor Changes

- - Value controls: `formatEntry`, a function, sets the text the entry opens with, so a unit can stay out of what is typed.
  - Switch: the shaft stays planted at the bushing while the bat is thrown, and a disabled switch is one opaque colour.
  - Wave strip: a marker's dot is opaque.
  - Relief skins: a softer glow on lit caps, legends, LEDs and a held XY puck; a shallower well on the waveform's glass.
  - Edges: rims, outlines and hairlines snap to the device pixel grid, so an edge keeps one weight around a control at any size.
- - Glass: `--sonic-glass-edge-width`, a length, sets the edge's width on every glass part; at 0 a flat control's canvas is its own box. Forced colours keep a 1px edge. `--sonic-readout-edge` and `--sonic-readout-edge-width` set a readout's edge apart from its control's.
  - Value controls: `hoverValue` and a `sonic-hover` event report the value under a hovering mouse on the wave strip and a `scrub` slider, with or without `readout`; a marker's start over its dot, `undefined` when nothing is hovered.
  - Wave strip: `--sonic-wavestrip-marker-edge-width` and `--sonic-wavestrip-region-edge-width`, lengths, hold a dot's edge (and so the lane step) and a region's lines still on a `fill` strip.
  - Waveform: `--sonic-waveform-scrim`, a background across the wave under the labels, on the new hook class `sonic-waveform-scrim`; `--sonic-waveform-label-inset-block`, a length, sets a label's block inset.
  - Spectrum: `fill`, as on the wave controls.

## 0.9.0

### Minor Changes

- - Waveform: `currentMarker` and `sonic-marker` follow `value` and `markers` while the waveform is out of view or has not yet painted.
  - Waveform: `--sonic-waveform-label-inset-inline`, a length (so it can hold `env(safe-area-inset-left)`), sets how far from the wave's edge a label parks. Unset, it follows `--sonic-waveform-label-inset-ratio` as before, which still sets the label's block inset and its gap from its marker's line.
  - Wave strip: `--sonic-wavestrip-marker-size`, a length, overrides `--sonic-wavestrip-marker-ratio` so dots keep one size on a `fill` strip; lanes and the snap reach follow it.
  - Value controls: `double-press="none"` makes a double press do nothing (Enter still opens the entry), and `--sonic-reveal-delay` sets how long a still press waits before the reveal (250ms by default).

## 0.8.1

### Patch Changes

- `--sonic-meter-length` takes a percentage, as the other length tokens do; `.sonic-meter` is now a size container.

## 0.8.0

### Minor Changes

- - Waveform: tokens for the playhead, grid, ends, placeholder, ghost and labels; `reduced-motion="scroll"`, `pending-delay`, and a `requestPeaks` that may return a promise.
  - Wave controls: `fill`, `currentMarker` with a `sonic-marker` event, a plain groove on an empty wave strip, and a strip readout that stays inside the strip.
  - Value controls: `:state(revealed)` with a `sonic-reveal` event, `:state(cancelling)`, `pointerType`, `spoken-step`, `--sonic-touch-action` and `--sonic-readout-text`; an empty `formatValue` string hides the readout.
  - Slider: `scrub` and `--sonic-slider-groove-hover-ratio`. Button: `expanded`, `controls`, `popup`, `legend` and `--sonic-button-busy-delay`.
  - `WaveMarker` and `TimeRegions` are exported.

## 0.7.0

### Minor Changes

- - `<sonic-spectrum>` draws level against log frequency on glass: set `analyser` to an `AnalyserNode`, or `push()` a frame of decibels per bin. `peak` and `resetPeak()` report the loudest bin.
  - New tokens: `--sonic-spectrum-size`, `--sonic-spectrum-length`, `--sonic-spectrum-inset-ratio`, `--sonic-spectrum-radius-ratio`, `--sonic-spectrum-hot-from` and `--sonic-spectrum-clip-from`. New hook classes: `sonic-spectrum` and `sonic-spectrum-canvas`.

## 0.6.1

### Patch Changes

- - `--sonic-scale` colours a scale's ticks, and `--sonic-panel-text` the text on a panel.
  - The number box, waveform, wavestrip and XY pad draw in `--sonic-glass-text`, no longer `--sonic-ink`.
  - `--sonic-well` also colours the switch's bushing.
  - The glass warp is gone, and glass with no depth is one flat colour.
  - The held bracket moves to the hook classes `sonic-xy-bracket` and `sonic-envelope-bracket`.
- - A readout stays on one line, and `--sonic-readout-glass` colours it.
  - `buffered` is on the slider and the wave strip only.
  - `tabindex="-1"` on a value control's host removes its tab stop.
- - A bare button with no legend draws a faint edge in the text colour; `--sonic-cap-edge: transparent` removes it.
  - A bare unlit LED is a tint of the text colour, with no bezel.
  - Bare glass follows the colour scheme and has an edge; glass text follows the glass's lightness.

## 0.6.0

### Minor Changes

- Breaking: a control with no skin is now bare; the former default look is the `amber` skin, and `flat` is new. `--sonic-relief` scales depth and glow, and new tokens cover edges, wells, hover colours and `--sonic-target-size`.

  Reworked XY puck, envelope handles, wavestrip markers and readout, and dial scale labels.

  Controls put their control back when a morph removes it, warn in development about children they do not document, and take number properties as strings. Under a hydrating framework, register the definitions after hydration.

  Controls draw once on connect and write the DOM only where something changed.

## 0.5.0

### Minor Changes

- Six new controls: `<sonic-switch>`, `<sonic-xy>`, `<sonic-envelope>`, `<sonic-split>`, `<sonic-wavestrip>` and `<sonic-waveform>`, along with `.sonic-panel`, `.sonic-ring` and a `./dat` reader for audiowaveform files.

  Breaking: names were brought into one vocabulary, with no aliases. `<sonic-key>` is now `<sonic-button>`, `toggle` is `latching`, `values` is `positions`, and several hook classes and tokens were renamed to match.

  The existing controls picked up markers, buffered regions, modulation, meter ballistics and a screen texture on glass, plus a round of fixes to stepping, dragging and focus.

## 0.4.0

### Minor Changes

- Scale legends on the dial and slider, `values` and `detent` on the range controls, `spring` and `buffered` on the slider, `origin`, `scale="linear"` and `lights` on the meter, `busy` and `soft-disabled` on the key, and a second LED colour. The dial and slider now render through a shadow root with one slot.

## 0.3.0

### Minor Changes

- `--sonic-glass-text` and `--sonic-glass-font` set the text colour and font on both readouts, `.sonic-number` and `.sonic-screen`.
- `<sonic-number>`, `.sonic-led`, `endless` on the dial and `modulation` on the slider.

### Patch Changes

- Length tokens accept any CSS length; `--sonic-readout-size` now applies from the control or an ancestor, not the readout.

## 0.2.0

### Minor Changes

- Form association, reflected properties, forced-colours support, percent formatting helpers, framework-safe children, a draggable switch press and a warmer ivory skin.

## 0.1.0

### Minor Changes

- Initial release: `<sonic-dial>`, `<sonic-slider>`, `<sonic-key>`, `<sonic-segmented>` and `<sonic-meter>` as light-DOM custom elements, the `.sonic-screen` class, and the slate, lime and ivory skins.
