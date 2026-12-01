# Separate Steam Beta testing

Start with [the beginner guide](BEGINNER-TESTER-GUIDE.md) and [results template](TEST-RESULTS-TEMPLATE.txt).

## Phase 1: read-only diagnostic

Use the separate tester environment only. Follow the guide to record versions, capture Home/Library/Store/Profile, and send the results ZIP. If the existing debugging endpoint or Node is unavailable, stop and report it. Do not install the candidate, switch the owner’s client channel, or alter settings.

## Phase 2: candidate acceptance after diagnostic review

This phase is not part of running the read-only collector. Prepare a separately approved candidate and rollback plan before installation or settings tests.

Record exact builds and PASS/FAIL/PARTIAL/UNTESTED for:

- Home startup and restore after Steam restart.
- Control Center, all controller directions, activate/back, LB/RB, focus and scrolling.
- Profile tabs, keyboard search/comments, direct DM and return.
- Library, Store/Back, install dialog, downloads and game launching.
- Normal game exit returning to Game Hub Home, repeated with two games; deliberate native game-details navigation must remain usable.
- In-game overlay and profile; main-window diagnostics alone cannot validate it.
- Native Steam recovery and settings preservation.

Do not induce crashes or terminate unsaved games. Record naturally occurring launch failures. Run Stable and Beta acceptance independently in isolated test environments. CI and synthetic CSS tests do not replace real-client results. No PR #2 merge or release until verified and approved.
