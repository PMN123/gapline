# Reproducing the checks

Use the extracted project folder. Open [index.html](../index.html) directly for the app or [watch.html](../demo/watch.html) for a keyboard-navigable player. Both work offline. The checked environment used Node 22.20.0, npm 10.9.3, Playwright 1.64.1, Chromium 156.0.8078.4, axe-core 4.11.4 and FFmpeg 7.1.1 on macOS. Browser-device emulation tests viewport behavior, without testing a physical phone.

## Automated checks

| Command | What it checks | Evidence |
| --- | --- | --- |
| `npm test` | 33 model, solver and calendar cases, followed by a replay of 320 frozen synthetic days. Includes same-place buffers, disconnected paths, timed waits, locks and the 65,536-combination boundary. | [Protocol](EVALUATION.md) · [results](../evidence/holdout.json) |
| `node tests/browser.cjs` | Nine groups of browser checks. Uses local files and real controls. Exercises mobile widths, save/reopen, calendar bytes, edits, duplicate protection and malformed inputs. | [Browser report](../evidence/browser.json) |
| `node tests/workflows.cjs` | Twelve scripted tasks. Uses visible controls, real file chooser payloads and keyboard navigation. Covers parallel stair and step-free paths, previewing a closure, undo, long labels and a 12-place graph. | [Workflow report](../evidence/workflows.json) |
| `node tests/accessibility.cjs` | Nineteen planner and player states with zero automated violations in the checked rules. Incomplete checks are preserved in the report. | [DOM report](../evidence/accessibility.json) |
| `node tests/contrast.cjs` | Eighteen foreground and background color pairs used for map labels, captions, controls and text. Minimum calculated ratio 4.64 to 1. | [Color pairs](../evidence/contrast.json) |
| `npm run demo:check` | Replays all 26 scenes with actual clicks, fields, computed results and downloads, without encoding the film. | [Recording source](../tools/film.cjs) |
| `npm run demo:verify` | Verifies the H.264 file, decodes 2,040 frames, checks 170 seconds of continuous captions, compares SRT, WebVTT and transcript, and seeks by keyboard at 0, 111 and 162 seconds. | [Film report](../evidence/film.json) · [player report](../evidence/player.json) |

After the optional development setup in the [run guide](../README.md), `npm run check` runs the whole sequence. The tests use a temporary browser context and test file downloads. They do not open a calendar account. Import into a specific calendar product remains unverified.

### Interaction evidence

These are action counts from fixed scripts on the initial test state. A button activation, field fill, selection, file choice or keyboard press counts as one action. The scripts omit time spent deciding what to do. No one was recruited or observed. The counts do not measure satisfaction, speed or student outcomes.

| Task from the script | Actions | Observed result |
| --- | ---: | --- |
| Tuesday → Review fix → Apply fix | 2 | The smallest margin becomes 4m 5s. |
| Undo the repair | 1 | The original 2m 30s shortfall returns. |
| Preview the lift closure, apply it and undo | 3 | The shortfall grows to 6m 55s and returns to 2m 30s. |
| Open Lab day and apply both changes | 4 | All commitments fit with at least three minutes remaining. |
| Start from Tuesday and resolve Lift outage | 7 | Only an explicit unlock allows the later lab. The lift stays closed. |
| Enter two places, two link types and two classes | 19 | The default step-free route excludes the shorter stair link. |

Setup takes more input than resolving a known timetable. Saved JSON avoids entering a campus again. A next study could ask students to enter a private paper timetable locally, explain the suggested change, and identify which parts of a real route the time estimate missed. No such study has been run.

### Accessibility and inspection

The schedule offers a skip link, focus return from dialogs, keyboard-accessible controls and text for each timing status. On narrow screens selecting a transfer moves focus to the route summary. **Back to selected gap** returns to its button. The expanded map includes a complete text list of places, estimated paths and closure states. The video has visible open captions, two timed text formats and clickable transcript lines.

The automated scanner could not infer every layered SVG, dialog or label background, and it leaves a video caption check for review. The direct color-pair checks use the relevant fills and backing colors. The recording was checked at the opening, during personal map entry, after the fix and at the credits. The video is silent. These checks do not establish WCAG conformance or usability with every assistive technology. A screen-reader user study, real building access, actual route times and seat availability remain outside the evidence.

[Desktop](../evidence/desktop.png) · [Phone](../evidence/mobile.png) · [Review fix](../evidence/repair.png) · [Closure comparison](../evidence/closure.png) · [Personal map](../evidence/personal.png)
