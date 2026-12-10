# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Amateur guitar players, in two groups:

- **The owner and their friends**, using it as a personal tool with a guitar in hand. They look up a shape they are holding, then try it in a progression.
- **Public hobbyists, mostly at a desk**, who find the app and use it to work out chords and sketch songs.

Their job: work out what a chord shape is called (or how to play a named chord), then build a short chord progression and hear it played back.

## Product Purpose

Gitarin is a chord analyzer joined to a simple song composer. The analyzer works both ways: frets → chord names, and chord name → playable fingerings. Found chords go into a song, which is a 4/4 grid of 1/16 cells. Chords are blocks you place, move and resize, and the song plays back with a moving cursor.

Success means a player gets from "what is this shape?" to hearing their progression without leaving the app.

## Positioning

Analyzer → song in one place. Chord analyzers like Oolimo stop at naming the chord. Gitarin sends each found chord straight into a playable song grid, so the whole loop from identifying a chord to hearing the progression happens in one flow.

## Operating Context

- Two main surfaces: **Chord analyzer** and **Songs** (song list and song editor). There is also a login page.
- Used next to a real guitar. The analyzer is checked against the shape under the player's fingers, and the playback is checked by ear.
- Guest mode works fully offline in browser storage. After logging in, the app offers to import the guest's local songs into the account.
- Hosted on GitHub Pages at `/gitarin/` with hash routing.

## Capabilities and Constraints

- **Fretboard:** 6 strings, frets 0–15, with mute/open toggles on each string.
- **Tuning:** saved per song; the analyzer follows the open song's tuning or a default (EADGBE). Presets include Standard, Drop D, DADGAD and Open G, and custom tunings are allowed.
- **Detection:** lists every matching chord name, best first, with root and intervals.
- **Reverse lookup:** root + chord type → playable shapes (max 4-fret span, covers the chord tones, prefers the root in the bass).
- **Composer:** 4/4 only, 1/16 grid, one chord track per part with no overlaps. A song holds several **parts**, each a separate take (a verse idea, a chorus idea) that plays on its own. Parts can be reordered to keep them organized, but they are not an arrangement: they never play in sequence. Each part can also hold a melody, written as guitar tab under its chords (single notes and double stops on the same 1/16 grid), played on a second guitar voice.
- **Songs:** create, rename, delete, duplicate; tuning, BPM, bar count and a chords/melody volume mix per song.
- **Gear:** a notebook of the player's real rig, saved like songs (browser for guests, account when logged in). Equipment: type, name, manufacturer and any number of controls (knob, 2-way switch, 3-way toggle, on/off button; switches may name their positions). Combos: a named signal chain of that equipment with every control set (knobs by clock position, 7:00–5:00), optionally linked to songs. Each song also has a **Gear** tab (beside Parts and Lyrics): one chain of that equipment with every control set, saved with the song and undoable. An empty chain starts either from a piece of gear or from a saved combo (copied in, and the combo linked to the song); pieces are reordered by dragging; the chain can be saved as a combo linked to the song. Gear never affects playback.
- **Lyrics:** one free-text lyric sheet per song, on its own Lyrics tab in the editor. Not tied to bars or parts.
- **Audio:** strum a single chord; song playback with play, stop, loop and a moving cursor (Tone.js plucked-string synth). iOS playback needs its own unmute handling.
- **Accounts:** username and password only (mapped to a placeholder email in Supabase). There is no "forgot password" flow; resets are done by hand.
- **Data:** Supabase Postgres with row-level security; guests use browser storage.
- UI language is English.

## Brand Commitments

From the owner's original spec. These are binding:

- Name: **Gitarin**.
- Dark mode only.
- Background `#1D161D`; accent colors `#7C9885` and `#28666e`; text `#ECF5EF`.
- Fonts: Raleway for headers and chord names, Merriweather for body text.

## Evidence on Hand

None. There are no testimonials, user counts, press or case studies. Future work must not invent any.

## Product Principles

1. **One loop, no detours.** Each feature should shorten the path from finding a chord to hearing it in a song.
2. **The guitar is the reference.** What the app shows and plays must match what the player's hands and ears confirm.
3. **Works before signing up.** Guests get the full app offline, and an account only adds syncing.
4. **Scoped on purpose.** One chord track in 4/4 is the product, not a step toward a full DAW.

## Accessibility & Inclusion

- The song grid (placing, moving and resizing chords) and the fretboard must be fully usable from the keyboard.
