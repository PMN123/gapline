# Can a day be repaired without dropping a class?

In 320 synthetic days, 178 had at least one impossible transition. A calendar that checked only whether events overlapped missed **120 of those 178**. For **44** of the blocked days, at least one combination of available sections worked. Searching across the day repaired **44 of 44**, while a route-aware greedy method repaired **33 of 44**. The other **134 blocked days** had no solution under their stated constraints.

These are deterministic tests of a model. The frequencies reflect the design of this challenge set. They cannot tell us how often a real student is late or how much time the app would save.

## A failure worth looking at

The [first greedy miss](../evidence/holdout.json) is a four-event day from seed 90178069. The second event ends at 09:29 and the third starts at 09:29 in another building. They do not overlap. Crossing takes 175 seconds. Moving the second event earlier fixes that crossing but creates a new problem getting there from the first event. No single change reduces the number of broken transitions.

| Choices in input order | First gap | Second gap | Third gap |
| --- | ---: | ---: | ---: |
| Current, also where greedy stops | +31 s | −175 s | +406 s |
| Change only activity c1 to s1-2 | −154 s | +119 s | +406 s |
| Also change activity c0 to s0-1 | +433 s | +119 s | +406 s |

The cells show time left after crossing and reserving the buffer, in chronological order. Negative values indicate a shortfall. To replay the case from the project root with Node 22, run

```sh
node -e 'const w=require("./evidence/holdout.json").firstGreedyMiss; const s=require("./src/solver.js"); for (const choices of [w.greedyChoices,[2,0,0,0],w.optimalChoices]) console.log(choices,s.assess(w.day,choices).legs.map(l=>l.slack))'
```

## Study design

A separate evaluation agent wrote [the generator, baselines and oracle](../tests/holdout.cjs) from the problem contract, without inspecting the solver, development tests, app or demonstration data. Before first execution against the solver, it froze the script and serialized case hashes in [the local lock](../evidence/holdout-lock.json). There was no training or tuning on these cases. The lock records reproducibility locally and has no external timestamp attestation. Now that the fixtures and results are visible, further runs on this set are regression checks.

Each day contains 3–6 events, shuffled in input order, and a fictional graph of 6, 8 or 10 locations. Option zero is current. Locks keep it fixed. Each event lasts 30–65 minutes. Pace ranges from 40 to 92 metres per minute and the reserved buffer from 0 to 5 minutes. A perimeter of paths and ramps connects each region. Optional shortcuts can close. Stairs are excluded for step-free days. Lifts have a fixed delay of 45–155 seconds. All data is generated locally from master seed 638720263, with a separate seed for each day. There are no student records, real maps or external services.

| Stratum, 80 days each | Starting gap range | Blocked | Overlap missed | Repairable | Greedy fixed | Solver fixed | No solution |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Ordinary | 7 to 22 min | 3 | 3 | 0 | 0 | 0 | 3 |
| Tight | −5 to 10 min | 73 | 15 | 9 | 8 | 9 | 64 |
| Bridge | 5 to 16 min | 45 | 45 | 5 | 5 | 5 | 40 |
| Reshuffle | 1 to 13 min | 57 | 57 | 30 | 20 | 30 | 27 |
| **Total** | | **178** | **120** | **44** | **33** | **44** | **134** |

The bridge links two regions by stairs and a lift subject to closure. In 31 days at least one transition was disconnected. Reshuffle uses 2–4 options, start shifts up to 85 minutes and fewer locks. Other strata have 1–3 options with shifts up to 30 minutes. **Ten of the eleven additional repairs came from Reshuffle.** Broader choices favor joint search. All 142 initially feasible days stayed unchanged.

## Comparisons and scoring

- **Calendar check** flags a day if the next event starts before the previous event ends. This baseline detects clock conflicts only. It caught 58 of 178 blocked days, with zero false alarms because crossing time and buffer are nonnegative. Only Tight can contain overlaps by design.
- **Greedy repair** knows exact route times. It tries every permitted single-event change at each step, choosing the one that leaves the fewest failures. Ties favor fewer changes from the original, then higher minimum slack, lower travel and the earliest option vector. Disconnection ranks last among tied counts and changes. It stops without a strict reduction. It cannot accept a sideways step like the one illustrated above. A deeper search could close the gap. Of its 33 feasible repairs, 32 selected the same optimum as the reference.
- **Reference** builds all-pairs shortest times with Floyd–Warshall. For each usable undirected edge it rounds motion time up to whole seconds, then adds the wait. A mixed-radix counter enumerates every allowed section tuple. Sort by start then input index. Deduct transit and buffer from every consecutive gap. Any missing path or negative slack makes the day infeasible. Rank feasible tuples by fewest changes, largest minimum slack, least travel, then lexicographically smallest choice indices. Across the 44 repairable days, 23 required multiple changes.
- **Verification** covered 17,878 tuples in the reference search. For **320 of 320 days**, examined and feasible counts matched, as did the current assessment, optimum or absence of one, and up to three next choices. For each returned assessment the harness checked order, counts, timing, connectivity, edge permissions, distance, and shortest duration. Equal-time paths can differ. It does not compare every unreturned tuple's internal score.

## Reproduce

From the project root with Node 22, no installation or network is needed.

```sh
node tests/holdout.cjs
```

The normal command checks both hashes before loading the solver, reruns the evaluation, and compares the complete report with [the recorded result](../evidence/holdout.json). A discrepancy exits with an error. Preserve the script bytes, including LF line endings. The one-time creation flags refuse to overwrite existing evidence.

The reference shares the stated timing assumptions. Agreement cannot validate actual walking speeds, lift availability, class seats, physical accessibility, or usability. This is synthetic correctness evidence only. It does not measure performance at maximum input size or report human participant outcomes.
