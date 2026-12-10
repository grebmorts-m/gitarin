---
name: Gitarin
description: Chord analyzer and song sketchpad for amateur guitar players, dark mode only.
colors:
  night-plum: "#1d161d"
  plum-surface: "#271e27"
  plum-raised: "#322732"
  plum-edge: "#463846"
  mint-chalk: "#ecf5ef"
  mist-gray: "#b5bfb8"
  fretlight-sage: "#7c9885"
  deep-teal: "#28666e"
  sage-ink: "#10130f"
  oxblood: "#8f3f4a"
  rose-error: "#e39aa2"
  muted-rose: "#c97c7c"
  bone-nut: "#d8d0c4"
  fretwood: "#2b2026"
  fretwood-hover: "#34282f"
  fret-wire: "#8c8a86"
  grid-floor: "#251c24"
  bar-line: "#8d7f8c"
  beat-line: "#5a4c59"
  sixteenth-line: "#362a35"
  chord-forest: "#3f6f5a"
  chord-teal: "#28666e"
  chord-heather: "#6d4f6d"
  chord-ochre: "#7a6034"
  chord-denim: "#45608a"
  chord-wine: "#86495a"
  chord-fern: "#55703f"
  chord-violet: "#5e5390"
  dialog-scrim: "rgb(0 0 0 / 0.6)"
  badge-ink: "rgb(0 0 0 / 0.3)"
  inner-edge: "rgb(255 255 255 / 0.12)"
  continued-edge: "rgb(255 255 255 / 0.35)"
  grip-tick: "rgb(255 255 255 / 0.45)"
  raised-hover: "rgb(255 255 255 / 0.06)"
typography:
  display:
    fontFamily: "Raleway, system-ui, sans-serif"
    fontSize: "3rem"
    fontWeight: 700
    lineHeight: 1.2
  headline:
    fontFamily: "Raleway, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 700
    lineHeight: 1.2
  title:
    fontFamily: "Raleway, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.2
  title-large:
    fontFamily: "Raleway, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
  readout:
    fontFamily: "Raleway, system-ui, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 700
    lineHeight: 1.05
  body:
    fontFamily: "Merriweather, Georgia, serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  body-small:
    fontFamily: "Merriweather, Georgia, serif"
    fontSize: "0.9rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Raleway, system-ui, sans-serif"
    fontSize: "0.85rem"
    fontWeight: 600
    lineHeight: 1.2
  micro:
    fontFamily: "Raleway, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.2
  brand:
    fontFamily: "Raleway, system-ui, sans-serif"
    fontSize: "1.4rem"
    fontWeight: 800
    letterSpacing: "0.02em"
rounded:
  hairline: "4px"
  block: "6px"
  md: "8px"
  lg: "12px"
  pill: "999px"
  round: "50%"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "40px"
components:
  button-primary:
    backgroundColor: "{colors.deep-teal}"
    textColor: "{colors.mint-chalk}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.mint-chalk}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
  button-link:
    backgroundColor: "transparent"
    textColor: "{colors.fretlight-sage}"
    padding: "4px 6px"
  button-danger:
    backgroundColor: "{colors.oxblood}"
    textColor: "{colors.mint-chalk}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
  button-play:
    backgroundColor: "{colors.fretlight-sage}"
    textColor: "{colors.sage-ink}"
    rounded: "{rounded.round}"
    size: "48px"
  chip:
    backgroundColor: "transparent"
    textColor: "{colors.mint-chalk}"
    rounded: "{rounded.pill}"
    padding: "2px 12px"
  chip-active:
    backgroundColor: "transparent"
    textColor: "{colors.fretlight-sage}"
    rounded: "{rounded.pill}"
    padding: "2px 12px"
  input:
    backgroundColor: "{colors.plum-raised}"
    textColor: "{colors.mint-chalk}"
    rounded: "{rounded.md}"
    padding: "6px 10px"
  panel:
    backgroundColor: "{colors.plum-surface}"
    rounded: "{rounded.lg}"
    padding: "24px"
  topbar:
    backgroundColor: "{colors.plum-surface}"
    textColor: "{colors.mint-chalk}"
    padding: "16px 24px"
  chord-block:
    textColor: "{colors.mint-chalk}"
    rounded: "{rounded.block}"
    padding: "0 10px"
  fret-dot:
    backgroundColor: "{colors.fretlight-sage}"
    textColor: "{colors.sage-ink}"
    rounded: "{rounded.round}"
    size: "28px"
---

# Design System: Gitarin

## Overview

**Creative North Star: "The Practice Room at Night"**

Gitarin is a dim room after dark with one warm lamp over the fretboard. The walls are deep plum, almost black. The light is a muted sage green, and it lands only where the player's attention belongs: the note under a finger, the chord that is playing, the button that starts sound. Everything else stays in the shadows of the room. The mood is calm, focused and unhurried, made for playing rather than browsing.

The interface has two layers. The chrome (top bar, panels, buttons, inputs) is quiet and tactile: soft 8px corners, flat fills, nothing to admire. The instrument surfaces are where the richness lives. The fretboard has a bone nut, fret wire, and strings that thicken toward the bass. The song grid is ruled like a score, with bar, beat and sixteenth lines, and its chord blocks carry a palette of muted, dusky colors. Each new screen decides which layer it belongs to and doesn't mix them.

Dark mode is the only mode. There is no light theme, now or later.

**Key Characteristics:**
- Near-black plum ground, layered upward in three shades, never toward gray or blue.
- Sage is the "lit" color: active, on, playing. Deep teal is the "action" color: buttons, selected toggles, inlays.
- Raleway speaks for the instrument (chord names, labels, numbers), Merriweather for explanations.
- Instrument parts are drawn as real materials; the chrome is drawn as little as possible.
- Glow appears only once, as the faint sage halo around the play cursor.

## Colors

A warm, desaturated night palette: plum darks, mint-white text, and two muted greens doing all the signaling.

### Primary
- **Fretlight Sage** (#7c9885): The lamp. It marks anything lit or sounding: pressed frets on the fretboard, the play button, the active nav underline, the focus ring, the open-string marker, active chips, links, and the halo on the play cursor. Text on a sage fill uses Sage Ink.

### Secondary
- **Deep Teal** (#28666e): The hand on the control. It fills default buttons, selected toggles (Loop, active auth tab), the avatar, fret inlays and the import banner tint. It is also the second chord-block color.

### Neutral
- **Night Plum** (#1d161d): The page background and the room itself. Fixed by the brand spec.
- **Plum Surface** (#271e27): Top bar, panels, dialogs and the transport bar (at 94% opacity with a blur).
- **Plum Raised** (#322732): Inputs, selects, palette chord cards, and hover backgrounds on small controls.
- **Plum Edge** (#463846): Every 1px border and divider, and the resting outline of secondary buttons and chips.
- **Mint Chalk** (#ecf5ef): Primary text and the selected chord block's outline. Fixed by the brand spec.
- **Mist Gray** (#b5bfb8): Muted text: hints, metadata, field labels, inactive nav, string and fret numbers.
- **Sage Ink** (#10130f): Text on sage fills (play button, pressed fret dots).

### Feedback
- **Oxblood** (#8f3f4a): Destructive buttons and the error banner's border and tint.
- **Rose Error** (#e39aa2): Error message text.
- **Muted Rose** (#c97c7c): The muted-string "×" and invalid drop targets on the grid.

### Overlays & Tints
Translucent values layered over the plum surfaces. They are the only alphas in the system:
- **Dialog Scrim** (`rgb(0 0 0 / 0.6)`): behind modal dialogs (chord picker, delete prompts).
- **Badge Ink** (`rgb(0 0 0 / 0.3)`): the fill under small badges on colored chips and blocks (number keys, strum badge).
- **Inner Edge** (`rgb(255 255 255 / 0.12)`): the 1px inset edge on chord blocks and palette chips.
- **Continued Edge** (`rgb(255 255 255 / 0.35)`): the 2px dashed edge of a chord that carries over from the row above.
- **Grip Tick** (`rgb(255 255 255 / 0.45)`): resize ticks on chord blocks (solid Mint Chalk on a touch-selected block).
- **Raised Hover** (`rgb(255 255 255 / 0.06)`): hover and focus fill for items that already sit on Plum Raised (menu items), where a Plum Raised hover would vanish.

### Instrument Materials
- **Bone Nut** (#d8d0c4): The 6px nut between the open-string column and fret 1.
- **Fretwood** (#2b2026) / **Fretwood Hover** (#34282f): Fret cell surface.
- **Fret Wire** (#8c8a86): 2px fret lines.
- **Strings**: a vertical gradient from #d9d2c3 to #9c9484, 2px thick on the treble strings and 2.5 / 3 / 3.5px on the three bass strings.
- **Grid Floor** (#251c24) with **Bar Line** (#8d7f8c, 2px), **Beat Line** (#5a4c59, 1px) and **Sixteenth Line** (#362a35, 1px): the ruled song track.

### Chord Block Palette
Eight dusky mid-tones assigned in order to the chords in a song's palette: Forest (#3f6f5a), Teal (#28666e), Heather (#6d4f6d), Ochre (#7a6034), Denim (#45608a), Wine (#86495a), Fern (#55703f), Violet (#5e5390). Each carries Mint Chalk text, and on a palette card the color appears as a 4px top stripe.

### Named Rules
**The Lamp Rule.** Sage means "lit". It marks what is on, active, focused or sounding, and nothing else. A decorative use of sage dilutes the one signal the room has.

**The Dusk Rule.** Chord-block colors stay mid-tone and desaturated, so Mint Chalk text stays readable on every one. A new block color must sit with the existing eight, not stand out from them.

**The No-Neon Rule.** No saturated neon accents and no heavy glows. The play cursor's `0 0 8px` sage halo is the most glow the system allows.

## Typography

**Display Font:** Raleway (with system-ui, sans-serif)
**Body Font:** Merriweather (with Georgia, serif)

**Character:** Raleway is the instrument's voice. It names chords, labels controls and counts bars, crisp and slightly geometric. Merriweather is the voice of the person explaining, a warm serif for hints and descriptions. Both are self-hosted through Fontsource.

### Hierarchy
- **Display** (Raleway 700, 3rem, 1.2): The detected chord name in the analyzer result. One per screen at most.
- **Headline** (Raleway 700, 2rem, 1.2): Page titles (h1). The song title in the editor is an editable Headline at weight 800.
- **Title** (Raleway 700, 1.25rem, 1.2): Section heads (h2), song titles on cards, part names, and the transport's chord and position readouts.
- **Title Large** (Raleway 700, 1.5rem, 1.2): The song title on phones, where Headline would wrap; the account avatar; the Now/Next chord names on phones.
- **Readout** (Raleway 700, 2.5rem, 1.05): The Now/Next chord names while playing on wide screens, read from a music stand's distance.
- **Body** (Merriweather 400, 1rem, 1.6): Running text.
- **Body Small** (Merriweather 400, 0.85–0.9rem, 1.6): Hints, notes, metadata, banners. This is the most common size in the app.
- **Label** (Raleway 600, 0.85–0.95rem): Buttons, selects, field labels, nav links, fact terms.
- **Micro** (Raleway 700, 0.7–0.75rem): Fret numbers, bar numbers, the strum badge on blocks.
- **Brand** (Raleway 800, 1.4rem, 0.02em tracking): The "Gitarin" wordmark only.

### Named Rules
**The Two Voices Rule.** If it is a chord name, a number, a label or a control, it is Raleway. If it is a sentence, it is Merriweather. Never set a chord name in the serif.

**The Tabular Clock Rule.** Positions, counts and timers use `font-variant-numeric: tabular-nums`, so they don't jitter during playback.

## Layout

The app shell is a full-width top bar over a centered content column (max 1200px). The content column has 40px vertical and 24px horizontal padding, which drops to 24px / 16px under 640px. Spacing follows a five-step scale (4, 8, 16, 24, 40px). Gaps inside groups use 8px, gaps between groups use 16–24px, and page padding uses 40px.

- **Analyzer:** a two-column grid (1fr : 2fr, left column at least 260px) that collapses to one column under 860px.
- **Fretboard:** a fixed grid (28px label + 44px open column + 15 × at least 42px frets, 38px rows). It scrolls horizontally instead of shrinking below that.
- **Song grid:** each bar row is a 64px track that stretches to full width. One bar is 16 cells, drawn with layered gradients.
- **Transport bar:** sticky at the bottom (16px inset). One row of controls at every width; while playing or paused a Now/Next row grows above it. Under 640px the part name drops out and the row swaps controls by state (Undo/Redo when stopped, Stop and position while playing).
- **Chords strip:** sticky at the top of the editor on wide screens (≥900px) and on phones, so a picked-up chord never scrolls away.
- **Selected chord options:** take the place of the part's footer line (nothing above them moves) and stick above the transport; on phones a single row.

Breakpoints: 640px (phones) and 860px (analyzer stacking).

## Elevation & Depth

Depth comes mainly from tone: Night Plum → Plum Surface → Plum Raised, each step a little lighter, with 1px Plum Edge borders. Soft ambient shadows are allowed on resting surfaces such as panels, cards and dialogs when they help separate layers. They must stay low and diffuse, so the room reads as dim. Heavier shadows belong to elements that truly float above the page.

### Shadow Vocabulary
- **Ambient** (`box-shadow: 0 2px 12px rgb(0 0 0 / 0.25)`): Optional on resting panels and cards. This is a new, provisional value; no current surface uses it yet.
- **Lifted** (`box-shadow: 0 4px 14px rgb(0 0 0 / 0.4)`): A selected chord block, together with its 2px Mint Chalk ring.
- **Dragged** (`box-shadow: 0 6px 18px rgb(0 0 0 / 0.45)`): The chip that follows the pointer while dragging a chord from the palette.
- **Floating** (`box-shadow: 0 8px 28px rgb(0 0 0 / 0.45)`): The sticky transport bar, which also uses a 6px backdrop blur.
- **Fret Halo** (`box-shadow: 0 0 0 3px rgb(124 152 133 / 0.25)`): The soft sage ring around a pressed fret dot.
- **Cursor Glow** (`box-shadow: 0 0 8px #7c9885`): The play cursor only.

### Named Rules
**The Dim Room Rule.** Shadows get darker as an element rises off the page, never lighter or colored. A resting surface never gets a shadow heavier than Ambient.

## Shapes

The corners are soft and the system has few shape families. Controls and inputs use 8px. Panels, dialogs, banners and the transport bar use 12px (1.5 × the base radius). The grid track and chord blocks use a tighter 6px. Chips and the strum badge are pills. Avatars, the play and stop buttons, fret dots, inlays and small icon buttons are circles. Fretboard cells have square corners, because wood and wire don't round off.

A chord block that runs onto the next row loses its rounded corners on that side and shows a 2px dashed white edge (35% opacity). That edge means "continued", so it is reserved for this use.

## Components

### Buttons
Quiet and tactile: flat fills, no gradients. Hover brightens the button rather than recoloring it.
- **Shape:** gently rounded (8px).
- **Primary:** Deep Teal fill, Mint Chalk Raleway 600 label, 8px × 16px padding, 1px transparent border.
- **Hover / Focus:** `filter: brightness(1.15)` on hover. The focus ring is 2px Fretlight Sage, offset 2px, used everywhere.
- **Secondary:** transparent with a Plum Edge border; on hover the border turns sage.
- **Link button:** no fill, no border, sage text.
- **Danger:** Oxblood fill.
- **Disabled:** 45% opacity, `not-allowed` cursor, no hover effect.

### Chips
- **Style:** pill, transparent, 1px Plum Edge border, 0.9rem.
- **State:** when active, the border and text turn sage. Used for alternative chord names in the analyzer and chord picker, and as selectors in the song editor.

### Cards / Containers
- **Corner Style:** 12px.
- **Background:** Plum Surface.
- **Shadow Strategy:** none today. Ambient is allowed (see Elevation & Depth).
- **Border:** 1px Plum Edge.
- **Internal Padding:** 24px (song cards use 16px × 24px).

### Inputs / Fields
- **Style:** Plum Raised fill, 1px Plum Edge border, 8px radius, 6px × 10px padding. Selects set their text in Raleway at 0.95rem.
- **Focus:** the global 2px sage ring.
- **Labels:** Raleway 600 above the field; helper text in Body Small.
- **Error:** Rose Error message text below the field.

### Navigation
Top bar in Plum Surface with a bottom border. On the left is the Brand wordmark, then nav links in Raleway 600, Mist Gray at rest and Mint Chalk on hover. The active link is Mint Chalk with a 2px sage underline. The account avatar sits on the right: a Deep Teal circle with a 2px sage ring. Under 640px the bar wraps and tightens its padding.

### Fretboard (signature)
A drawn instrument. Each row has a string label, an open/mute toggle column ending in a 6px Bone Nut, then 15 Fretwood cells divided by 2px Fret Wire. The string is a gradient line through each cell, thicker on the bass strings. A pressed fret is a 28px sage dot with a Sage Ink number and a sage halo, and hovering an empty cell shows a faint sage ghost dot. A muted string shows a Muted Rose "×", and an open string shows its note name in sage. Fret numbers sit below the board, with small Deep Teal inlay dots at frets 3, 5, 7, 9 and 15 and a double dot at 12.

### Song Grid & Chord Blocks (signature)
A ruled track on Grid Floor with three weights of line: bar (2px #8d7f8c), beat (1px #5a4c59) and sixteenth (1px #362a35). Chord blocks are 6px-rounded slabs in a chord-palette color, with a faint inner 1px white edge, the chord name in Raleway and a small pill-shaped strum badge. Resize handles are 2px Grip Tick lines at each end; on touch, the selected block's grips are 4px Mint Chalk pills that show however short the chord is. The selected block gets a 2px Mint Chalk ring and the Lifted shadow, and a block being moved drops to 35% opacity. While dragging, a dashed sage outline shows where the block will land, turning Muted Rose where it can't. The play cursor is a 2px Mint Chalk line with the sage glow.

### Transport Bar (signature)
A floating, sticky control strip at the bottom: translucent Plum Surface with a blur, a 12px radius and the Floating shadow. It has a 48px round Play button (Deep Teal at rest, sage only while playing, per the Lamp Rule), a 40px round Stop button, the part name, a tabular Raleway position readout, outlined Undo/Redo icon buttons (after each edit a small Plum Raised tag above Undo names what it would undo, then fades), and the Loop, Metronome and Count-in toggles: outlined buttons that fill with Deep Teal when on. Touch sizes are 44px.

**Now/Next row** (while playing or paused): the chord held now (diagram plus name in sage: it's sounding) and the next chord (diagram plus name dimmed to 50%, its "Next in N beats" label at full Mist Gray), coming up to full strength in its last beat ("Next beat"). Diagrams are 40px on phones and 80px from 900px, names Title Large (1.5rem) on phones and 2.5rem wide. During the count-in the Now slot shows the count (Raleway 800) and four beat dots, the first slightly larger for the accented click, filling sage as they sound; the Next slot shows the first chord.

### Gear Page

Top-level nav item after Songs. "Gear" heading, a one-line purpose note with the storage note, then an Equipment / Combos segmented switch (NavLinks styled like Parts/Lyrics, Deep Teal when active). Each tab is a list of Plum Surface cards with a "+ New …" primary link above; an empty tab shows only an explanatory panel with its own call to action.

- **Equipment card:** name (Raleway 700), "Maker · Type · in N combos" in Mist Gray, then the controls as outlined pills ("Gain knob"). The whole card opens the editor; Delete confirms inline and says which combos lose it.
- **Combo card:** name, then one line per piece of gear in signal order: gear name in Raleway 700, settings as "Label **value**" (values in Mint Chalk, tabular lining figures), then "Used in" song links. Edit / Duplicate / Delete on the right.
- **Editors** are forms with explicit Save / Cancel and an inline-confirmed Delete at the far end of the action row. Field labels are Raleway 600 Mist above 40px fields. Control rows are small Plum Surface plates (Label, Type, optional position names, ⋯ menu for Move up/down and Remove).
- **Combo editor:** the signal chain as stacked plates joined by a short 3px Plum Border "cable"; each plate shows its gear's controls as real widgets. "Add gear" select + "Add to chain"; song links as a checkbox grid.

### Song Gear Tab

The song editor's third view (Parts / Lyrics / Gear; the Gear button carries the Mint Chalk dot when the song has a chain). One section, "Gear for this song", with a one-line Merriweather note:

- **Empty:** two option cards side by side (stacked on phones), Plum Surface with a Plum Border that turns sage on hover: **Add gear** (pick a piece of equipment → it starts the chain) and **Add combo** (pick a saved combo → its chain is copied in and the combo is linked to the song). Add combo is disabled with the reason when there are no combos. Combos can only start a chain, never be added to one.
- **Filled:** the chain plates (shared `ChainEditor`), editing the song directly (undoable; a knob turn or a drag is one step). Then "Save as combo" (inline name field, prefilled "<song> setup") and "Clear chain", which returns to the empty choice.

**Reordering** (Gear page combos too): each plate has a six-dot grip at the start of its header (shown when there are 2+ plates). Drag it and the plate follows the pointer, lifted with a sage border and a soft shadow, and the chain reorders as it passes another plate's middle. With the grip focused, Up/Down arrows move the plate; the ⋯ menu keeps Move earlier / later.

Links to a song from a combo ("Used in") open it on this tab.

### Clock Knob

A 64px SVG knob set by clock position, 7:00 (min) to 5:00 (max) in half hours. Dark cap with a Mint Chalk pointer; a 300° track with the travelled part in Mint Chalk at 85%; hour ticks, passed ones in Mist. Uppercase Raleway 700 label above, the time below in Raleway 700 tabular figures. Drag around it or click where it should point; arrows step 30 minutes, Page Up/Down an hour, Home/End the ends (`role="slider"`, `aria-valuetext="2:30"`).

Switches beside knobs are segmented buttons (Deep Teal when selected) showing the position names or I / II / III. On/off buttons show an LED dot that is sage when on, per the Lamp Rule.

### Song Volume

In the song toolbar after Tempo: "Volume", then a Chords and a Melody slider (0–100 % in 5 % steps, native range input with Deep Teal `accent-color`, 96px), each with a Raleway label and a tabular percent readout in Mist Gray ("Off" at 0). The levels belong to the song and apply to every part. The Melody slider dims to 60 % while no part has a melody. On phones the sliders take their own line.

### Chords Strip
Palette chips in a row: Plum-edged pills in the chord's color with the name in Raleway and, on keyboard devices, a Badge Ink number key. A picked-up chip gets a 2px Mint Chalk ring. To the right, "+ Find a chord" (to the analyzer) and the help button; then the detail for the chip in focus, the selected chord or the picked-up one: its diagram, name, use count and Play / Edit. A picked-up chord's detail says what to do next ("Now click a beat", "Now tap a beat") in sage. Removing a chord from the whole song lives in its Edit dialog, never in the strip.

A **Shapes** toggle (remembered per device) turns the chips into outlined cards in the chord's color, each with a 108px diagram over its name (1rem). Chip diagrams print each string's fret under it instead of the usual markers: fretted strings in Raleway 700 Mint Chalk, open 0 in sage, muted × in the mute red, with lining tabular figures. No ○/× above the nut and no side fret number; muted strings are drawn fainter.

### Tab Lane (melody)

A part's melody as guitar tab, drawn under each row of its chord grid and wrapping with it. Opt-in per part: "+ Melody" in the part footer or ⋯ menu; a part with notes always shows it.

- Six 1px string lines on a slightly darker track than the chord grid (high string on top), with the same bar lines and beat ticks. String names (from the song's tuning; the high one lower-case) sit in Raleway 700 Micro, Mist Gray, in the part's left padding.
- A note is its fret number in Raleway 700, tabular, on a small Plum Raised pill, with a 3px line along the string for how long it rings. Selected: 2px sage ring. Sounding: the pill fills sage with Sage Ink text (the Lamp Rule). The playback cursor crosses the lane.
- String height 14px, 20px on coarse pointers. The keyboard cursor (one step on one string) shows only while the lane has focus. A selected note's options (fret, Remove, Done) take the part footer's place like a selected chord's.

### Lyric Sheet

One plain-text sheet per song, on the editor's Lyrics tab, reached through the Parts | Lyrics segmented switch (outlined, Deep Teal fill on the active side; a small Mint Chalk dot at 70% marks a song that has lyrics). Lyrics never show chords.

- **Read mode** (the default once a song has lyrics): no box. Lines in Merriweather at the reader's chosen size (1–1.75rem, A−/A+, remembered per device), leading 1.75, with a hanging indent so wrapped lines don't read as new ones. A `[Section]` line alone becomes a Raleway 700 uppercase label in Mist Gray (not sage: nothing is lit). Blank lines split stanzas; from 1100px stanzas flow into two columns without breaking. Double-click a line to edit it there.
- **Edit mode:** a Plum Raised textarea that grows with its text. It shares size, leading and the text's left edge with read mode, so switching only adds or removes the box. The hint below is Body Small in Mist Gray, and turns into a character count near the 20,000 limit.
- While the Lyrics tab is open the transport names the part ("Part: Verse"), and on phones its Now/Next row shrinks to one line of names.

## Do's and Don'ts

### Do:
- **Do** keep Night Plum (#1d161d) as the page ground and layer upward through Plum Surface and Plum Raised.
- **Do** reserve Fretlight Sage for lit, active, focused or sounding states (The Lamp Rule).
- **Do** set chord names, numbers and control labels in Raleway, and sentences in Merriweather.
- **Do** draw instrument parts (fretboard, grid, blocks) as materials, and keep the chrome quiet around them.
- **Do** use the 2px sage `:focus-visible` ring on every interactive element, including fret cells and grid blocks.
- **Do** keep shadows dark, diffuse and in proportion to how high an element sits (The Dim Room Rule).

### Don't:
- **Don't** add a light mode or a light-themed surface. Gitarin is dark only.
- **Don't** use neon colors, saturated glows or glowing borders. The cursor's 8px sage halo is the ceiling.
- **Don't** put Mint Chalk text on sage fills; text on sage is Sage Ink (#10130f).
- **Don't** add a chord-block color brighter or more saturated than the existing eight.
- **Don't** round the fretboard cells or use the dashed block edge for anything except "continues on the next row".
