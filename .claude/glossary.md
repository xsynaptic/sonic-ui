# sonic-ui

The words this library uses for its controls, their parts and their values. Where studio hardware has a name for something we use it; otherwise we use the word a web developer would look for. A word with more than one sense here has a qualified entry for each, such as Key (of a keyboard), and keeps its everyday meaning wherever the context settles which is meant. A term that belongs to one feature is entered under a name that carries the feature, such as Wave tint or Spectral balance, so the short word stays free for anything else. An _Avoid_ names a word that would mislead for that one thing; it leaves the word free everywhere else.

## Language

### Categories

**Control**: Anything the user operates to set a value. _Avoid_: Component, widget, element (that is the custom element that implements one)

**Display**: Anything that shows a signal or a state and takes no input, such as a meter, an LED or a screen. _Avoid_: Readout (that is a control's value bubble)

**Value control**: A control that holds one number between a minimum and a maximum. _Avoid_: Range control

### Controls

**Button**: A control that is pressed. It is either momentary or latching. _Avoid_: Key (that is a keyboard's), pad (that is the XY pad), toggle (that is a control of its own)

**Switch**: A control with a bat handle that tilts between two or three positions. _Avoid_: Toggle (that is a control of its own)

**Toggle**: A control whose round cap slides in a well between two or three positions. _Avoid_: Slide switch (one letter from the slider)

**Dial**: A value control that turns. The word covers the whole thing: cap, indicator, ring and scale. _Avoid_: Knob (on hardware that is only the cap)

**Slider**: A value control whose cap slides along a groove. _Avoid_: Fader (one use of a slider)

**Number box**: A value control shown as digits. It is dragged, stepped or typed into.

**Barrel**: A look on the number box in which the values roll past a fixed line, the neighbouring values dimmer above and below. _Avoid_: Thumbwheel (that is a ridged cap on a slider)

**Segmented**: A row of joined caps, one of which is always chosen.

**XY pad**: A control that sets two values at once by moving a puck around a field.

**Split**: A group of value controls whose values always add up to the same total.

**Envelope**: A graph of an envelope's stages. Dragging its handles turns the dials that hold each stage's value. _Avoid_: ADSR (one shape of envelope)

**Keyboard** (the control): A control laid out as a piano keyboard, in whole octaves, that reports each note as its key goes down and comes up. Where a computer keyboard could also be meant, say the keyboard control.

### Displays

**Meter**: A display of signal level, drawn as a bar or a ladder. _Avoid_: VU (one kind of ballistics)

**LED**: A single lamp that is lit, idle or unlit. _Avoid_: Indicator (that is the line on a cap)

**Screen**: A box of glass that holds text, graphics or a control. _Avoid_: Display (that is the category)

**Panel**: A titled section that groups related controls and displays.

**Waveform**: The close-up view of a wave, which scrolls under a fixed playhead.

**Spectrum**: A display of level against frequency, drawn as one filled shape or as a bar per band, which rises at once and falls at a set rate. _Avoid_: Analyser (that is the node that feeds it), spectrogram (that plots frequency over time)

**Ticker**: A display of one line of content that scrolls there and back when it does not fit its box.

**Wavestrip**: The overview of a whole track, drawn as bars and scrubbed to seek. _Avoid_: Waveform (that is the close-up)

### Parts

**Cap**: The part of a control that the hand moves. On a dial it is the knob, on a slider the handle, on a button the face, on a key its top. _Avoid_: Thumb, handle (that is an envelope's point)

**Legend**: What is printed on the cap of a button or a toggle: an icon or text, always an element. A cap with no legend is blank; an LED is not a legend. _Avoid_: Label (that is printed beside a part)

**Stacked legend**: A second legend centered over a button's icon, such as the seconds on a seek icon, marked `data-sonic-stacked`. It takes no room, so the icon still sets the cap's size, and it is trimmed to its cap height so it sits on the icon's center. _Avoid_: Overlay

**Label** (printed): Text printed beside a part rather than on its cap, such as a switch position's label, a marker's label or a scale's numbers.

**Rule** (of a panel): A line printed across a panel to divide it, apart from the lines either side of its title.

**Indicator**: The line on a cap that shows where it is set. _Avoid_: Pointer (that is the mouse, pen or finger), marker (that is a wave's)

**Groove**: The slot a slider's cap runs in. _Avoid_: Track (that is audio)

**Ring**: A lit arc. Around a dial it shows the value; around a button it shows progress.

**Spinner**: The point of light, with a tapering trail, that runs round a busy button's cap under its face while it loads, drawn only when a theme gives it a colour. _Avoid_: Ring (that is the lit arc around a button)

**Dot**: A small light that marks a place: the short lit arc on an endless dial's ring that marks its value, or the mark on a highlighted key. _Avoid_: Segment (that is a meter's), LED (a dot is not one)

**Scale** (printed): The labels printed beside a dial or slider and the ticks they belong to. _Avoid_: Legend (that is on a cap)

**Tick** (of a scale): A short line a scale prints at a value.

**Notch**: The mark etched at each position of a stepped control. _Avoid_: Detent (that is a value caught in passing), tick (a scale's tick marks a value, a wave's a time)

**Edge**: The line that sets a part off from what is behind it.

**Well**: The recess a button or an option sits in, a toggle's cap slides in, or a dial's ring lies in once it is set in from the edge.

**Bezel**: The surface that houses a light, such as a meter's bed or an LED's surround.

**Lens**: The glass of a light, lit or not.

**Bat**: The handle of a switch.

**Bushing**: The collar that a switch's bat pivots in.

**Option**: One of the choices in a segmented control. It is stepped through by the same rules as a position. _Avoid_: Segment (that is a meter's)

**Field**: The area an XY pad's puck moves in. _Avoid_: Pad (that is the whole control)

**Puck**: The part of an XY pad that is dragged. _Avoid_: Handle (that is an envelope's)

**Axis** (of an XY pad): One of the pad's two directions, x and y, each with a value and a mapping of its own. Its part sits on the puck and takes focus and keys for that value.

**Bar**: The lit column of a meter. _Avoid_: Level (that is an input)

**Segment**: One light in a meter's ladder. _Avoid_: LED (that is a display of its own)

**Ladder**: A meter drawn as separate segments, each with its own threshold.

**Reticle**: The pair of arcs round a held puck or handle on a theme with no relief. _Avoid_: Bracket (that is a region's frame), ring (that is a lit arc)

**Readout**: The bubble that shows a control's value while it is being moved. _Avoid_: Tooltip

**Hint**: The bubble that shows the name of a button, or of any element carrying `data-sonic-hint`. There is one kind. _Avoid_: Tooltip, readout (that shows a value)

**Skip delay** (of a hint): The time after a hint closes in which pointing at another button opens its hint at once, without the delay. _Avoid_: Neighbour window

**Entry**: The text field in a readout where a value is typed.

**Arrow** (of a number box): One of the two parts that step a number box's value: the increment up, the decrement down. _Avoid_: Button (that is a control of its own)

**Tape**: The part of a ticker that moves.

### Envelope

**Stage**: One leg of an envelope. The stages are delay, attack, hold, decay, sustain and release. _Avoid_: Segment (that is a meter's)

**Handle**: A point on an envelope that is dragged to set a stage's time or level.

**Curve** (of an envelope): How far a stage bows away from a straight line. Each curved stage has a second handle, halfway along, that sets it. _Avoid_: Dot (that is a ring's or a key's)

**Floor** (of an envelope): The strip of an envelope's fill between its zero level and the bottom of its box.

### Keyboard

**Key** (of a keyboard): One of the keyboard control's keys, white or black. Where a computer key could also be meant, say piano key.

**White key**: A key of the seven natural notes, whatever colour a theme gives it.

**Black key**: A key of the five notes between the white keys' notes, raised and set back, whatever colour a theme gives it.

**Front** (of a key): The face at the near end of a key, which shortens as the key goes down.

**Note**: The pitch a key stands for, given as a MIDI note number.

**Octave**: Twelve keys from C up to B, the unit a keyboard is drawn and ranged in. Octaves are numbered as in scientific pitch, where MIDI note 60 is C4.

**Glissando**: A drag along a keyboard that plays each key it crosses, letting go of the one before.

**Held** (notes of a keyboard): The notes a page draws down on a keyboard without sounding them, such as a chord's other tones or notes arriving over MIDI. A key is drawn down while a finger or the page holds it.

**Highlighted** (key): A key the page marks with a dot, such as a chord's tones or a scale's notes. Held and highlighted are independent: a scale can be shown on keys that stay up. _Avoid_: Lit (that is a light reporting a state), active (that reads as sounding)

**Accented** (key): A highlighted key marked more strongly, in a second colour, such as a chord's root or a scale's tonic. An accented key is always highlighted.

### Waves

**Peaks**: The amplitude summary, worked out ahead of time, that a wave control draws. Bands sit beside them and colour what they draw.

**RMS**: The root-mean-square level of each pair of peaks, worked out ahead of time with them. A waveform draws it as the body. _Avoid_: Loudness (a weighted measure such as LUFS)

**Body** (of a waveform): The shape a waveform draws from its RMS, inside the peaks.

**Base** (zone of a waveform): The body, or the whole wave where there is no RMS. The other zone is the peaks zone.

**Peaks** (zone of a waveform): The area between the body and the edge of the peaks, in a colour of its own. Say peaks zone wherever the data could be meant.

**Band**: One of the frequency ranges levels are split into: a wave's, with a level per band per frame, or a spectrum's, drawn as a bar each. _Avoid_: Bin (that is one frequency of a spectrum), zone (that is a stretch of a level display)

**Wave tint**: The colour a waveform or wave strip takes from its tint palette, by the readings that its tint hue and tint dynamics tokens choose. Without one a wave is two-tone.

**Tint palette**: The colour stops a wave tint is drawn from, set as one comma-separated list of any length, bass end first, blended in OKLCH.

**Spectral balance**: How far a wave's highs lead its bass at a moment, each band measured against its own median over the track. It is the reading a tint hue of `spectral` takes its hue from. _Avoid_: Balance on its own (that reads as stereo balance), tilt (that is the light's lean)

**Spectral centroid**: Where a wave's level sits across its bands at a moment, from the bass end to the highs, each band weighed by how far it leads its own median over the track. It is the reading a tint hue of `centroid` takes its hue from; unlike the spectral balance it counts the middle bands. _Avoid_: Brightness (that is a role of the tint dynamics)

**Tint dynamics**: A wave tint's second reading, energy or onsets. Energy is the level the wave is drawn from, RMS on a waveform and bar heights on a wave strip. With no hue source the reading picks the position on the tint palette; with one it only brightens and dims the hue. _Avoid_: Lift (in grading that raises the shadows)

**Tint onset edge**: The onset, from 0 to 1, at which a waveform's tint stops averaging its hue, so a hue never smears across a hit. With a pair of smoothing times it fades in from off at the widest zoom.

**Tint hardness**: How sharply a waveform's neighbouring tint columns meet, from a blend across each whole column at 0 to none at 1. _Avoid_: Smoothing (that is the time a hue is averaged over)

**Peaks source**: Where a waveform gets a wave: its peaks and bands so far, what is still pending in a window, and a way to ask for more.

**Peaks spread**: The time either side of each of a waveform's buckets whose peaks fold into it, so a bass cycle longer than a bucket fills in rather than zigzags. _Avoid_: Hold (that is a ticker's wait, and a spectrum's peak hold falls back over time)

**Playhead**: The line that marks the current time on a wave.

**Ghost**: The faint line that shows where playback really is while the playhead is being held.

**Adjacent wave**: The previous or next wave a waveform draws beside its own, outside its range, which takes no input. _Avoid_: Neighbour, track (the library has no queue)

**Window** (of a waveform): The stretch of a wave that a waveform shows at once, as wide as its box at its zoom.

**Zoom** (of a waveform): How closely a waveform shows a wave, in pixels per second: a larger zoom shows a shorter window.

**Zoom step**: One of the zooms that a waveform's keys and buttons go between, where a wheel or a pinch stops anywhere.

**Tick** (of a wave): A short line drawn over a wave from its top edge, its bottom edge or both, at each multiple of a time interval on the track's clock. Ticks come in two tiers, minor and major. _Avoid_: Grid (that is a beat grid, still to come), ruler (that reserves a band of its own), primary and secondary (wavesurfer.js's tiers, which read less plainly)

**Minor tick**: A wave's finer tick, shorter and fainter, at the shorter interval. A major tick takes its place wherever the two fall together.

**Major tick**: A wave's coarser tick, longer and in the ink colour, at the longer interval, which need not be a multiple of the minor one.

**Scrim**: A wash laid between a wave and what is printed over it, so the print reads: across the whole waveform, or behind one marker's label.

**Marker**: A labelled point or region on a wave; with no end it is a point marker, with one a region. _Avoid_: Cue (a cue is one kind of marker, and the consumer's word)

**Kind** (of a marker): The consumer's name for a group of markers or regions, which `--sonic-marker-<kind>` colours.

**Region** (of a wave): A stretch of a wave with a start and an end. An editable one is an element; a marker's is a picture.

**Bracket**: The frame drawn round an editable region. _Avoid_: Reticle (that is a held point's arcs)

**Lane**: One of the rows that point markers stack in when they sit too close to share one.

**Preview**: A time shown as a scrub's edge without being scrubbed to. _Avoid_: Ghost (that is where playback is)

**Scrub**: To drag along a wave, or along a slider that seeks, looking for a place to seek to. _Avoid_: Seek (that is the jump itself)

### Values

**Default**: The value a value control goes back to when it is reset.

**Origin**: The value that a control's light starts from.

**Detent**: A single value that a control catches on as it passes. _Avoid_: Notch (that is the mark)

**Position** (of a stepped control): One of the fixed settings of a switch, a toggle or a stepped value control. _Avoid_: Detent (on hardware every click is one; here a detent is a single value caught in passing), entry (that is typed)

**Proportion**: How far along its travel a value sits, from 0 at one end to 1 at the other. _Avoid_: Normalized value

**Mapping**: The rule that turns a value into a proportion and back, including where the value snaps. _Avoid_: Scale (that is printed)

**Value model**: What a value control holds behind its drawing: the value, the value last asked for, its mapping and any limit put on it. _Avoid_: State (that is a theme's)

**Axis** (of a value): One value with its mapping, its keys and what it speaks. A value control has one, an XY pad has two, and a region borrows its strip's.

**Travel** (of a drag): How far a drag has to go to take an axis from one end to the other, and where along it the pointer is.

**Owner** (of a press): What takes a press on a control. A part owner takes every press on its part, such as a number box's arrow or a switch's bat; a body owner takes what the parts leave.

**Taper**: The shape of a mapping: linear or logarithmic on a value control, linear or IEC 60268-18's deflection on a meter.

**Midpoint**: The value that sits halfway along the travel. Setting it bends the taper to fit. _Avoid_: Skew

**Modulation**: How far a modulation source can push a control's value to either side of where it is set.

**Modulation value**: Where the value is at this moment, with modulation applied.

**Clock**: A time written as minutes and seconds, with hours once it passes one. _Avoid_: Timecode (that counts frames)

**Level** (of a meter): A meter reading given as a signal amplitude. The meter shows it in decibels and applies ballistics.

**Value** (of a meter): A meter reading given in the meter's own units, shown exactly as given.

**Bin**: One of the evenly spaced frequencies in a frame given to a spectrum, each with a level in decibels. _Avoid_: Band (that is a range of frequencies)

**Zone** (of a level display): A stretch of a level display's range with its own colour: lit, then hot, then clip. The hot zone is drawn in the warning colour and the clip zone in the danger colour. _Avoid_: Band (that is a range of frequencies)

**Ballistics**: How quickly a meter's bar or a spectrum's bins rise and fall, following a metering standard.

### Behaviour

**Press**: A pointer or a key going down on a control.

**Momentary**: Pressed only for as long as it is held.

**Latching**: Staying pressed after release, until pressed again. _Avoid_: Toggle (that is a control of its own)

**Armed**: Lit at a rest level, to show that a button is set and ready but not yet active.

**Endless**: Turning with no end stops, so the value wraps from maximum round to minimum.

**Spring**: Going back to the origin when let go.

**Reason** (of an event): What moved a value, carried on a value control's `input` and `change`: a drag, a tap (a press that sets the value with no drag, as the number box's step press), an arrow, a key, an entry, a reset or a spring.

**Fine**: A drag at a slower pace, taken while Shift is held, on a value control or a region.

**Cancel zone**: The margin above and below a cancellable control's box that a drag may stray into. Past it the drag goes back to where it began, and coming back resumes it. `--sonic-cancel-zone` sets its width.

**Repeat** (of an arrow): The steps a held arrow keeps taking, which grow the longer it is held.

**Locked** (of a split member): Kept at its value while the split shares its total among the rest. The consumer locks a member with `data-sonic-locked`, and a disabled member counts as locked.

**Hold** (of a ticker): The wait at each end of its travel.

**Overflowing**: Holding more content than fits the box.

**Clipped** (of content): Having content past one end of the box, as a region or a ticker's tape can.

### States

**Held** (state): On a switch or a toggle while its momentary position is held. A button's state for the same moment is pressed.

**Springing**: Gliding back to the origin after a sprung control is let go. A sprung slider carries it until its cap arrives.

**At origin**: Sitting at the origin. A value control carries it, an endless one never, and an LED beside the control lights while it does.

**Dimmed**: Shown at reduced strength but still working, because what it sets is not in effect for now, as with the dial of a bypassed effect. A value control dims its light; a marker dims as a whole. Disabled is another thing: the light goes out and input stops.

**Pending**: Of a stretch of a wave, waiting for its peaks; it draws a placeholder after a delay. Empty is another thing: no peaks at all.

### Theming

**Theme**: A stylesheet that restyles every control by setting tokens. With no theme a control is bare: no cap and no well, so a press control is its legend alone, or its edge when it has none, in the text colour around it. _Avoid_: Skin

**Token**: A public custom property that a theme may set.

**Hook class**: A public class on one of a control's drawn parts.

**State**: A public attribute a control writes on its drawn part, `data-sonic-<state>`, that a theme may select on, such as dragging or pressed. An attribute the consumer writes, such as `data-sonic-locked`, is not a state. A private attribute is `data-_sonic-<name>`, as a private custom property is `--_sonic-<name>`.

**Element** (attribute): `data-sonic-element`, which every control and display with a drawn part writes on its host as it connects, naming which one it is by that part's hook class without the prefix, such as `dial` for `.sonic-dial`. Styles find a host by it, since the tag is the consumer's to choose. It sits on the host, so it is not a state. _Avoid_: Kind (that is a marker's group)

**Lit**: Showing a light that is on, in one of the lit colours, as an LED, a ring or a meter's bar can.

**Lit colour**: The colour a lamp shows, named for what it reports: lit, ok, warning or danger. Lit is the theme's own colour; idle is lit at a lower level. _Avoid_: A colour's own name (green, red); hot and clip on a lamp (those are a meter's zones)

**Ink**: The colour of anything printed or etched, such as scales, labels and icons.

**Glass**: The dark glazed material of screens and readouts. _Avoid_: Screen (that is the display)

**Curve** (of glass): The shape of a screen's glass, which shades its face by the light: from 1, recessed and darkest toward the light, through 0, flat, to -1, domed. _Avoid_: Tilt (that is the light's lean)

**Target**: The region around a press control that takes its presses, or across a slider's breadth that takes its drags. It is the control's own box unless `--sonic-target-size` makes it larger.

**Light** (of the material): The one source every surface is shaded by, so that every control agrees on where shadows fall.

**Tilt** (of the light): The angle the light leans from straight above; every directional gradient and cast shadow follows it.

**Relief**: How strongly the light models a surface, from flat to full: its bevels, ridges, grooves, sheen and cast shadows. _Avoid_: Depth (that is one part's own token)

**Gloss**: How strongly a cap's face catches the light as a sheen, apart from its bevels, from matte upwards. _Avoid_: Shine (that is the light pole)

**Sheen turn**: How far a cap's sheen is turned from where the light puts it, set on each cap with `--sonic-sheen-turn` so a row of caps does not catch the light all alike, as on a real faceplate. _Avoid_: Tilt (that is the light's lean)

**Shade**: The dark pole of the light: the colour a surface is mixed towards where it turns from the light or lies in shadow. _Avoid_: Shadow (one thing drawn with it)

**Shine**: The light pole of the light: the colour a surface is mixed towards where it catches the light. _Avoid_: Highlight (that is a system colour), sheen (one thing drawn with it)

**Material**: The shared look every control is drawn from. It ships as material sheets, one per shared thing such as the keycap or the glass, beside each control's own sheet.

**Core**: The material sheet every control needs: the light, the relief and the lit and unlit colours.

**Pane**: A box of glass that a control or a display draws on. The word names the material sheet; the part is a screen. _Avoid_: Glass (that is the material), screen (that is the display)

**Keycap**: The modelled cap of a button, an option or a toggle, which goes down into its well. The word names the material sheet; the part is still a cap.

**Arc**: The curved band a ring is drawn with. The word names the material sheet; the part is still a ring.

**Mirror**: The copy a control makes of its own light-DOM children in order to draw them inside itself.
