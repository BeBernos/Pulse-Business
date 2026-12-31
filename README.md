<p align="center"><img src="docs/images/capa.png" alt="Pulse — strength training" width="100%"></p>

<p align="center">
  <a href="https://bebernos.github.io/Pulse-Business/"><b>▶ Live demo</b></a> ·
  <a href="README.pt-BR.md">Leia em português</a> ·
  <a href="#how-it-works">Architecture</a> ·
  <a href="SECURITY.md">Security</a> ·
  <a href="docs/case-study.md">Case study</a>
</p>

<p align="center">
  <img alt="CI" src="https://github.com/BeBernos/Pulse-Business/actions/workflows/ci.yml/badge.svg">
  <img alt="Live demo" src="https://github.com/BeBernos/Pulse-Business/actions/workflows/pages.yml/badge.svg">
</p>

# Pulse

**Pulse is a strength-training app (PWA) that turns a structured program into today's workout, adjusts it to how you feel,
gives every set a goal, shows every exercise on video, and hands the results back to an AI coach (Claude)
to build the next block.**

It was built for a real athlete and is used at the gym every training day: 79 releases, two accounts in the household,
training blocks with goals, deloads and supersets, and an offline-first design that keeps every set on the phone first, even
with no signal in the gym's basement.

**At a glance:** 79 releases · 446 exercises, 445 on video · 791 tests + a full workout in a real browser on every change · offline-first · iPhone, Android and desktop · EN/PT per account

> The live demo runs with a **fictitious athlete** (Rafael) in week 9 of a 13-week block, generated in your browser, in your
> browser's language, with dates that always move with today's calendar. No account, no server: nothing leaves your browser.

## What it does

<p align="center"><img src="docs/images/features-1-en.png" alt="Today's workout, check-in, logging a set and the end-of-workout target" width="100%"></p>
<p align="center"><img src="docs/images/features-2-en.png" alt="Workout queue, peek at a workout, exercise video and strength trends" width="100%"></p>
<p align="center"><img src="docs/images/features-3-en.png" alt="Sets per muscle, calendar, body composition and a review written by the AI" width="100%"></p>

<p align="center"><img src="docs/images/demo.gif" width="300" alt="A tour of the app"><br><i>Answer how you feel, log the sets, finish with a target, peek at the next workout, watch an exercise, then progress, body and the AI review.</i></p>

**In detail**
- **Before** — a short check-in (energy, sleep, pain, time available). The coach reads it with your last loads and proposes
  changes: a step up when you hit the top of the range, a step down after two workouts to failure, a set less on a rough
  day, a swap when something hurts, a shorter session that keeps the main lifts. Each change can be switched off.
- **The week** — workouts are a queue, not fixed weekdays: a missed one comes next instead of disappearing, and the app avoids
  the same muscles two days in a row. In a busy week, say how many workouts fit and it picks which ones to do. Swipeable
  cards show what is coming, and you can open any workout just to look, without starting it.
- **During** — one screen per exercise with the current set in big numbers: goal per set (8, 8, 8 last time becomes 9, 8, 8),
  "+1 rep", RIR, plate math, swipe between exercises, supersets (A1/A2), step-by-step warm-up, cardio, "It hurt here" and
  records (estimated 1RM) on the spot.
- **After** — load and reps to aim for next time, exercise by exercise; a question the next morning if something hurt; a
  light week when loads drop with poor sleep.
- **Progress** — estimated strength, records, sets per muscle against the block's target, plateaus with a proposal you can
  apply to the plan, calendar with reasons for skipped days, blocks compared by muscle, load and waist.
- **Blocks** — import the next one ahead of time and it starts by itself on its day; between blocks the app offers a light week
  instead of repeating the peak.
- **Body** — weight average, measurements, body fat (Navy / RFM), lean mass, FFMI, progress photos.
- **Library** — 446 exercises (gym, mobility, cardio, Pilates and functional) with how-to text in English and Portuguese
  and a short video each, rendered with the same anatomical body and the working muscles lit. A 2D drawing generated from
  motion data covers custom exercises and missing signal.
- **Accounts** — private per-person data, passkeys, sign-in with a 6-letter code, a 3-day trash and a weekly
  copy of everything for the last 8 weeks, both with restore.

## How it works

<p align="center"><img src="docs/images/architecture-en.png" alt="" width="100%"></p>

Pulse is an **offline-first React app**: everything is written to the device first and synced later, because gyms rarely have
signal. Two Workers sit behind it: a thin one at the public address that proxies `/api/*`, and the original one that owns
accounts, sync, photos, notifications, the MCP server and the bridge to the nutrition app.

**On the device** — React 19 + TypeScript + Vite. Each person has their own IndexedDB (Dexie). A middleware stamps every write with a timestamp and a dirty flag and turns deletes into tombstones, so the sync layer only ships what changed. Pure, tested logic lives in `src/lib` (calendar, prescription, plates, analytics, body composition, the plan schema). Only Home ships in the first load; the other screens arrive right after.

**The coach** — Plain rules, no model at runtime. `src/lib/coach.ts` turns the check-in and the last sessions into adjustments and goals per set, learning each machine's real weight step from the history and proposing a lighter load after repeated failure; `queue.ts` decides which workout comes next; `fit.ts` trims a session to the minutes available, from least to most important; `progress.ts` finds plateaus and decides when a light week is due. `liveNext.ts` is the single rule for "what is the next set", shared by the screen and the notification.

**Exercise visuals** — Each exercise has a short silent loop in `public/videos`, rendered in Blender from one anatomical body posed per movement, with the working muscles lit (three early pilots came from a video AI). A video downloads only when the exercise is opened, and the ones in the current plan are kept for offline use. Behind it, `src/lib/motion` describes movement families with parameters and key poses and solves limbs with two-bone inverse kinematics, drawing any exercise in 2D when there is no video. One table maps every exercise to its motion, enforced by a test. An earlier three.js body was removed once the videos covered the library.

**At the edge** — `/api/sync` accepts batches of `{t, k, u, v}` (table, key, timestamp, value) — highest timestamp wins — and copies anything deleted into a 3-day trash first. Once a week the server also keeps the versions that changed, so the last 8 weeks can be downloaded or restored. Auth issues hashed session tokens in strict cookies; passwords arrive already derived on the device (PBKDF2, 600k iterations) to fit the free plan's CPU budget.

**Notifications** — Web Push written on WebCrypto (VAPID + `aes128gcm`), no dependency. Reminders come from a cron; the end of the rest comes from a Durable Object alarm, because an iPhone freezes the app when the screen goes dark. A refusal by Apple or Google is stored with its reason.

**The AI loop** — A structured report (`log@1`) or the MCP tool `contexto_de_treino` gives Claude loads, RIR, pain, skipped days and body data; it also adds up each block, so the end-of-block review compares real numbers; `publicar_plano` validates the next block with the app's own Zod schema and shows what changes before anything is published; `gravar_analise` writes the review back into the app.

**Integrations** — Over a service binding, Pulse keeps one official body weight with the nutrition app (Mesa), answers its "did you train today?", sends cardio calories and a 21-day training schedule. An iPhone shortcut can post weight and sleep from the Health app (experimental).

### The flow

<p align="center"><img src="docs/images/flow-en.png" alt="" width="100%"></p>

### Design decisions

| Decision | Why |
|---|---|
| **Offline first, sync later** | A set must never be lost to a bad signal. |
| **One body for every exercise** | Videos rendered from the same model keep a single style and need no stock footage; the data-driven drawing stays as the fallback. |
| **A queue of workouts, not fixed weekdays** | Real weeks slip. A missed leg day should come next, not vanish until the following week. |
| **The coach proposes, the person decides** | Nothing changes a load or the plan without a visible switch or button. |
| **An alarm on the server for the rest timer** | iOS suspends web apps with the screen off; a phone-side timer would never ring. |
| **Heavy crypto on the device** | The free Workers plan allows ~10 ms of CPU; PBKDF2 at 600k iterations runs on the phone. |
| **Copy-and-verify migrations** | Data never gets lost: old databases are copied and checked, never rewritten in place. |

## Security

Passwords never leave the device: the app derives a key with PBKDF2-SHA256 (600k iterations) and the server stores only a
hash of it. Sessions live in `HttpOnly; Secure; SameSite=Strict` cookies, passkeys (WebAuthn) are verified with
SimpleWebAuthn, and every row in D1 carries the owner's `user_id`. Details in [SECURITY.md](SECURITY.md).

## Engineering highlights

- **791 tests** (Vitest): calendar, prescription, the coach, plates, analytics, body composition, the plan schema, translation
  coverage, motion data for every exercise, the Worker against a D1 on `node:sqlite`, IndexedDB with `fake-indexeddb`,
  and 60 made-up training histories thrown at the coach and the analytics.
- **A whole workout on every change** — GitHub Actions opens the app in Chrome and goes from check-in to summary, reloading
  midway and losing the connection, before a change counts.
- **Fast with years of data** — tables are read whole and filtered in memory, which made opening about 40% faster with five
  years of history and stopped iOS from dropping the read.
- **Data never gets lost** — local format changes are copy-and-verify migrations, never in-place rewrites; the previous
  app's database is migrated and checked, never altered.
- **Serverless on the free tier** (~10 ms CPU per request) — heavy work (password derivation, reminder scheduling) runs on
  the device; the Worker only verifies, stores and fires.
- **Two languages per account** (EN/PT), with everything sent to the AI kept in Portuguese by design.
- **Gestures without libraries** — long-press to reorder, swipe to delete with undo, all with keyboard and screen-reader
  equivalents.

## Tech stack

React 19 · TypeScript · Vite · Dexie (IndexedDB) · Zod · Workbox · SimpleWebAuthn · Cloudflare Workers · D1 · KV ·
Durable Objects · Cron Triggers · Web Push · Model Context Protocol (MCP) · Claude · Vitest · Playwright · Blender

## Read more

- [Case study](docs/case-study.md) — the problem, the decisions and what came out of them.
- [Security](SECURITY.md) — threat model and how each layer works.
- [Plan format](docs/FORMATO-PLANO.md) and [analysis format](docs/FORMATO-ANALISE.md) — the contracts with the AI (Portuguese).

## Credits

The anatomical body in `src/assets/body/` and the exercise videos made with it are derived from
[Z-Anatomy](https://github.com/Z-Anatomy/The-blend) (Gauthier Kervyn and Marcin Zielinski, based on BodyParts3D) and are
shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). See the notices in
[`src/assets/body`](src/assets/body/LICENSE.txt) and [`public/videos`](public/videos/LICENSE.txt).

## The suite

| | |
|---|---|
| [**Lastro**](https://github.com/BeBernos/Lastro-Business) | Family finance hub — cash flow, credit card and investments, encrypted end to end |
| [**Mesa**](https://github.com/BeBernos/Mesa-Business) | Family nutrition plan, planned by AI |
| **Pulse** | Strength training (this repository) |
| [**Cesta**](https://github.com/BeBernos/Cesta-Business) | Grocery price research, shopping route and receipt audit |

## About

Designed and built by **Bruno Bernos** — product, UX and engineering — working with Claude Code as a pair programmer.
Contact: [github.com/BeBernos](https://github.com/BeBernos).

## License

Copyright © 2026 Bruno Bernos. **All rights reserved.** The source is published for evaluation only; no permission is
granted to use, copy, modify or distribute it. The images and videos listed under
[Credits](#credits) keep their own license. Commercial licenses (gyms, personal trainers, coaching platforms, and the 2D motion
engine on its own) are available — see [LICENSE](LICENSE) and get in touch.
