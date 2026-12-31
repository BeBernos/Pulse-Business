# Case study — Pulse

*[Leia em português](case-study.pt-BR.md)*

**Role:** product, UX and engineering, end to end · **Period:** 2026 – today, 79 releases · **Users:** two people in a
household, every training day

## The problem

Training programs were written in long conversations with an AI: 13-week blocks, weekly load progressions, deloads,
supersets. At the gym they lived in screenshots and notes. Loads were remembered (or not), rest was timed on another app,
and nobody could tell whether the block was working — so the next block was planned on impressions. Commercial apps either
ignored the program's structure or wanted to sell their own plans and video libraries.

## Goals

- Open the app and see **today's** workout with this week's prescription — nothing to type before the first set.
- Log a set in one tap, with the phone in one hand and no signal.
- Show every exercise, without stock footage or external links.
- Turn last time's numbers into a goal for today, without the app taking decisions away from the athlete.
- Send the AI real data (loads, RIR, pain, skipped days, body) to plan the next block, and import its answer safely.

## Key decisions

| Decision | Why | Trade-off |
|---|---|---|
| **A documented plan contract validated with Zod** | The AI writes programs the app is guaranteed to understand; errors are explained before import | The contract evolves with the prompt and the tests, never alone |
| **Render the videos from one anatomical body** | First came 2D drawings from motion data, then a three.js body that never matched a good video. Posing a single anatomical model per exercise and rendering it in Blender gave 445 clips in one style, and the 3D engine left the app | About 70 MB of clips, so each one downloads only when opened. The 2D drawing stays as the fallback. The body is CC BY-SA, so the clips are too |
| **A queue of workouts, not fixed weekdays** | With fixed days, a missed leg day vanished until the next week. Now it comes next, and a busy week keeps only the workouts that fit | The weekday is only a suggestion, so reminders, calendar and the nutrition app must all ask the same queue |
| **A rule-based coach that proposes** | Without a goal, a set tends to repeat last time's load and reps. Now each set has one, each workout ends with a target, and the coach also proposes going lighter after repeated failure | More rules to test; every proposal needs a visible way to refuse it |
| **Offline-first with per-record sync** | Gyms have bad signal; a set must never be lost | Last-write-wins per record and tombstones → a 3-day trash bin and a weekly server copy kept for 8 weeks |
| **Derive the password on the device** | The free Workers plan allows ~10 ms of CPU per request; PBKDF2 with 600k iterations can't run there | The server stores a hash of the derived key, so the raw password never travels |
| **Web notifications instead of a native app** | On Android, a live notification with the rest ring and buttons; on iPhone, a server-side alarm (Durable Object) that rings with the screen off | Each platform needs its own path; a native Android shell was built, parked and finally removed |

## What came out

- The week's workout opens in one tap; supersets, warm-ups and cardio are part of the same flow.
- The day adapts to energy, sleep, pain and time, and the workout ends with a target instead of a tonnage.
- Personal records are recognised at the moment they happen; adherence, volume per muscle and body composition are always
  one screen away.
- Every change goes through 791 tests and a full workout in a real browser, including a reload midway and a lost connection.
- The AI receives a structured report and returns the next block through an MCP connector, after showing what changes.
- A household bridge: body weight is shared with the family nutrition app (Mesa) and the training schedule tells Mesa which
  days are training days.

## What I would do next

A coach mode where a personal trainer publishes programs for several athletes from the same contract, and licensing the
2D motion engine on its own.
