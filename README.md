# Gapline

**Can you get to your next class?** Gapline checks the time between commitments, finds the fastest allowed route and suggests the fewest section changes that make the whole day work.

[Open the planner](index.html) · [Watch the 2:50 walkthrough](demo/watch.html) · [Read the transcript](demo/TRANSCRIPT.md) · [Check the evidence](docs/EVALUATION.md)

![Gapline’s fictional campus with the ten-minute Birch Hall to East Lab transfer marked two minutes and thirty seconds short](demo/cover.png)

## Start in a browser

Extract the entire folder and open **index.html** in a modern browser. Keep the files together. No installation, account, API key, server or internet connection is needed. If you are viewing source on a hosting site, download and extract the code before opening it.

### Try Tuesday in under a minute

1. Linear Algebra ends at 09:50. Materials Lab starts at 10:00. The classes don’t overlap. Select the first gap, then **Route details**. The crossing takes 10m 30s including the lift wait. Add two minutes to settle in and the student is **2m 30s short**.
2. Choose **Test a closure**. Losing the Quad lift adds 4m 25s. Losing the lab entrance would break two transfers. Close the preview without changing anything, or choose **Try** and then **Undo**.
3. Choose **Review fix**. Two of six schedules work. Compare the later lab with the same-time Commons section. Both change one class. Commons leaves 4m 5s after the tightest crossing, compared with 3m for the later lab. Choose **Best fit → Apply fix**.
4. Select another gap to see the changed route. Try **Examples → Lab day** for a problem that needs two coordinated changes. **Lift outage** shows why a lock can block every plan.

## Plan your own day

- Open **My campus**. Give places short names. Enter measured two-way travel times, including waits. Mark paths that require stairs. A pair of places can have both a step-free path and a stair shortcut. Unknown links stay absent. The solver can chain known links.
- Choose **Start my day**, then **Add class** for each class, shift or meeting. Times are local and must start and end on the same day. Add optional sections only when they really exist. The first row is the current choice. Lock it to keep it fixed during repairs.
- In **Route settings**, set your arrival buffer, stairs preference and any closed paths. Pace only affects the fictional campus. The planner treats personal travel times as fixed estimates.
- Select a gap to see travel, buffer and time left over. **Ready** is the estimated arrival plus the buffer. Exactly zero spare time is an exact fit. Missing paths and overlaps remain separate problems.
- **File → Save plan** downloads editable JSON. **File → Open plan** restores it. **Export to calendar** creates one day of class and transfer blocks after all conflicts are resolved. The date is yours to choose. Importing multiple snapshots can create duplicate calendar entries.

**Privacy.** The app runs in the tab. Reloading resets it to Tuesday. Only a file you choose to save persists. Undo retains up to 30 prior states in memory. Downloads include the labels and times you entered. Keep them private.

## How it decides

The fictional campus is a small graph of two-way links. Its route lengths are explicit data, independent of the drawing. For every allowed link, the planner rounds movement up to the next whole second and adds any fixed wait. Personal links store the whole trip time instead.

[The solver](src/solver.js) finds shortest paths using Dijkstra’s algorithm. It caches results within one calculation and recomputes after edits. Each available combination is sorted by start time and checked against the **entire day**. A repair must preserve every commitment, respect locks and satisfy every crossing. Feasible days rank by fewest section changes, most time left on the tightest crossing, least total travel, then stable option order. Only the first four are displayed.

The search accepts up to eight commitments with four sections each, at most 65,536 combinations. Personal maps support 12 places, with one link of each type per pair. A closure preview rechecks the existing schedule after removing one route segment at a time. Applying a closure makes the full section search available again.

## What was checked

A frozen set of **320 synthetic days** matched a separate shortest-path and schedule reference. Of 178 initially blocked days, 44 had a repair among the available choices. Joint search found 44. A greedy method found 33. Ten of the eleven additional repairs came from the most flexible test group. These figures describe this synthetic evaluation only. [Methods, limitations and exact reproduction](docs/EVALUATION.md).

- [Workflow checks](docs/VERIFICATION.md) include keyboard operation, narrow screens, invalid imports, real downloads and recovery after an outage.
- [Data, credits and AI use](CREDITS.md) describe what came from tools, what is synthetic and what the planner can verify.
- [Video](demo/Gapline.mp4) · [WebVTT](demo/Gapline.vtt) · [SRT](demo/Gapline.srt) · [Text](demo/TRANSCRIPT.md)

## Limits

Alder College is fictional. The app has no live campus map, enrollment feed or lift status. Excluding stairs alone cannot determine whether a path is accessible. Check route conditions, entrance access, class availability and travel times before relying on a plan. The model assumes symmetric, constant travel times and one local day. It does not cover uncertainty, recurring timetables, seat reservations or actual enrollment. No student study was performed.

## Run the checks

Use Node 22 or newer. The core tests and frozen comparison use only built-in modules.

```sh
npm test
```

The optional browser suite uses the pinned Playwright and axe-core development dependencies. Full video checks also require FFmpeg and FFprobe on your path. To set up a development machine and run every check from the project directory, use

```sh
npm ci
npx playwright install chromium
npm run check
```

The browser tests open the same local files as the instructions above. They refresh screenshots and evidence JSON. To recreate the movie and captions, use `npm run demo` with an FFmpeg build supporting libx264 and libass. Then run `npm run demo:verify`. Only the recording script adds a cursor indicator and an explanatory caption strip. The recording uses real clicks, inputs, calculated results and file downloads.
