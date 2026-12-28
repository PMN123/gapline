# Materials and tool use

## Project data

Alder College, its paths, buildings, distances, lift waits, classes, outages and schedules are original fictional examples for this project. The campus drawing, interface icons and logo were created as SVG in the source files. The generated cover and demonstration come from the running app. No map tiles, stock imagery, student records, telemetry, private datasets, copyrighted recordings, sound clips or third-party videos are included.

The independently implemented evaluation generator creates synthetic timetables and campus graphs from fixed seeds. A separate baseline and exhaustive reference check the app’s logic. Its [protocol](docs/EVALUATION.md) and [recorded results](evidence/holdout.json) travel with the source. This is software testing. There were no participants, field observations or measured student outcomes.

## AI assistance

OpenAI Codex and its coding agents made substantial contributions to the concept, interface, route and scheduling algorithms, SVG illustration, file handling, automated tests, independent synthetic evaluation, review, documentation, captions and scripted recording. An earlier local language-model consultation suggested general edge cases, including closures and overlapping sections. No model operates inside the app. The computations run as deterministic JavaScript in the browser. The calendar writer uses a random identifier per export.

The code makes no claims about individual human contributions or independent student authorship. The people presenting the project are responsible for explaining their own contributions and the final implementation.

## Development tools

| Tool | Role |
| --- | --- |
| HTML, CSS, JavaScript, SVG and browser APIs | All runtime behavior, illustration, storage in memory and downloads |
| [Node.js](https://nodejs.org/) | Unit tests, offline evaluation and utility scripts |
| [Playwright](https://playwright.dev/) and [Chromium](https://www.chromium.org/) | Automated UI checks, screen recording and cover capture |
| [axe-core](https://github.com/dequelabs/axe-core) | Automated accessibility checks supplemented by keyboard and contrast tests |
| [FFmpeg and FFprobe](https://ffmpeg.org/), [libass](https://github.com/libass/libass) and [x264](https://www.videolan.org/developers/x264.html) | Rendering open captions, video encoding and playback verification |
| [Prettier](https://prettier.io/) | Source formatting |

The code uses system fonts. Development tools and their binaries are separate from the application. Package versions and registries for test dependencies are in the lockfile. No sponsor API, paid service or mock sponsor integration is used. No award-specific functionality is claimed.
