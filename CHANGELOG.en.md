# Changelog

All notable changes to **dsh-quick-toc** are documented here. Chinese version: [CHANGELOG.md](CHANGELOG.md).

## [0.10.21] - 2026-12-30

### Changed
- **The declared range now names the 0.4.1 prerelease line**: a 0.4.1-alpha.1 step was added, so later 0.4.1 prereleases are covered by the declaration as well.
- **Supports DSH 0.4.0-rc.2 and 0.4.1-alpha.1**: no plugin code changed; the compatibility declaration registers these two versions, each verified in an isolated environment.

## [0.10.20] - 2026-12-28

### Changed
- **The declared range is now DSH 0.3.0 up to 0.5.0**: the 0.2.x entries are gone; the ceiling moved to <0.5.0-0 and the 0.4.0 prerelease line was added, so later 0.4.x updates are no longer rejected by the compatibility check.
- **Supports DSH 0.4.0-alpha.1, 0.4.0-alpha.2, 0.4.0-alpha.3 and 0.4.0-rc.1**: no plugin code changed; the compatibility declaration registers these four prereleases, each verified in an isolated environment.

## [0.10.19] - 2026-12-23

### Changed
- **Supports DSH 0.3.0-rc.5**: no plugin code changed; the compatibility declaration registers this prerelease, verified in an isolated environment.

## [0.10.18] - 2026-12-23

### Fixed
- **The curtain's top droplet landed in the middle of the conversation text**: it now stays on the lower edge of the view tab strip (Chat / Trajectory / Context …) and is no longer pulled aside by another plugin's tab strip.

## [0.10.17] - 2026-12-22

### Fixed
- **Clicking an unloaded historical turn in a long session left the interface unresponsive**: a “Loading earlier history…” notice appears while the host pages the history in, and the view jumps to that turn once it arrives.
- **A turn far behind the loaded range gave no response after one click**: the first click states how many turns back it is; a second click loads and jumps, so a large amount of history is not pulled in at once.

## [0.10.16] - 2026-12-21

### Changed
- **Supports DSH 0.3.0-rc.3 and 0.3.0-rc.4**: no plugin code changed; the compatibility declaration registers these two prereleases, each verified in an isolated environment.

## [0.10.15] - 2026-12-15

### Fixed
- **DSH 0.3 prereleases could be reported as incompatible**: the compatibility declaration now names the 0.3.0 prerelease line explicitly, so the DSH 0.3.0 release candidates load normally.

## [0.10.14] - 2026-12-14

### Changed
- **Supports DSH 0.3.0-rc.2**: no plugin code changed; the compatibility declaration registers this prerelease, verified in an isolated environment.

## [0.10.13] - 2026-12-13

### Changed
- **The chat's own turn navigation overlapped the panel**: while the side panel is enabled, DSH's own turn-navigation lane is hidden and the panel's indicator is the only one; with the curtain-only view the official lane is shown again.
- **A right-docked panel kept a gap from the edge**: the panel and its collapsed handle now sit against the conversation's right edge, mirroring the left dock.

## [0.10.12] - 2026-12-12

### Changed
- **The declared range now reaches DSH 0.4.0**: the ceiling moved from <0.3.0-0 to <0.4.0-0, so 0.3.x updates such as 0.3.1 are no longer rejected by the compatibility check.
- **Supports DSH 0.3.0-alpha.1 and 0.3.0-rc.1**: no plugin code changed; the compatibility declaration registers these two prereleases, each verified in an isolated environment.

## [0.10.11] - 2026-12-09

### Changed
- **Supports DSH 0.2.3-alpha.3 and 0.2.3-alpha.4**: no plugin code changed; the compatibility declaration registers these two prereleases, both verified in an isolated environment.

## [0.10.10] - 2026-11-22

### Changed
- **Supports DSH 0.2.3-alpha.2**: no plugin code changed; the compatibility declaration registers this prerelease, verified in an isolated environment.

## [0.10.9] - 2026-11-18

### Changed
- **Supports DSH 0.2.2-rc.5**: no plugin code changed; the compatibility declaration registers this prerelease, verified in an isolated environment.

## [0.10.8] - 2026-11-18

### Changed
- **Supports DSH 0.2.2-rc.4**: no plugin code changed; the compatibility declaration registers this prerelease, verified in an isolated environment.

## [0.10.7] - 2026-11-13

### Changed
- **Supports DSH 0.2.2-rc.3**: no plugin code changed; the compatibility declaration registers this prerelease, verified in an isolated environment.

## [0.10.6] - 2026-11-12

### Changed
- **Supports DSH 0.2.2-rc.2**: no plugin code changed; the compatibility declaration registers this prerelease, verified in an isolated environment.

## [0.10.5] - 2026-11-05

### Changed
- **Supports DSH 0.2.2-rc.1**: no plugin code changed; the compatibility declaration registers this prerelease, verified in an isolated environment.

## [0.10.4] - 2026-11-04

### Added
- **Choice of views**: a new "Views" setting switches between panel + curtain, panel only and curtain only; with "curtain only" the docked panel is no longer built.
- **Position indicator**: a column of ticks and a slider on the right of the outline shows how far into the conversation you are; the style is either a bar or a soft band, and clicking a tick jumps to that section.

### Changed
- **The declared host range now starts at 0.2.1-rc.2**: earlier prereleases are no longer listed as supported.
- **In the curtain the outline and the position indicator travel as one column**: the column is centred and moves with the search and bookmark sidebars, so the indicator stays beside the outline.
- **The "auto-load history" setting is gone**: history loads one page each time you reach the top, with no switch.
- **Reaching the top loads one page per arrival**: the wheel and the slider follow the same rule, matching the host's own "load earlier".

### Fixed
- **Translucency stayed off for good on a slow device**: after it has been switched off automatically, turning the switch back on now takes effect.
- **Dragging the slider to the top left it stuck there**: it can be dragged back down again.
- **Unloaded rows appeared while scrolling up**: a page no longer leaves placeholder rows behind.

## [0.10.3] - 2026-10-28

### Changed
- **Supports DSH 0.2.1-rc.3, 0.2.1-rc.4 and 0.2.2-alpha.2**: no plugin code changed; the compatibility declaration registers the three prereleases, all verified item by item in an isolated environment.

## [0.10.2] - 2026-10-22

### Added
- **A bookmarks panel on the curtain**: the curtain's toolbar has a bookmarks button on the left, beside the settings button; it slides in from the right in the same drawer the search uses, and the outline stays where it is instead of being replaced.

### Changed
- **The theme colour reaches more places**: hovering an entry paints its hierarchy guide in the theme colour, the search box takes it as a focus border, the hover preview card carries a theme-coloured bar on its reading side, and a pinned card's ring gets a filled core in the same colour.

### Fixed
- **The theme colour came out black in a light theme**: with blue chosen, the plugin borrowed the host's accent colour, which is near-black ink in a light theme — so the guides, the search border, the card's bar and the pin's core all turned black. All six colours now use values of the plugin's own.
- **The curtain's landing bounce opened an unblurred seam along its top edge**: the settle now stretches downward from the top edge, so the top never leaves the line it hangs from.

## [0.10.1] - 2026-10-21

### Fixed
- **Collapsing and expanding used to land on different spots**: the place the panel came to rest and the place it reappeared from differed slightly; both now sit on the same line.
- **A narrow window left a strip of the panel behind**: on a narrow window the collapsed panel kept a visible edge; it now clears away completely.
- **The collapsed handle did not line up with the panel's edge**: the handle sat a little to one side of the panel edge; the two now share a line.
- **On the right dock the outer shadow arrived before the content**: while expanding, the halo around the panel showed before the content underneath it; both are now clipped together, and the halo settles once the slide is done.

### Changed
- **A panel wider than the space available now narrows instead**: when the window cannot hold the width that was chosen, the panel narrows sideways and stays against the conversation area's edge rather than being pushed away from it; a wider window brings the chosen width back.

## [0.10.0] - 2026-10-19

### Added
- **Theme colour**: a new card row offers blue, red, yellow, green, purple and pink; selection states, the current group, search highlights and focus rings all follow it. Blue, the default, looks exactly as before.
- **Translucent surfaces**: on by default — the curtain blurs the conversation behind it, and the panel and preview card let the background through. The "see-through" control in the same section adjusts both surfaces at once. Switched off automatically, and remembered, when the device cannot hold its frame rate.
- **Curtain height**: drag the short bar on the curtain's bottom edge to change its height; the value is remembered.
- **Bookmarks**: right-click any entry to save it, and a theme-coloured bookmark tab appears at the left of that row. The star button in the title bar switches the list to bookmarks only; they are kept per conversation, in this browser.
- **Entry menu**: right-clicking an entry offers jump to this section, add bookmark, copy heading, copy the levels below it, pin the preview and jump to the end of the section. The time row takes the same menu, without the preview and copy-heading entries.
- **Hierarchy guides**: entries below the first level carry a hairline in front of them, so the nesting is readable at a glance.
- **Plugin card icon**: the plugins list and the card show this plugin's own icon.

### Changed
- **Corners and edges**: larger corner radius on both surfaces; a hairline highlight along the panel's top edge, a shadow on its conversation side, and the outline list now fades out at the bottom instead of ending on a hard line.
- **Day labels**: no longer pinned over the content; a day strip above the list, as translucent as everything else, shows the day you have scrolled to.
- **The current group's** accent bar fades out towards the bottom instead of ending on a hard edge.
- **Hovering an entry** nudges it slightly; the curtain now settles with a light bounce instead of stopping dead.
- **A resting panel** no longer dims enough to hurt reading.
- **Supports DSH 0.2.1-rc.1 and 0.2.1-rc.2**: no plugin code changed; the compatibility declaration registers the two new prereleases, both verified item by item in an isolated environment.

## [0.9.5] - 2026-10-16

### Changed
- **Supports DSH 0.2.1-alpha.3, alpha.4 and alpha.5**: no plugin code changed; the compatibility declaration registers the three new prereleases. Tested item by item in an isolated environment (a clean host start, a single entry in the configuration, the plugin-page groups and the card's name and description, the toolbar settings button landing on the card's settings page, the four search scopes and the search-history strip, no console errors).

## [0.9.4] - 2026-10-12

### Fixed
- **An edge remained visible after collapse**: a small part of the panel or its shadow could remain visible at the dock edge after collapsing. The panel and its shadow now disappear together at the dock edge.

## [0.9.3] - 2026-10-04

### Changed
- **Supports DSH 0.2.1-alpha.1 and 0.2.1-alpha.2**: no plugin code changed; the compatibility declaration registers the two new prereleases. Tested item by item in an isolated environment (a clean host start, a single entry in the configuration, the plugin-page groups and the card's name and description, the toolbar settings button landing on the card's settings page, the four search scopes and the search-history strip, no console errors).

## [0.9.2] - 2026-10-04

### Changed
- **The card showed the package name only**: the installed card's name line showed just the package name. It now reads "对话大纲（dsh-quick-toc）", or "Conversation Outline (dsh-quick-toc)" in an English interface.

## [0.9.1] - 2026-10-03

### Fixed
- **The settings entry sat in the Official group**: the Plugins page listed this plugin's settings entry among the official plugins. The complete settings now live on this plugin's own card in the Installed group, the official group no longer shows this plugin, and the card's title and description ship with the package.

## [0.9.0] - 2026-10-03

### Added
- **A settings button**: the panel's first button opens this plugin's own settings page — the language, heading levels, outline density and the rest are one click away from the panel.
- **Search history**: an empty search box lists the words recently searched for; one tap searches the word again, and the list can be cleared at any time.
- **Outline density**: the settings card gains an "Outline density" row — "Comfy" keeps the current spacing, "Compact" tightens the rows so more entries fit on screen.

### Changed
- **A slimmer toolbar**: the side panel's top bar keeps four buttons and the curtain's keeps three. "Questions only" moved into the search scope (Title → Prompts → Full text → Session), the curtain opens from the water-drop handle on the top edge, and the heading levels are picked in the settings card.
- **Panel outer shadow**: the side panel carries a soft outer shadow (white in a dark theme), so it sits above the conversation; collapsing and expanding still tuck in and out of one line, hard-edged.
- **Smoother scrolling in long sessions**: outline entries off screen are no longer laid out or painted, so scrolling a very long session no longer stutters; the entries stay in place and jumping, keyboard navigation and hover previews are unaffected.

### Fixed
- **The curtain did not open where the reader was reading**: the side panel followed the conversation but the curtain landed somewhere else. Both surfaces now agree — opening the curtain lands on the turn being read.
- **The auto-follow occasionally lagged behind**: scrolling the conversation sometimes left the outline's highlight and list a step late. The follow now keeps up.
- **Typing a search froze the interface for a long time**: in a long session, entering search terms could stall the page for a long while, at times leaving the browser unresponsive. Results now appear as you type.
- **The outline was occasionally blank while a surface opened**: opening the side panel or the curtain could show an empty list that only filled in once the surface had landed. The list now paints the whole way in.
- **The curtain's bottom edge lacked separation**: with the curtain down, its bottom edge nearly merged with the conversation below. The bottom edge now carries a clear line and a soft outer shadow at the bottom.
- **The curtain did not reach its side edges**: a thin sliver of background showed between the curtain and the edges beside it. The curtain now runs edge to edge.

## [0.8.2] - 2026-09-29

### Changed
- **DSH 0.2.0-rc.2 support**: no code changed; the new prerelease is registered in the compatibility declaration. An isolated environment was exercised point by point (the host starts without a warning, the Plugins page entry and its configuration card, the card's write landing in the settings document, the outline panel's hover and pin, a clean console).

## [0.8.1] - 2026-09-29

### Fixed
- **The pin on the hover preview could not be clicked**: moving from an outline row towards the card started the fade first, so the card was gone before the pin was reached. Leaving a row now only arms the close, and reaching the card cancels it.

### Changed
- **The collapsed handle took room from the text in a narrow window**: below a 760-pixel conversation column the collapsed side handle slides back into the divider; the droplet above stays as the way into the outline, and the side handle returns when the window widens.

## [0.8.0] - 2026-09-29

### Changed
- **The hover preview can be pinned**: a pin button on the card keeps it on screen after the pointer moves away, and its text can be selected; click the pin again, press Escape or click elsewhere to drop it. One pinned card at a time, and it stays where it was put.
- **Two previews side by side**: while a card is pinned, hovering another row opens a second card next to it — on whichever side has more room — so two places can be compared.
- **A context menu on outline rows**: right-click a heading row for "Pin this preview / Unpin" and "Jump to the end of this section".
- **Cards and menus animate in and out**: the pinned card, the hover preview and the row menu all fade in and out instead of appearing or vanishing instantly.

## [0.7.14] - 2026-09-28

### Changed
- **The compatibility section keeps no explanatory text**: only the version table remains, with the declared host range and the prerelease notes gone as well; the table's latest marker no longer sits on 0.7.12.

## [0.7.13] - 2026-09-28

### Changed
- **The compatibility section keeps only the version table**: the README no longer spells out the declared host range, how prereleases are handled, the per-release verification or the market's rules; those notes stay in the changelog and the repository's own archive.

## [0.7.12] - 2026-09-28

### Changed
- **DSH 0.2.0-rc.1 support**: no code changed; the declared host range now reaches into 0.2.x, because a ceiling below 0.2.0 makes DSH's compatibility preflight refuse to load the plugin. An isolated environment was exercised point by point (the host starts without a warning, the composed config holds one entry for this plugin, the Plugins page entry and its configuration card, the card's write landing in the settings document, a clean console).

## [0.7.11] - 2026-09-28

### Changed
- **The three pointer triangles now have rounded corners, and the dock toggle's is as large as the other header icons**: the triangles on the side handle, the droplet on the tab strip and the dock toggle were sharp-cornered, and the toggle's was noticeably smaller than its neighbours; all three now share one rounded outline and the toggle's matches the header icons.

## [0.7.10] - 2026-09-28

### Fixed
- **The droplet handle appeared with no animation while the system asked for reduced motion (Windows' "animation effects" switched off)**: once the curtain retracted the handle simply appeared, with none of its growth out of the view-tab strip's lower line, even though the same handle was animated when it went away. It now animates in both directions.

## [0.7.9] - 2026-09-28

### Fixed
- **The curtain had no drop or retract animation while the system asked for reduced motion (Windows' "animation effects" switched off)**: it appeared and vanished with no movement at all. The curtain now always plays both.

## [0.7.8] - 2026-09-27

### Changed
- **DSH 0.1.7-rc.2 is supported**: it shares the whole plugin interface with rc.1 (the configuration card still registers into `plugins.item`, `plugins.bundle.config` and the rc line's `settings.plugin.item`, the settings service is still `configForms`, and the Plugins page's slot contract is byte-for-byte rc.1's), so no code change was needed; it was exercised point by point in an isolated environment (host boot, plugin status, the Plugins page's entry and card, a card write landing in the settings document, sessions, panel and curtain).

### Fixed
- **Opening the curtain's search column no longer re-lays out the outline every frame**: the column used to transition its own width, and because the outline is the flex item next to it, every frame re-laid out the whole rendered list (measured on a 34-row list: one width step per frame, ~18ms frames and a 76ms first hitch; the cost grows with the list). The layout now flips once and the movement rides on a transform (the column slides in from off the right edge while the outline is flipped back to where it sat and released), which measured under 32ms for the first frame, with the resting geometry unchanged.

## [0.7.7] - 2026-09-27

### Fixed
- **On the 0.1.7 line the Plugins page had no configuration entry for this plugin**: 0.1.7 removed the whole Settings → Plugins → Plugin configuration page, leaving the configuration card on the bundle page alone (`plugins.bundle.config`, keyed on the npm package name), with no entry for this plugin in the Plugins page's Official group — the settings were unreachable from there. The package now also registers `plugins.item` (`id` `quick-toc`, `order` 50, titled after the panel), and opening that entry shows the card already expanded (both 0.1.7 seats render it with a `view`, so the card starts open there; the rc line's Plugin configuration cell passes no props and keeps the collapsed card list).
- **Opening the curtain could play its whole drop animation before any of it was seen**: opening the curtain re-lays out the list at the curtain's width, and on a long session that commit is itself a long task, so an animation clock started together with it had already run its 0.46s by the first painted frame (0.7.4 fixed another cause of the same failure: the auto-loader pulling the whole session in at once). The animation is now re-armed once the open state is in the DOM — that layout finishes first, the clock starts after it.

## [0.7.6] - 2026-09-24

### Fixed
- **On the 0.1.7 line the settings card's writes only reached the browser**: before the host's settings document had arrived (on a profile whose entry id differs from the candidate names) the plugin bound a form that does not exist — the card opened and took clicks, but every write fell back to the browser mirror with the settings document untouched and no console error. It now waits for the document, and a host that never serves one still gets the card after 4 seconds (the browser mirror, its documented fallback layer).

## [0.7.5] - 2026-09-24

### Changed
- **DSH 0.1.7-rc.1 is supported**: it is the 0.1.7 interface set moved onto the rc channel and shares its settings service and configuration-card slots with 0.1.7-alpha.x, so no code change was needed; it was exercised point by point in an isolated environment (host boot, panel, curtain, Esc, dock switch and collapse).
- **The declared compatibility floor moved to 0.1.5-rc.3**: the older 0.1.5-rc.1 and 0.1.5-rc.2 are no longer declared (`engines.dsh` and both peer ranges follow), and the README's compatibility table matches.
- **The loader row id now equals the settings namespace** (`quick-toc` to `dsh-quick-toc`): from DSH 0.1.7 on, settings are addressed by profile entry id, and an id that does not match the namespace the plugin registered leaves an existing installation's saved preferences unreadable in the import file. With matching names this package can also live in the profile's `dsh.profile.bundles` (0.1.7's plugin manager only offers a configuration page for packages listed there), but **never together with a profile-patch `insert:` of the same name** (that makes the host refuse to boot).

## [0.7.4] - 2026-09-23

### Fixed
- **Opening the curtain had no animation on a long session**: opening the curtain made the outline's own auto-loader pull the whole session in at once (measured: DOM nodes 1365 to 46150, single long tasks of 275-897ms), so the curtain's 0.46s drop was over before a frame of it could paint. Automatic loading now requires a real reader gesture (a wheel tick on the list, a key on the panel, a press on the list); a geometric coincidence (a short list that happens to fit, a freshly opened curtain, a resized window) is no longer treated as a load request.
- **Switching the dock made the panel disappear on one side and slide in from the other**: the switch moved `left`, which is not in the transition list, so the box teleported while only the offset was tweened. The panel now always sits on one fixed anchor, and its open, collapsed, either-dock and curtain-handoff positions are all offsets on that anchor, so a dock switch is a pure translate animation.
- **The collapsed panel came to rest left of the position it opens from (8px on the left dock)**: the collapse clip was a fixed panel width (plus 8px on the left dock) while the box actually travelled a panel width plus 16px, so the visible edge drifted. The clip now matches the travel, which keeps the visible edge on the panel's own open edge line all the way out, the same on both docks.
- **A collapse occasionally came to rest in the wrong place**: the host re-measures the conversation area while the collapse is running, which moves the line the panel aims at (measured: the tuck-in landed at 1396 instead of 1526). The open-to-closed step now freezes the geometry that collapse started with; the next open reads the area afresh.

## [0.7.3] - 2026-09-23

### Changed
- **Compatible with DSH 0.1.5-rc.3 and 0.1.7-alpha.2**: both new releases were exercised point by point (the panel and the curtain, row jumps and older-history loading, the title/full-text/cross-session searches, switching sessions from a cross-session hit, the configuration card, and the settings document's reads and writes) with no code change needed; the compatibility declaration and the README's compatibility table follow.
- The implementation notes now cover both host lines: the settings service and the configuration-card slot are each described for the rc line and for the alpha line (previously only the rc one was written down).

## [0.7.2] - 2026-09-22

### Added
- **Curtain scale**: the settings card gains a "Curtain scale" slider (50%-200%, 5% steps) that scales the text, icons and buttons inside the curtain while the curtain's own size stays as it is; it is independent of the panel scale. The curtain's content starts one notch smaller than before — 100% on the slider is 90% of the previous size.
- **DSH 0.1.7-alpha.1 support**: one installed package now works on both 0.1.5-rc.x and 0.1.7-alpha.x, using whichever settings interface, configuration-card slot and session-switch call the running host actually offers; tested on both 0.1.5-rc.2 and 0.1.7-alpha.1.

## [0.7.1] - 2026-09-19

### Added
- **A "back to where I scrolled to" floating button**: closing the panel or the curtain records the row at the top of the list, and opening that surface again shows an upward button in the upper-right corner that returns to it. The two surfaces record separately, and the button disappears after one use or once the list is scrolled back there.

### Changed
- **Opening the panel or the curtain puts the row being read at the top of the list** (previously only the curtain did this, and the panel showed the position last left in it).
- **The panel's collapse and expand animate a position offset** instead of reflowing the whole panel frame by frame, so the collapse animation no longer distorts in long sessions.
- **The top icons' geometry and line weight are adjusted**: the curtain button is a horizontal rectangle with a downward arrow, the level filter and "questions only" lines are heavier, and the ✕ and magnifier no longer shift their icon to compensate.
- The "remember reading position" and "auto-load history" rows in the settings card no longer show a description.

### Fixed
- **Loading older history is slow**: an unloaded placeholder row in view now loads that turn in one step, and pages are pulled one at a time only near the prefetch range; a loading state is no longer misreported as the earliest message.
- **The view is pulled back when older history loads while scrolling up**: height compensation completes in the same frame as the content change, anchors on the first loaded row in view, and also covers pages the host loads itself.
- **The panel becomes sluggish after a while**: auto-follow no longer measures every message in the session.
- **Loading older history moves the middle conversation upward**: the conversation area is no longer lifted before paging.
- **One upward scroll can load several pages in a row**: the prefetch test now starts from the nearest placeholder row in view and includes hysteresis.
- **The curtain opened with the list slightly above the end, upward jumps landed inaccurately, and opening scrolled down from the top**: these now follow one rule, with the row being read aligned to the top of the list instantly.
- **The top droplet kept a visible sliver when pressed fully down and then disappeared at once**: pressing it fully down now sinks it into the divider line.

## [0.7.0] - 2026-09-19

### Added
- **A full-width "curtain" outline**: a droplet handle in the tab strip at the top of the conversation expands the outline across the full width below the tab strip, at the remaining height of the conversation area, with rounded lower corners and without covering or dimming the conversation. Clicking any row, pressing Esc or using the ✕ at the upper right collapses it, and the "curtain" round button in the panel header is another entry point. It moves the panel itself into the container, so paging, search, hover previews, the keyboard cursor and the reading position are all the same set.
- **Wide typography in the curtain**: a row has three parts, a level badge, a larger heading and the opening of that section's body, and the level filter lays out on one line. Clicking the magnifier expands the search column from the right.
- **A "jump to the end of this section" button on each row**: with the pointer on a heading row, a group header or a search result, a round button appears at the right end and jumps to the end of that section (a heading row stops before the next heading of the same or higher level, a group header at the end of the turn).
- **Cross-session search**: a third search scope, "sessions", searches other sessions' bodies through the host's full-text index (bodies only, at most 20 hits at a time); clicking a result switches to that session and continues the search there. Sessions that cannot be opened are skipped and counted, and a host without the index says so.
- **A remembered reading position per session** (on by default): reopening a session returns to the turn read last, and the record carries a seq so the turn is loaded automatically when it is outside the conversation window. The position is stored on this machine only and is not restored after half an hour.
- **Keyboard navigation**: ↑/↓ move the cursor through the outline, Enter activates the current row, Home / End go to the first and last rows and Esc collapses the panel; it works right after clicking anywhere in the panel, with no Tab needed.
- **Questions only**: a speech-bubble button in the header folds the outline down to each turn's time and the first line of the prompt; the switch cross-fades, and the level filter is unavailable while it is on.

### Changed
- **The collapsed edge handle slides in along the edge**: expanding fades the handle out first and then slides the panel in, and collapsing slides the handle back clipped by the edge.

### Fixed
- **The panel no longer covers other plugins' overlays**: the layers sit in a gap in the application's stacking order (handle 12, panel 14, curtain 16, hover preview 18), above the conversation content but below host and plugin overlays.

## [0.6.3] - 2026-09-15

### Fixed
- **The configuration card's expand arrow does not match the host's**: the text character `⌄` used before is thinner than the host's 14×14 icon and shifts position when rotated; it is now the host's inline SVG arrow, flipping around its own centre.

## [0.6.2] - 2026-09-15

### Added
- **A vertical position for the collapsed handle**: the settings card gains a slider (0%–100%, 1% per step) that decides the handle's height in the conversation area once the panel is collapsed: 0% at the bottom, 100% at the top, 50% by default.

### Changed
- **Writing a default value counts as "not customized"**: a field returned to its default leaves the settings user layer, and its "customized" and reset marks disappear.

### Fixed
- **A panel size sometimes cannot be saved**: the size write is debounced by 0.4 seconds while the ledger was marked when the write started, so a second adjustment within 0.4 seconds cancelled the pending write and that size was never saved again. The ledger is now marked only when the write happens.
- **A small panel size cannot be saved**: the read-back floor (180×160) did not match the drag floor (120×60); both are now 120×60.
- **The first height drag jumps while the height is "auto"**: the drag starts from the panel's measured height.

## [0.6.1] - 2026-09-15

### Added
- **A panel scale slider**: the settings card gains "Panel scale" (50%–200%, 5% per step), scaling the panel's content while the panel's own size stays as dragged. Dragging updates the readout only, and the setting is written when the pointer is released.
- **A header for narrow panels**: the four buttons stay on one line, the empty middle gives way first, and once the row is full it scrolls sideways while the grey grab bar above fades out.

### Changed
- **The jump animation goes back to the browser's own smooth scrolling**, advanced on real time so its duration is the same on 60Hz and 240Hz screens; the target is re-aimed when it moves mid-flight or the animation is interrupted, and frame-by-frame drawing remains only for a browser that executes the call as an instant jump.
- **Panel size limits are removed**: only the floor of 120px wide / 60px high, still enough to drag the panel back, remains.

### Fixed
- **Long jumps are too fast on a 240Hz screen**: the old animation was timed in frames, only about 190ms at 240Hz; it is now timed on real time and independent of the refresh rate.
- **The panel returns to its original size after being dragged**: changes sent out and changes adopted from outside shared one ledger, so a settings write during a drag pulled the panel back with a not-yet-saved value. The two paths are now accounted separately.

## [0.6.0] - 2026-09-14

### Added
- **A bilingual interface**: the language setting offers "follow the host" (default), `中文` and `English`; Chinese timestamps keep the Chinese forms (昨天 / 前天), and English uses `yesterday` and a date form.
- **A plugin configuration card**: the "Conversation Outline" card under **Settings → Plugins → Plugin configuration** manages the language, default docked edge, heading levels shown, fuzzy search, hover preview and diagnostic switch in one place; changed fields are marked "customized" with an individual reset.
- **The panel and the card stay in sync in real time**: both read and write the same preferences, so a change on either side takes effect on the other without a reload.
- **Preferences are saved to DSH settings**: they are written to the host settings document, with a local mirror for pages that cannot write settings; local values from 0.5.x are imported once when the host layer first answers.

### Changed
- **Long jumps have their animation back**: drawn frame by frame by the plugin and timed by duration rather than frames, re-aiming at the target every frame and re-checking the landing briefly, so a cross-page jump no longer stops halfway.
- **The outline fills a taller panel**, leaving no blank space below the newest group.
- **The "currently reading" blue box fades in and out over 0.4 seconds.**
- **Top offset, width and height leave the settings** and can only be adjusted by dragging.
- **Preference writes are merged**: instead of writing on every pointer move, changes are merged and saved after a short delay; the diagnostic switch moves into the settings card and prints as soon as it is on.

### Fixed
- **The panel crashes in some conversations (React #310)**: the number of hooks differed between renders, taking the panel and its slot down; it is now split into a hook-free outer guard and an inner component.

## [0.5.1] - 2026-09-13

### Added
- **A "back to the bottom" floating button**: it appears while the list is not at the bottom, returns to the newest row when clicked and hides once the bottom is reached.
- **Turn times carry a date**: yesterday and the day before are labelled as such together with the time, and anything older shows `YY-MM-DD HH:MM`, decided by calendar day.
- **Errors from failed turns are shown**: turns such as request timeouts or upstream errors show a `Request failed` row with the host's error text under the group header; clicking it jumps there, and the error text is searchable.

### Changed
- **The header now has two buttons per side** (left: level filter and dock toggle; right: search and collapse), and the three-bar mark on the left is gone.
- **The level filter popup is left-aligned with its button.**
- **The mount diagnostic log is silent by default**; set `dsh-quick-toc.debug` to `1` and reload to print it.
- **Long jumps land instantly**, with a brief check after landing.

### Fixed
- **Failed or aborted turns are mislabelled as "Not loaded"**: these turns now count as loaded, and a failed turn also shows its error row.
- **Loading earlier messages from the outline brings the conversation back to the newest turn**: the conversation is moved out of the stick-to-bottom zone before paging.
- **A heading-less turn's group header is formatted unlike the other group headers**: all group headers now share one style.

## [0.5.0] - 2026-09-12

### Added
- **A whole-session turn index**: with the host projection the outline covers the entire session, unloaded turns carry a "Not loaded" mark and the host's preview, and clicking one loads that turn and scrolls to it.
- **Row subtitles**: the first sentence of each section's body is shown under the heading, so headings with the same title can be told apart.
- **Hover previews**: with the pointer on a heading row for about 0.26 seconds a card appears with the title, time, heading path and the section's opening, on the left when the panel is docked right.
- **Search normalization (always on)**: differences in letter case, full-width and half-width forms and whitespace count as the same match.
- **A "fuzzy" switch**: a query also matches keywords with a little other text in between, and the state is remembered.
- **Unloaded turns are searchable too**: full-text search also covers their preview text.
- **Edge hints**: the search results say that earlier messages can be loaded, and scrolling past the oldest or newest point flashes a hint at the bottom of the panel for about 2.6 seconds.

### Changed
- **Auto-follow tracks more promptly**: the artificial delay is gone, positioning is instant and the highlight transition is shorter; following no longer depends on the scroll container captured at mount, listening on the document in the capture phase and re-querying on every run.
- **The turn being read is marked with a closed blue box**, the other turns are dimmed less, and the panel's idle opacity is raised to 0.72.
- **A heading-less turn's time row is promoted to body-level font size and weight.**
- **Active-state colours are unified into a single colour source.**
- **The "load earlier" trigger on upward scrolling is throttled**, avoiding repeated paging.
- **Interface strings are unified into one string table**, preparing for the later bilingual interface.

### Fixed
- **After jumping with the turn rail beside the conversation, the outline no longer follows or lights up** (the scroll listener was bound to a container that had been replaced): it now listens on the document in the capture phase and re-queries the container.
- **A turn with no Markdown headings is not marked as "currently reading"** (the map only registered messages that carry headings): every node of the turn is now registered.

## [0.4.0] - 2026-09-11

### Added
- **A search result list**: with a query present the outline switches to a result list (highlighted heading, heading path, turn time, repeat count, plus a snippet in full-text scope) with the newest hit at the bottom, and clicking a row makes that hit current, highlighting and scrolling to it in the conversation; Enter stepping through `n/N` remains.
- **Sticky group headers**: the current turn's group header is pinned to the top of the panel.
- **A collapsible level-filter row**: the "levels" button in the header hides and shows the `1`–`6` row.
- **A position breadcrumb**: the top of the panel shows the path of the section being read, and clicking it jumps there.
- **A heading level filter**: the `1`–`6` chips are independent and can be combined freely; switching all of them off restores all six levels.

### Changed
- **Performance**: heading parsing and text extraction are cached per node, so a streaming update recomputes only the nodes that changed.
- The group header (time row) click now jumps to the start of that turn's model answer.
- Compatibility with DSH `0.1.5-rc.1` and `0.1.5-rc.2` is declared.
- `countOccurrences` gains an empty-query guard.

### Fixed
- **The first load does not locate the newest turn**: the effect's dependencies were written before its declaration, so it ran only once.
- **The position recorded after dragging the top bar is the one from before the drag**, and the panel returns to its old place after a reload.
- **A second hit inside the same text node is not highlighted**, and jumping to it scrolls without highlighting.
- **`#` lines inside fenced code blocks are treated as headings**, shifting the numbering of the real headings after them.

## [0.4.1] - 2026-09-12

### Changed
- **The level filter becomes a popup**: a round button in the header opens an H1–H6 picker from the button's centre that shrinks back and fades when closed, so it no longer occupies a row of its own.
- The position breadcrumb row at the top of the panel (added in 0.4.0) is removed.

## [0.3.3] - 2026-09-10

### Added
- When the middle column switches to another view, the outline panel and the edge handle fade out, and they fade back in on the conversation view.

### Changed
- Compatibility is declared for DSH `0.1.5-rc.1` only.
- The README adds notes on search and jumping, and the compatibility table lists the supported DSH version of the last two releases.
- The changelog is split into Chinese and English files, and release descriptions take the Chinese section by default with the English one folded below.

## [0.3.2] - 2026-09-08

### Changed
- Documentation pass: the README's compatibility table and feature list are updated, and the npm description mentions keyword search and in-chat highlighting.

## [0.3.1] - 2026-09-08

### Fixed
- The panel and the collapsed handle no longer float above DSH overlays (z-index set to 500).
- Circular controls are true circles again on DSH 0.1.5-rc.1, whose theme's `corner-shape` turns a 50% radius into a rounded square corner.

### Changed
- Compatibility declarations now include DSH `0.1.5-rc.1`.

## [0.3.0] - 2026-08-24

### Fixed
- Compatibility with DSH 0.1.2-rc.1: loading no longer fails because `dsh-client-runtime` was removed, and runtime hooks are injected through the props of the session-scope slot.
- Conversation data access moves from `useSession` to the session-scoped `useChat`.
- The panel mounts into the session-scoped `conversation.input.overlay` slot, fixing a child slot that always rendered empty.

### Changed
- `dsh.client.inject` now lists `dsh-client-ui-chat` / `-conversation` / `-layout` instead of the removed runtime package.
- The unused `sessions` service is removed from the client inject list.

### Added
- Version guard: `dsh.compatibility.dshReleases` and `engines.dsh` are declared for the market's install-time compatibility preflight, the related DSH packages are constrained with peerDependencies, and the panel degrades gracefully when the `chat` hook is unavailable.

## [0.2.2] - 2026-08-24

### Added
- Keyword search: the magnifier opens a search box, Enter steps through matches with an `n/N` counter, and Esc or a second click on the magnifier closes it.
- A search scope switch: headings only, or user messages and AI reply text as well.
- In-chat highlighting: matched keywords are highlighted in the conversation, and the current match is marked separately and scrolled to the upper middle of the viewport.
- Every occurrence within one message counts towards `n/N`.
- A heading-less turn also gets its own time entry, and all group headers show that turn's first-line preview.

### Changed
- The collapse animation is the same for both docks (clipped along the sidebar or screen edge, shadow removed).
- Inactive outline groups are dimmed to 0.6 opacity.

## [0.1.1] - 2026-08-17

### Changed
- The release process also uploads a stably named tarball (`dsh-quick-toc.tgz`), so that `/releases/latest/download/` always points to the newest version.

## [0.1.0] - 2026-08-17

### Added
- A turn-grouped outline: each user message and the AI replies that follow it form one group, and the group header shows the group's end time.
- Auto-follow highlighting: turns inside the conversation viewport light up in the outline, and the outline scrolls to keep them visible.
- Smooth jumps: clicking a heading scrolls smoothly to that heading's place in the conversation.
- Dock left or right, drag to resize, and collapse into an edge handle.
- The scrollbar follows the dock side, left when docked left and right when docked right.
- Paged rendering: the newest groups are shown by default, and scrolling up loads older groups.
- Automatic "load earlier": at the top with everything loaded, the outline clicks the conversation's own load button.
- Group header time jump: clicking the time label jumps to the start of that turn.
- Markdown-aware headings: `**bold**`, `*italic*`, `` `code` ``, `[links](url)` and `~~strikethrough~~` are stripped.
- Panel state (dock side, position, size) is persisted, with automatic migration from older key names.
- The panel hides itself when the conversation has no headings, and light and dark themes are supported.

### Published
- npm: `dsh-quick-toc@0.1.0`
- GitHub: `LyaxZ/dsh-quick-toc`, with an automatic release workflow (push a tag, npm pack, release asset).
