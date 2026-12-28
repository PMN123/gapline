# Gapline walkthrough

College/University division. This silent screen recording has open captions. It shows the actual planner with fictional inputs, a highlighted pointer and edited pauses. No live location data or student records appear.

**00:00 · GAPLINE**  
College/University division  
Can you get from algebra to lab in ten minutes?

**00:06 · 01 / THE GAP**  
Algebra ends at 09:50. Lab starts at 10:00.  
On this fictional campus, ten minutes won’t work.

**00:12 · 01 / THE GAP**  
The fastest step-free route includes a 90-second lift wait.  
Travel alone takes 10 minutes and 30 seconds.

**00:19 · 01 / THE GAP**  
With two minutes to settle in, the student needs 12½ minutes.  
The gap is 2½ minutes too short.

**00:25 · 01 / THE GAP**  
Closing the lift adds 4 minutes and 25 seconds.  
Closing the lab entrance blocks two trips.

**00:31 · 02 / OPTIONS**  
Lock fixed commitments. Add options for the rest.  
The lab offers two other sections.

**00:37 · 02 / OPTIONS**  
JavaScript removes closed paths and any excluded stairs.  
Dijkstra’s algorithm finds the fastest remaining route.

**00:44 · 02 / OPTIONS**  
Two of six schedules work. Gapline checks the whole day  
and ranks the fewest swaps first.

**00:50 · 02 / OPTIONS**  
Moving lab later fixes the first crossing.  
But the next one has only three minutes to spare.

**00:56 · 02 / OPTIONS**  
Both fixes move one class. Which leaves more time?  
At Commons, the smallest margin is 4m 5s.

**01:02 · 03 / APPLY**  
Check the next route. Every crossing fits.  
Applying the fix only changes this plan.

**01:08 · 03 / APPLY**  
Export a calendar file with time reserved for each trip and buffer.  
The remaining minutes stay free.

**01:15 · 04 / LAB DAY**  
On Lab day, moving Circuits later would make the student late for Robotics.  
A single swap only moves the problem.

**01:22 · 04 / LAB DAY**  
Move both sections ten minutes later.  
Only one of four timetables works.

**01:28 · 04 / LAB DAY**  
Now check Circuits to Robotics.  
There are three minutes to spare.

**01:33 · 05 / OUTAGE**  
The lift is out. The open detour takes longer.  
With the lab locked, no schedule works.

**01:39 · 05 / OUTAGE**  
Gapline shows what stops the day from working.  
The student decides whether to unlock the lab.

**01:45 · 05 / OUTAGE**  
Unlock Physics lab and switch sections. The lift stays closed.  
The route still avoids stairs.

**01:51 · 06 / MY CAMPUS**  
For another campus, enter your own places and two-way travel times.  
Here’s a fictional 12-minute estimate from Library to Studio.

**01:59 · 06 / MY CAMPUS**  
Start a personal map. Add a study block ending at 09:50.  
Unknown paths stay unavailable until you add them.

**02:06 · 06 / MY CAMPUS**  
A 10:00 class at Studio leaves ten minutes.  
With the buffer, it takes fourteen. Four minutes short.

**02:13 · 06 / MY CAMPUS**  
Enter a real alternative when one exists. In this example,  
a second section starts five minutes later.

**02:20 · 06 / MY CAMPUS**  
One minute to spare. Save a file to edit later.  
Gapline runs offline without accounts or tracking.

**02:27 · 07 / RESULTS**  
In 320 synthetic days, 44 blocked schedules had a fix.  
Joint search found all 44. A greedy one-change method found 33.

**02:35 · 07 / RESULTS**  
These results come from synthetic tests.  
Check actual paths and available sections before enrolling.

**02:42 · CREDITS**  
Gapline   ·   JavaScript, HTML, CSS, SVG   ·   Playwright, FFmpeg  
OpenAI Codex generated code, examples, tests, text and this demo.
