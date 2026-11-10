# Keystorm — Competitive Typing Arena
## Product Requirements Document (PRD)

**Document status:** Draft v1.0 — product definition, no implementation yet
**Date:** 2026-11-09
**Owner:** Isam
**Working name:** **Keystorm** — *keys + storm*
**Product type:** Browser-based, real-time, competitive typing game + training platform
**One-line pitch:** *Typing is a sport. Keystorm is its arena.*

> **Naming note:** "Keystorm" was chosen by the owner on 2026-11-09 (it replaced the earlier working name "Klawi", which reads as *klaoui* — "kidneys" — in Darija and was rejected). Domain, trademark and social-handle availability have **not** been verified; `.gg` and `.io` showed no DNS record on 2026-11-09. Alternates are listed in §11.

---

## 0. How to read this document

This PRD separates three kinds of statements, and never mixes them:

| Tag | Meaning |
|---|---|
| **Fact** | Verifiable from a public source (listed in §22). |
| **Hypothesis** | Our belief, not yet validated. Has a validation method attached. |
| **Decision** | A product choice made here, which can be reversed with a reason. |

Market numbers in this document are **directional**, not audited. Before this PRD is used in any pitch deck or investor conversation, every number must be re-verified against its source on that date.

---

## 1. Executive summary

Typing is one of the few skills that hundreds of millions of people practice on the internet, and the category leader for *practice* (Monkeytype) is a **test**, not a **game**. The category leader for *fun* (Nitro Type) is aimed at schoolchildren. The category leader for *multiplayer* (TypeRacer) has not fundamentally changed its experience in over a decade.

Meanwhile, the most successful competitive-skill product of the last five years is not a shooter — it is **chess.com**: free to play, one shared daily puzzle, a shareable result card, an ELO ladder, clubs, spectatable duels, and streamers. It turned a "boring" board game into a mass-market spectator sport.

**Keystorm applies that proven structure to typing.**

Keystorm is a browser game where typing is a **ranked sport**:

- **60-second duels** against real humans, matched by skill, with ELO and seasons.
- **The Daily Gauntlet** — one text per day, the whole world plays the same thing, and you get a **Wordle-style shareable card**.
- **A Coach** that, after every race, tells you *exactly* which keys and which letter-pairs cost you milliseconds, then gives you a 90-second drill to fix them.
- **Arena Nights** — scheduled 100-player typing battle royales, designed to be watched, clipped and streamed.
- **Built multi-script from day one**, starting with **Arabic** — a market of roughly 400M+ speakers that has typing *tutorials* but essentially **no competitive typing game**.

**Why this can become famous (the thesis):** the typing world has an enormous, already-addicted audience and a competitive layer that is stuck in 2012. The missing product is not "another typing test" — it is the **ranked, social, spectatable, shareable arena** around typing. Virality does not come from the game mechanic; it comes from the **result card**, the **clip**, and the **rank**.

**MVP (3–4 weeks, solo):** Daily Gauntlet + free play + share card + accounts + Arabic/English/French corpora. No multiplayer yet. This alone is a complete, shareable product and the seed of the growth engine.

---

## 2. The insight

### 2.1 What already exists (competitive landscape)

| Product | What it really is | Strength | Structural weakness |
|---|---|---|---|
| **Monkeytype** | A *test* with excellent customization | Beautiful, fast, themeable, huge mindshare, strong brand love | It is a measurement tool, not a game. No opponent, no stakes, no reason to return tomorrow except self-discipline. |
| **TypeRacer** | Live races on public-domain quotes | Real multiplayer, decade-old community | Dated UI/UX, no ranking identity, no progression, no coaching, weak mobile, repetitive texts. |
| **Nitro Type** | Car-racing typing game for schools | Massive in classrooms, addictive for kids | Childish positioning; adults will not use it; simple word lists; no skill depth. |
| **10FastFingers** | The "200 most common words" test | Simple, multilingual, tournaments | Memorizable word list; near-zero product evolution. |
| **keybr** | Adaptive letter drills | Genuinely good pedagogy | Deliberately not fun. No game layer at all. |
| **typing.com / TypingClub** | Curriculum / courseware | Classroom distribution | Courseware feel, paywalls, zero competitive layer. |
| **TypeBlast / ZType** | Arcade word shooters | Immediate fun | Shallow; no skill ceiling; no social layer; no identity. |
| **Epistory / Nanotale** | Premium narrative typing RPGs (PC) | Genuinely novel, beautiful | Single-player, paid, finite, no community, no daily habit. |
| **Typing of the Dead** | Arcade horror typing | Cult classic | Legacy, not a live service. |

### 2.2 The five gaps nobody has filled together

1. **No ranked identity.** There is no typing ELO that people *care about*, no seasons, no divisions, no "I'm Diamond III in typing." Chess, osu!, Valorant, Rocket League all proved that a visible rank is the strongest retention mechanic in competitive gaming.
2. **No real social layer.** No clubs, no teams, no rivalries, no spectating, no "watch the #1 player's hands."
3. **No coaching that actually explains.** keybr drills you; nothing tells you *"your `ة`→`ت` transition is 40% slower than average, here's why, here's the drill."*
4. **No multi-script respect.** Arabic, Amazigh, Hindi, Bengali, Cyrillic typists are served by tutorials, not by games. Arabic typing is genuinely harder (layout, RTL, diacritics, ligature rendering) and **no competitive product treats it as first-class**. *(Decision: this is our wedge.)*
5. **No shareable artifact.** Typing results are a number on a screen. There is no equivalent of the Wordle grid — an object designed to be pasted into a group chat.

### 2.3 The strategic bet

> **Hypothesis H1:** The winning product is not a better typing *test*. It is a **ranked arena** that borrows chess.com's social architecture and adds the two things chess.com never had to solve: a **multi-script** corpus and a **shareable daily artifact**.

> **Hypothesis H2:** The **MENA/Arabic-first** positioning is a defensible beachhead. A global English-first product will always out-compete us on English content; nobody out-competes us on Arabic if we build it properly first. Arabic competence becomes a moat, then a bridge to the global market.

---

## 3. Positioning and differentiation

### 3.1 Positioning statement

> For people who already know their WPM but have nowhere to *use* it, **Keystorm** is the competitive arena where typing becomes a ranked sport — 60-second duels, seasons, clubs, and a daily challenge the whole world plays — with first-class support for Arabic, French, English and Amazigh.

### 3.2 The five pillars (every feature must serve one)

| # | Pillar | Promise | Signature feature |
|---|---|---|---|
| **P1** | **Ranked identity** | "I have a rank, and it means something." | ELO ladder, seasons, divisions, placement matches |
| **P2** | **60-second stakes** | "I can play one real match in a minute." | Instant 1v1 duel queue, no lobby, no waiting |
| **P3** | **Shareable moment** | "I want to send this to someone." | Daily Gauntlet result card |
| **P4** | **Real coaching** | "I actually get faster." | Post-race heatmap + bigram drill generator |
| **P5** | **Multi-script first** | "My language is not an afterthought." | Arabic/Arabizi/Amazigh/French native support |

### 3.3 Explicit non-differentiators (we will NOT win on these)

- **Not** the most customizable test (Monkeytype wins; we will be "good enough").
- **Not** the biggest quote library on day one (TypeRacer wins; we curate, we don't dump).
- **Not** the cheapest classroom tool (Nitro Type wins on distribution).
- **Not** a premium narrative RPG (Epistory wins; we are a live service, not a story).

Being explicit about what we *don't* do is what keeps the MVP shippable.

---

## 4. Target users

### 4.1 Primary — "The Plateaued Typist" (largest, most reachable)

- 18–34, already types 60–110 WPM, discovered typing through Monkeytype or a TikTok "typing ASMR" clip.
- Plays competitive games (Valorant, osu!, chess.com, Rocket League). Understands ranks.
- **Pain:** practices alone, has no opponent, has no idea if they are improving, gets bored after 3 weeks.
- **What wins them:** a rank, a rival, a daily reason to open the app, and a shareable score.
- **Where they are:** r/typing, r/MechanicalKeyboards, TikTok/Reels typing clips, Discord servers, Twitch "just chatting".

### 4.2 Primary-secondary — "The Arabic Typist" (the wedge)

- 16–40, in Morocco / Egypt / Saudi / UAE / Algeria / Tunisia / Jordan, types Arabic daily on phone and PC.
- Types Arabic slowly and inconsistently (hunts for letters, mixes Arabizi).
- **Pain:** every tool is English-first; Arabic typing feels like homework; nothing is *fun*; nothing measures them fairly.
- **What wins them:** a game that respects Arabic, counts it fairly (CPM, not fake WPM), and lets them compete with friends in Darija.
- **Where they are:** TikTok MENA, Instagram, Facebook groups, university Discord servers, WhatsApp groups (the share card is designed for exactly this).

### 4.3 Secondary — "The Programmer / Writer"

- Types code and prose all day; wants measurable speed on *real* content, not random words.
- **What wins them:** "Type Your Own" (paste code, a PDF, your own notes), language-aware corpora (Python, JS, SQL, Markdown).

### 4.4 Secondary — "The Classroom / Club"

- Teachers and typing clubs who need a free, safe, competitive room. (Not an MVP target — but the Clubs feature must not exclude them.)

### 4.5 Anti-personas (deliberately not served in v1)

- Children under 13 (COPPA/GDPR-K complexity).
- Users who want a structured beginner course from zero (that's typing.com; we link out).
- Mobile-only users expecting a full typing experience on a touch keyboard (see §7.9 — v1 is keyboard-first).

---

## 5. Market and opportunity

### 5.1 What is verifiable

- **Fact:** typing practice is a mass-market behavior. monkeytype.com is consistently ranked among the highest-traffic typing destinations in public web-traffic trackers. Nitro Type is described by third-party reviewers as used by "millions of students." *(Sources in §22 — re-verify current numbers before external use.)*
- **Fact:** competitive typing already has organized infrastructure — the Ultimate Typing Championship, 10FastFingers competitions, university typing contests, and (since 2026) a **Steam Typing Fest** — evidence that a competitive/spectator audience exists and is being commercially courted. *(Sources §22.)*
- **Fact:** the Arabic-language typing market is served almost entirely by **drill/courseware** products (edclub Arabic course, arabictypinglab, arabictyping101, Maher typing, Sense-Lang) — **no competitive multiplayer typing game** was found in Arabic in this research pass. *(Sources §22.)*
- **Fact:** Arabic has roughly 400M+ native speakers across MENA and the diaspora; internet penetration in the Gulf and North Africa is high and mobile-first.

### 5.2 What is a hypothesis (must be validated)

- **H3:** At least 5–10% of Monkeytype's audience would switch part of their practice time to a ranked arena if it existed. *Validation: ship Daily Gauntlet, measure return rate of visitors coming from typing communities.*
- **H4:** Arabic-speaking users will share a Darija/Arabic result card inside WhatsApp groups at a materially higher rate than they share English ones. *Validation: share-rate A/B by locale.*
- **H5:** Spectated duels and battle royales can attract a non-playing audience. *Validation: watch-time on Arena Nights streams before investing in spectator tooling.*

### 5.3 Market sizing approach (bottom-up, deliberately conservative)

Do **not** use top-down "gaming market is $200B" logic. Use a bottom-up model, filled with real numbers before any external use:

```
SAM  = monthly active users of typing products in our launch locales
       × share who play competitively at least monthly
SOM  = SAM × realistic 24-month capture (start at 0.5%, argue upward only with data)
ARPU = cosmetics + Pro subscription (no ads in ranked)
```

**Decision:** we do not need a large SOM to be a success. The product is viable at a small, highly engaged audience (see §17 and §20). Fame, not revenue, is the first objective.

---

## 6. Product architecture: the loops

### 6.1 The 60-second loop (session)

```
Open → one tap "Duel" → 60s race → result screen (rank delta, heatmap, share)
     → "rematch?" / "daily gauntlet?" → exit or continue
```
Target: **first keystroke within 1.5 seconds of page load**, no signup wall.

### 6.2 The daily loop (habit)

```
Daily Gauntlet unlocks at 00:00 local → play once (or 3 attempts) → share card
→ see global percentile → see friends' results → streak counter
```
One puzzle per day. **Scarcity is the mechanic.** Same text for everyone, so comparison is meaningful.

### 6.3 The weekly loop (competition)

```
Weekly league (30 players, similar rating) → top 5 promote, bottom 5 demote
→ season (8 weeks) → season rewards → rank reset with soft placement
```

### 6.4 The long loop (mastery + identity)

```
Coach identifies weakness → drill → measurable improvement → rank climbs
→ clubs, rivalries, tournaments, cosmetics that display achievement
```

### 6.5 The virality loop (acquisition)

```
Player shares card → friend opens link → friend plays the *same* daily text without signup
→ friend's result is compared to the sharer's → friend shares → loop
```

> **Critical design rule:** the shared link must open a **playable** page, not a marketing page. The recipient plays the same text and immediately sees "you beat Isam by 12 WPM." That comparison is the entire growth engine.

---

## 7. Game modes (detailed specification)

### 7.1 Daily Gauntlet ⭐ (MVP)

**Purpose:** daily habit + virality.

- One text per day, identical for every player worldwide, chosen from a curated corpus.
- Length: **30 seconds** of text at median speed (~35–45 words / ~200 characters), so it is completable by everyone.
- **3 attempts per day**, best attempt counts. Attempts 2–3 are "practice" and do not change the shared card unless better.
- Text type rotates by weekday: Mon = common words, Tue = Arabic prose, Wed = code, Thu = quote, Fri = mixed/chaos (numbers, symbols, punctuation), Sat = long-form paragraph, Sun = "community pick".
- **Unlocks at 00:00 local time.** No timezone cheating: server validates a rolling 24h window per account; guests get a device-bound window.
- **No leaderboard pressure on the card itself** — the card shows *your* result and your percentile, not other people's names. (Reduces anxiety; increases sharing.)
- **Streak:** consecutive days played. Streak freezes: 1 free per 7 days (ethical retention, not dark-pattern).

**Share card (the single most important artifact in the product):**

```
Keystorm #142  🇲🇦
▰▰▰▰▰▰▰▰▱▱   87 WPM
Accuracy 97.4%   Top 6%
Streak 12 🔥
keystorm.isamchajia.dev/d/142
```

- Fixed-width, copy-pasteable as plain text (works in WhatsApp, Discord, iMessage, X).
- Also rendered as a **PNG** (9:16 and 1:1) for Instagram/TikTok stories.
- Contains **no** competitive data about other players. Contains a playable link.
- **Decision:** the emoji grid encodes *consistency per 5-second bucket* (filled = within 10% of your average), not rank. This makes the card visually interesting even for average players, and prevents "only fast people share."

### 7.2 Ranked Duel (1v1) ⭐ (v1)

- **Format:** both players type the **same text**; first to finish wins; the loser's progress is shown as a ghost.
- **Duration:** 30s / 60s / 120s queues (60s default).
- **Matching:** rating ±100 initially, widening every 5s up to ±400; if no human in 12s → **Pacing Bot** (see §7.3), clearly labelled as a bot, rated match not counted for rank (or counted with reduced K).
- **Race start:** synchronized countdown; both clients receive `race_start_at` server timestamp; client-side prediction with server reconciliation.
- **Result:** win/loss/draw, rating delta, both players' WPM/accuracy/consistency, "rematch" button.
- **Disconnect policy:** 5s grace, then forfeit; repeated disconnects → temporary queue cooldown.
- **Anti-abuse:** ranked requires an account (email or OAuth) + at least 10 completed free-play races.

### 7.3 Ghost Race (async multiplayer) ⭐ (MVP-lite)

- Race against a **recorded ghost**: your own past run, a friend's run, or a "pacing ghost" at a target WPM (+5, +10, +20%).
- **No server needed** — the ghost is a timestamped character-progress array.
- Solves the **cold-start problem**: the game feels multiplayer before it has enough players.
- **Decision:** this is the fallback for every "no opponent found" state. Never show an empty lobby.

### 7.4 Arena Nights — Battle Royale (v2, the spectacle)

- **Scheduled event** (e.g. Friday 21:00 local), 100 players, 6 rounds.
- Each round: a short text; **slowest 20% eliminated**; text difficulty escalates.
- Final 2: head-to-head long text.
- **Live spectator view** with a progress track for all 100 players — designed for Twitch/YouTube, and for clipping.
- **Purpose:** this is the *marketing* mode. It creates appointment viewing, a reason for streamers to cover Keystorm, and the clips that fuel TikTok.

### 7.5 Coach ⭐ (the retention-of-skill mode)

Post-race analysis, generated from keystroke telemetry:

1. **Key heatmap** — per-key median latency vs your own baseline vs global baseline.
2. **Bigram report** — top 5 slowest and top 5 most error-prone letter pairs (e.g. `ي`→`ة`, `t`→`h`, `m`→`e`).
3. **Error taxonomy** — substitutions vs omissions vs transpositions vs "corrected after 2+ chars" (a corrected error still costs ~1.2s).
4. **Rhythm/consistency** — where you rushed (burst speed above your accuracy ceiling).
5. **One drill, 90 seconds**, auto-generated from the weakest bigrams. Not a course. One drill.
6. **Progress proof:** "your `th` latency improved 18% in 14 days" — the single most motivating sentence the product can produce.

> **Decision:** the Coach never gives generic advice ("practice more"). It only reports measurements and one action.

### 7.6 Type Your Own (v1.5, high-leverage)

- Paste text, drop a `.txt`/`.md`/code file, or paste a URL → instant private race/ghost.
- Presets: Python, JavaScript, SQL, Markdown, Arabic prose, French prose, Darija (Arabizi).
- **Privacy:** pasted text stays in the browser by default; only a hash is stored if the user saves a run to the leaderboard. **Never** train anything on user text.
- **Why it matters:** it converts a toy into a daily tool for programmers and writers, and it is a free content engine (no licensing).

### 7.7 Clubs and Teams (v2)

- Club = up to 50 members, private or public, with a club rating (average of top 10).
- **Club Wars:** weekly head-to-head, best-of-N races, aggregate score.
- **Club leaderboard** by language/region → the social identity layer that makes people recruit friends.
- **Decision:** clubs are the *retention* feature; duels are the *acquisition* feature. Do not build clubs before duels are healthy.

### 7.8 Seasons, Leagues, Divisions

- Season = 8 weeks. Divisions: Bronze → Silver → Gold → Platinum → Diamond → Master → **Grandmaster** (top 500 globally, live-updated).
- Weekly league of 30 similar-rated players; promote top 5, demote bottom 5.
- **Soft reset** at season end: `new = 1000 + (old - 1000) × 0.6`. Placement = 5 matches.
- Season rewards: **cosmetic only** (caret skins, keyboard themes, profile frames, titles). Never power.

### 7.9 Script and language support (the moat — specified properly)

This is the section most competitors would skip, and therefore where we win.

**Languages at launch:** English, French, Arabic (MSA), Darija/Arabizi, Amazigh (Tifinagh + Latin), Spanish. Then: German, Turkish, Hindi, Bengali, Russian, Portuguese.

**Arabic-specific requirements (non-negotiable):**

1. **Layout detection.** Arabic can be typed on: Arabic 101 (Windows), Arabic AZERTY (Morocco/Algeria), macOS Arabic, and phonetically-mapped QWERTY. The app must let the user pick a layout and must **display the correct on-screen keyboard** for that layout. Default = auto-detect from OS locale, user-overridable.
2. **Rendering.** Arabic is contextually shaped (initial/medial/final/isolated). The typing engine must compare **logical characters (code points)**, never rendered glyphs. Cursor movement must follow logical order while visually moving right-to-left. **This is the #1 technical risk in the product.**
3. **Diacritics (tashkeel).** Default: **off** (most Arabic typing is undiacritized). A separate "tashkeel mode" exists for learners, and it is clearly labelled as harder.
4. **Hamza/alef variants** (أ إ آ ا) must be treated as **distinct keys** and reported separately in the Coach — this is a genuine Arabic typing weakness nobody measures.
5. **Lam-alef ligature (لا)** — must be handled as two keystrokes, one visual unit. Progress cursor must not "jump."
6. **Arabic-Indic digits (٠١٢٣)** — separate mode, off by default.
7. **Metric fairness:** Arabic words are shorter and denser. **Decision: primary metric is CPM (characters per minute) for all scripts; WPM is a derived display value (CPM ÷ 5) with a tooltip explaining the convention.** Do not silently compare Arabic WPM to English WPM.
8. **Arabizi mode:** Latin-script Darija (`3`, `7`, `9`, `kh`, `ch`) with its own corpus and its own leaderboard. This is culturally specific, cheap to build, and almost certainly unique in the market.
9. **Font:** an Arabic UI font with correct shaping and good tabular numerals (e.g. IBM Plex Sans Arabic / Noto Naskh) — chosen for shaping correctness and legibility at small sizes.

**RTL UI requirement:** the entire interface must mirror correctly (`dir="rtl"`), including the race track, the heatmap, and the share card. A mirrored UI that breaks the race track is a "we don't care about Arabic" signal — the exact thing we are attacking.

### 7.10 Onboarding (first 90 seconds)

1. Land on the Daily Gauntlet — **playable immediately**, no signup. The text is short.
2. After the run: "You type at 62 CPM — that's faster than 54% of players in Morocco." (localized percentile)
3. "Want a rank?" → account creation (email magic link / Google / Apple).
4. **Placement race** (1 race, 30s) → initial rating.
5. First duel offered immediately with a **pacing bot** at 95% of the player's speed → guaranteed close, winnable first match.
6. Share prompt *after* the first win, not after the first run.

> **Decision:** no tutorial. A typing game's tutorial is the game. Only one overlay: "type the text, don't look at your hands."

---

## 8. Scoring and rating systems (must be exact)

### 8.1 Per-run metrics

| Metric | Definition | Notes |
|---|---|---|
| **Raw CPM** | `(correct + incorrect characters) / minutes` | Speed regardless of errors |
| **Net CPM** | `correct characters / minutes` | Primary displayed speed |
| **WPM** | `Net CPM / 5` | Display only, with tooltip |
| **Accuracy** | `correct keystrokes / total keystrokes` | Counts every keystroke, including corrected ones |
| **Consistency** | `1 − (σ / μ)` of per-second CPM | Clamped 0–100% |
| **Error rate** | `errors / total characters` | Errors = wrong char, or char fixed after ≥2 chars |
| **Flow score** | Weighted blend: 70% net CPM percentile + 20% accuracy + 10% consistency | Used for the daily card's "Top X%" |

### 8.2 Rating (ELO-style, tuned for speed)

- Start: **1000**. Provisional until 10 ranked matches (K = 40, display "provisional").
- **K-factor:** 40 (<10 matches) → 28 (<50) → 20 (<150) → 14.
- **Expected score** from rating difference (standard logistic, 400-point scale).
- **Actual score** is not binary — it blends outcome and margin:
  `S = 0.7 × (win ? 1 : 0) + 0.3 × min(1, max(0, (opponentNet − yourNet) / opponentNet + 0.5))`
  This prevents "win by 1 WPM = win by 40 WPM" inflation and softens rating volatility.
- **Draws** (finish within 0.5s): S = 0.5.
- **Forfeit/disconnect:** counted as loss with S = 0, K reduced to 10 (limits rage-quit rating manipulation).
- **Inactivity decay:** after 30 days, −15 rating/week down to a floor of 800 (keeps ladders honest). Decay is **suspended** for players who only play the Daily Gauntlet (protects casual users).
- **Anti-farm:** a player cannot gain rating from the same opponent more than twice per 24h.

### 8.3 Anti-cheat (existential — a typing ladder without this is worthless)

| Threat | Detection | Response |
|---|---|---|
| **Paste** | Block paste/keydown-less input; require per-character `beforeinput` events | Run invalid, no rating change |
| **Autocorrect / spellcheck / IME** | Disable on input; detect composition events; compare keydown stream to resulting text | Ranked disabled for the run; flag account after 3 |
| **Macro / key-repeat bot** | Keystroke interval variance; impossible inter-key intervals (<8ms sustained) | Shadow-flag, exclude from leaderboards, require CAPTCHA |
| **Scripted typing (JS injection / AI agent)** | Server-side replay: client sends timestamped keystroke log; server re-simulates the run and compares final text + timing distribution | Run rejected; telemetry anomaly score |
| **Speed impossible for humans** | Hard ceiling: >300 CPM sustained for 10s → manual review queue | Auto-exclude from top leaderboards until reviewed |
| **Account sharing / smurfing** | Device fingerprint + rating-gap detection in duels | Rating freeze, review |

- **Telemetry privacy:** store only *aggregate* timing (per-key medians, bigram latencies), not full keystroke logs, except for top-100 leaderboard runs (kept 30 days for verification). This must be stated in the privacy policy in plain language.
- **Decision:** no anti-cheat arms race in v1 beyond paste/IME/interval checks. Full replay verification ships with ranked (v1.1), not before.

---

## 9. Information architecture and screens

### 9.1 Routes

| Route | Purpose |
|---|---|
| `/` | Play immediately (Daily Gauntlet), plus "Duel now" and "Free play" |
| `/daily` | Today's Gauntlet, past Gauntlets archive (read-only, no rating) |
| `/duel` | Matchmaking queue + race |
| `/race/:id` | Live race room (shared URL, spectatable if public) |
| `/play` | Free play (time / words / quote / custom text / code) |
| `/result/:id` | Result + Coach analysis + share |
| `/profile/:handle` | Public profile: rank, bests, recent runs, graphs, badges |
| `/leaderboard` | Global / per-language / per-country / per-club |
| `/clubs` `/clubs/:id` | Club discovery, club page, club wars |
| `/arena` | Arena Nights schedule, live event, past brackets |
| `/learn` | Coach dashboard: weaknesses, drills, progress over time |
| `/settings` | Layout, language, theme, sound, accessibility |
| `/about` | What this is, who made it, roadmap (public, honest) |

### 9.2 Screen specifications (key ones)

**Race screen (the core surface):**
- Full-bleed, minimal. Text block centered, 3 lines visible max, auto-scrolling by line.
- Current character: high-contrast caret. Correct = default color. Incorrect = red underline, **does not advance** (block mode) or advances in "stop-on-error off" mode (user setting).
- Opponent progress: thin bar at top, avatar + WPM, live. No distracting animations during the race.
- Live readout: WPM (large, right), accuracy (small), time remaining.
- **Zero chrome during the race.** No ads, no chat, no notifications. This is a promise.

**Result screen:**
- Big: net WPM + percentile. Secondary: accuracy, consistency, raw.
- Rank delta animation (satisfying, ~600ms, skippable).
- **Coach panel** (collapsed by default on first visit, expanded after 3 races).
- Share button → preview of the exact card text, one tap to copy / share sheet.
- "Rematch", "Daily", "Drill 90s".

**Profile:**
- Rank badge, division, season record, streak.
- Speed graph over time (weekly median), accuracy graph.
- **"Rival" panel:** your closest-rated friends, with head-to-head record. (Chess.com's most underrated retention feature.)

### 9.3 Empty and failure states

- No opponent in 12s → pacing ghost, labelled "Ghost (bot) — 94% of your speed".
- Offline → free play only, runs queued locally, synced on reconnect.
- Ranked blocked (no account) → "Play 10 free races to unlock ranked" with a progress bar, not a wall.

---

## 10. Visual identity and sound

**Direction:** *"a dojo, not a dashboard."* Dark-first, high contrast, typographic. Think: a fighting-game character-select screen crossed with a Swiss typography poster.

- **Palette:** near-black base (#0B0C0E), one hot accent (amber/acid green), one cold accent (electric blue) for opponents. Colors carry meaning: **you = warm, opponent = cold**.
- **Type:** a mono for race text (JetBrains Mono for Latin; IBM Plex Sans Arabic for Arabic), a strong grotesque for UI. Race text must be **legible at 3 sizes** and shape correctly in RTL.
- **Motion:** minimal during play, expressive in results. Rank-up = the one moment of spectacle.
- **Sound:** mechanical-keyboard ASMR-adjacent but optional and **off by default** (typing sound is a real sensory need for some, a distraction for others). Distinct cues: error (soft, non-punishing), finish, rank-up. No music during ranked.
- **Share card aesthetics:** must look good as a screenshot on a phone. Bold number, tiny grid, brand mark bottom-right.

> **Decision:** no 3D, no characters, no "car" metaphor, no space shooter. The text *is* the game. This keeps the build cheap and the brand adult.

---

## 11. Brand and naming

**Chosen:** **Keystorm** — *keys + storm*. Selected by the owner on 2026-11-09.

**Why it works**

- **It says the two things at once:** *keys* (the instrument) and *storm* (the intensity, the crowd, the event). The name carries the product's core promise — thousands of keystrokes colliding at once — without needing a subtitle.
- **It scales from product to event.** A single race is a *storm*; a 100-player Arena Night is *the storm*. The name is already the name of the flagship mode (§7.4).
- **It is language-neutral and safe.** No negative reading in Arabic, Darija, French or English. It survives translation because it is made of two international words.
- **It is adult and competitive.** It avoids the "car", "shooter" and "classroom" associations that lock competitors into a single audience.
- **It is visually ownable.** A wordmark where the *storm* is rendered as kinetic keystroke strokes / speed lines. The logo can animate (letters arriving as if typed) — a brand asset that is itself a demo of the product.
- **It is spellable after hearing it**, which matters for a product about typing.

**Known risks (accepted)**

- 8 letters / 2 words glued together → risk of being written "Key Storm" or misspelled "Keystrom". *Mitigation:* always set the wordmark as one word with a visual seam; own the common misspellings as redirects; never rely on the name alone — always pair it with the "typing arena" descriptor in metadata.
- "Storm" is a common marketing word (appears in many tech brands). *Mitigation:* the compound **Keystorm** is the distinctive unit; the wordmark and the category (competitive typing) do the differentiating.
- **Domain — solved (2026-11-09):** the product will live on **`keystorm.isamchajia.dev`**, a subdomain of Isam's own domain. No purchase needed; `keystorm.com` remains taken by a third party and is not required. Trademark and social handles are still unchecked.

**Tagline options**

1. *"Typing is a sport."* — the category-defining line. Use as the primary.
2. *"Ride the storm."* — event / Arena Nights.
3. *"Where keystrokes become storms."* — brand film / About page.
4. *"Type. Rank. Rule."* — short, three-beat, works on a t-shirt.
5. Arabic: *"الكيبورد هو الملعب."* (the keyboard is the field) / Darija: *"الكلاڤيي هو الملعب."*

**Naming alternates (considered, not chosen)**

| Name | Meaning | Why it lost |
|---|---|---|
| **Zarba** (ضربة) | "strike" | Strong, but reads aggressive/one-note; weaker as an event brand |
| **Ranka** | rank + arena | Safest globally, but generic and no story |
| **Harf** (حرف) | "letter" | Elegant and on-brand, but risks being heard as "barf" in English |
| **Sibaq** (سباق) | "race" | Literal but hard to spell for non-Arabs |
| **Nabd** (نبض) | "pulse" | Indirect; needs explaining |
| **Nokta** (نقطة) | "dot" | Charming, but reads small/childlike |
| **Taqa** (طاقة) | "energy" | Generic, no technical anchor |
| **Thock** | mechanical-keyboard sound | Perfect for insiders, opaque for everyone else |
| **Mizan** (ميزان) | "balance" | Beautiful ELO metaphor, but all domains taken |
| **Klawi** | Darija "keyboard" | Rejected: reads as *klaoui* ("kidneys") |

**Action required before any public use:** point **`keystorm.isamchajia.dev`** at the deployment (§15 / ARCHITECTURE.md), trademark search in MA/EU/US, reserve handles on X, Instagram, TikTok, Discord, GitHub, YouTube. Do this **before** the first public post — the name is the one asset that cannot be re-shipped cheaply after launch.

---

## 12. Growth and virality engine

Fame is not a launch event; it is a system. Five mechanisms, in priority order:

1. **The share card** (§7.1) — plain text first (works everywhere), image second. Every card is a playable link.
2. **The clip** — Arena Nights and "rank-up moments" are designed to be recorded. Provide a built-in **clip export** (last 10 seconds of a race as a vertical video with overlay) in v2. Typing-speed videos are already a proven TikTok format; we make them effortless.
3. **The rival** — "you and @amine are 4 rating apart" is the most shareable sentence in the product. Weekly "rivalry" notification.
4. **Programmatic SEO** — one indexable page per (language × mode × text): "Arabic typing test — 60 seconds", "Darija typing game", "Morocco typing leaderboard". These pages are *playable*, not articles. This is the durable acquisition channel and the reason to build the corpus properly.
5. **Community seeding** — r/typing, r/MechanicalKeyboards, r/Morocco, r/learn_arabic, Discord servers, university clubs, Product Hunt, Hacker News ("Show HN: I built a ranked ladder for typing"), and Moroccan/Algerian tech communities.

**What we will not do:** paid user acquisition, fake scarcity, loot boxes, dark-pattern notifications, "invite 3 friends to unlock".

**Launch sequence (see §19):** Arabic-first soft launch → English global launch → Arena Nights event as the "moment".

---

## 13. Retention design

| Mechanic | Why | Ethical guardrail |
|---|---|---|
| Daily Gauntlet + streak | Strongest known daily habit mechanic | 1 free streak freeze/week; no paid streak repair |
| Weekly league (30 players) | Small pond = always winnable | Never show demotion threats in push notifications |
| Rival panel | Social accountability | Opt-in only |
| Season rewards (cosmetic) | Long-term goal | Nothing purchasable affects rating |
| Coach progress ("−18% on `th`") | Proves the product works | Only real measurements |
| Clubs | Belonging | No forced recruitment mechanics |

**Notification policy (hard rule):** maximum **1 push per day**, and only if it contains a fact the user cares about (daily unlocked, rival beat you, league result). No "we miss you" messages. Ever.

---

## 14. Accessibility and inclusion

- **Full keyboard operation** of the entire UI (it is a typing product; this is non-negotiable).
- **Screen reader:** race text announced in chunks; live regions for WPM every 10s (not every keystroke — that would be unusable).
- **Low-vision mode:** large text, high contrast, reduced motion, colorblind-safe correct/incorrect palette (use shape/underline, not color alone).
- **Dyslexia-friendly option:** OpenDyslexic, wider letter spacing, no auto-scroll (page mode).
- **One-handed / alternative input:** "slow mode" with no timer and full accuracy focus.
- **Reduced motion** respects `prefers-reduced-motion`.
- **Language completeness:** UI fully translated (ar, fr, en, es) — not machine-translated placeholders at launch.

---

## 15. Technical architecture (recommendation, not mandate)

### 15.1 Stack

| Layer | Choice | Reason |
|---|---|---|
| Web app | **Next.js (App Router) + TypeScript + Tailwind** | Isam's existing strength; SSR for SEO pages; fast iteration |
| Race engine | **Vanilla TS module**, framework-free, `<canvas>`-free (DOM text nodes) | Input latency must be < 16ms; React re-renders on keystrokes are the classic mistake. Render imperatively. |
| Realtime | **Cloudflare Durable Objects** (or Colyseus/Fly.io if self-hosting preferred) | Cheap 1v1 rooms, global edge, no idle server cost; alternative: PartyKit |
| DB | **Postgres** (Neon/Supabase) | Relational fit for ratings, matches, seasons |
| Cache / queues | **Redis** (sorted sets for leaderboards, matchmaking queue) | Sub-ms leaderboard reads |
| Auth | **Anonymous-first** (device id) → magic link / Google / Apple | Removes the signup wall from the funnel |
| Corpus | Postgres + versioned JSON files in repo | Reproducible, reviewable, diffable |
| Analytics | PostHog (self-hostable) or Plausible + custom events | Privacy-friendly; EU/MENA audience |
| Deploy | Vercel (web) + Cloudflare (realtime) | Zero-ops at MVP scale |

### 15.2 The typing engine (the actual hard part)

- **State:** `text[]` (array of expected graphemes), `index`, `errors[]`, `keystrokeLog[]`.
- **Input:** `keydown` for physical key identity (for heatmaps), `beforeinput` for produced character (for IME/Arabic correctness). **Both are required** — keydown alone breaks Arabic layouts; beforeinput alone loses key identity.
- **Comparison unit:** Unicode **grapheme clusters** (via `Intl.Segmenter`), not code units — required for Arabic ligatures, combining marks, and emoji.
- **Rendering:** one `<span>` per grapheme is simple but slow past ~800 chars; use a windowed renderer (render ±200 chars around the cursor). Virtualize.
- **Timing:** `performance.now()` per keystroke; no `setInterval` for WPM (derive from the log).
- **Anti-cheat hooks:** `paste`, `drop`, `compositionstart`, `autocorrect` detection, `keydown` repeat flag.

### 15.3 Data model (core tables)

```
users(id, handle, email, locale, layout, created_at, settings_json)
ratings(user_id, mode, rating, rd, matches, season_id, updated_at)
matches(id, mode, text_id, started_at, ended_at, player_a, player_b, result, rating_delta_a, rating_delta_b)
runs(id, user_id, match_id, net_cpm, raw_cpm, accuracy, consistency, errors, keystroke_meta_json, verified)
texts(id, lang, layout, source, license, difficulty, chars, content, tags[])
bigrams(user_id, lang, pair, median_ms, error_rate, sample_size, updated_at)
clubs(id, name, slug, owner_id, rating, visibility)
club_members(club_id, user_id, role)
seasons(id, starts_at, ends_at, name)
leagues(id, season_id, division, week, user_id, points)
daily_challenges(date, text_id, seed)
```

### 15.4 Performance budgets

| Metric | Budget |
|---|---|
| First keystroke possible (cold, 4G) | < 1.5s |
| Keystroke → visual feedback | < 16ms (1 frame) |
| Race start sync error between clients | < 60ms |
| WS round-trip (regional) | < 80ms p95 |
| Result screen render | < 300ms |
| Lighthouse performance (mobile) | ≥ 90 |
| JS bundle for race route | < 120KB gzipped |

### 15.5 Cost model (MVP scale)

At ~10k DAU with 60-second races: realtime cost is dominated by **connections**, not CPU. Durable Objects/PartyKit pricing makes 1v1 duels cheap; a self-hosted Node WS server with sticky sessions is the fallback if costs surprise. **Decision:** do not build custom infra before 50k DAU.

---

## 16. Analytics and success metrics

### 16.1 North Star

> **Weekly Ranked Races per Active Player (WRRAP)** — measures whether typing has become a *habit with stakes*, not a one-off test.

### 16.2 Supporting metrics

| Funnel | Metric | v1 target |
|---|---|---|
| Acquisition | Daily Gauntlet visitors → played | > 70% (no signup wall) |
| Activation | First-run → account created | > 25% |
| Activation | Account → first ranked duel | > 60% |
| Retention | D1 / D7 / D30 | 35% / 15% / 6% |
| Engagement | Races per active day | ≥ 3 |
| Virality | Share rate per daily result | > 8% |
| Virality | K-factor (invites × conversion) | ≥ 0.35 |
| Skill | Median net WPM gain after 4 weeks | ≥ +8% |
| Health | Ranked run rejection rate (anti-cheat) | < 2% |
| Quality | p95 input latency | < 16ms |

### 16.3 Event taxonomy (minimum)

`page_view`, `gauntlet_started`, `gauntlet_finished`, `share_clicked`, `share_completed`, `signup_completed`, `duel_queued`, `duel_matched`, `duel_finished`, `drill_started`, `drill_finished`, `rank_up`, `season_viewed`, `club_joined`.

Every event carries: `locale`, `layout`, `script`, `is_guest`, `rating_bucket`, `device`.

### 16.4 The one experiment to run first

**A/B: share card content.** Variant A = percentile only. Variant B = percentile + consistency grid. Measure share rate. This single test determines whether the growth engine works.

---

## 17. Monetization (ethical, deferred)

**Principle: the game is free, forever. Ranked is never paywalled, never ad-supported.**

| Stream | What | When | Notes |
|---|---|---|---|
| **Cosmetics** | Caret skins, keyboard themes, profile frames, season badges, sound packs | v1.2 | The osu!/Valorant model; high margin, no power |
| **Keystorm Pro** | Deep analytics history, unlimited custom texts, advanced Coach reports, CSV export | v1.5 | ~$3–5/month; targets the Programmer persona |
| **Schools / Clubs B2B** | Private rooms, teacher dashboard, class leaderboards, no ads | v2 | Per-seat; the durable revenue |
| **Tournament sponsorship** | Arena Nights sponsored by keyboard brands | v2 | Natural fit with the mechanical-keyboard audience |
| **Explicitly rejected** | Ads in ranked, pay-to-win, loot boxes, selling user data, selling typing data | — | Would destroy the brand's core promise |

**Decision:** monetization is not a v1 requirement. Ship the free product until retention is proven.

---

## 18. Roadmap and scope

### 18.1 Phase 0 — "The Wedge" (3–4 weeks, solo)

**Goal:** a complete, shareable single-player product that proves the daily loop.

| Must | Should | Won't |
|---|---|---|
| Typing engine (Latin + Arabic, correct shaping) | Local persistence of history | Accounts |
| Free play (time / words / quote) | Ghost race vs own best | Multiplayer |
| **Daily Gauntlet + share card** | Basic local stats | Coach |
| Arabic / English / French corpora | Dark/light themes | Clubs, seasons |
| Playable share links (recipient plays same text) | On-screen keyboard for Arabic | Mobile app |
| Responsive web (desktop-first) | | Payments |

**Exit criteria:** 100 external players, > 8% share rate, > 25% D7 return.

### 18.2 Phase 1 — "The Arena" (6–8 weeks)

Accounts, ELO, ranked 1v1 duels, matchmaking + pacing bots, leaderboards, profiles, seasons v0 (single ladder), anti-cheat (paste/IME/interval), Postgres + Redis, realtime service.

**Exit criteria:** 1,000 registered, 300 DAU, 3+ races/active day, p95 latency < 16ms.

### 18.3 Phase 2 — "The Sport" (8–10 weeks)

Divisions + weekly leagues + season rewards, Clubs + Club Wars, Coach v1 (heatmap + bigram drill), Type Your Own, public profiles, rival panel, programmatic SEO pages.

**Exit criteria:** D30 > 8%, club creation > 50/week, Coach drill completion > 40%.

### 18.4 Phase 3 — "The Spectacle" (8 weeks)

Arena Nights battle royale, spectator mode, clip export, streamer kit, tournaments, sponsorships.

**Exit criteria:** 500+ concurrent viewers on an Arena Night, 50+ user-generated clips.

### 18.5 Phase 4 — "The Platform"

PWA/mobile-optimized, schools B2B, more scripts (Hindi, Bengali, Turkish, Russian), public API, community text packs.

---

## 19. Launch plan

1. **Private alpha (week 4 of Phase 0):** 20 people from r/typing + Moroccan dev Discords. Fix the engine, not the features.
2. **Arabic soft launch:** Moroccan/Algerian/Egyptian tech communities, TikTok Darija creators, university groups. Measure share rate *specifically* — this validates H4.
3. **Global launch:** Product Hunt + "Show HN" + r/typing + r/MechanicalKeyboards. The hook: *"a ranked ladder for typing, Arabic included."*
4. **The moment:** first **Arena Night** — 100 players, live on Twitch, clipped to TikTok. This is the fame attempt, not the launch.

**Assets required before global launch:** 30-second vertical demo video, 6 screenshots, a public honest roadmap page, a `#1 player` profile page that looks impressive, press kit.

---

## 20. Success criteria

**The project is a success if, 6 months after global launch:**

| Tier | Criterion |
|---|---|
| **Minimum (worth the effort)** | 5,000 registered players, 800 DAU, D30 ≥ 8%, portfolio-grade product with real users |
| **Strong (famous in the niche)** | 50,000 registered, 5,000 DAU, the default answer to "is there a competitive typing game?", cited by typing YouTubers |
| **Breakout (famous)** | 250,000+ registered, Arena Nights regularly streamed, an Arabic typing community that didn't exist before, keyboard-brand sponsorships |

**The project is a failure if:** players play once and never return (D7 < 5%), or the ranked ladder is not trusted because of cheating.

---

## 21. Risks and mitigations

| # | Risk | Severity | Mitigation |
|---|---|---|---|
| R1 | **Arabic text rendering/typing engine is harder than expected** (shaping, RTL cursor, IME) | High | Build the Arabic engine **first**, before any game logic. Prototype in week 1. If it fails, English-only launch with Arabic at v1.2 — but do not fake it. |
| R2 | **Cold start**: no opponents in queue | High | Ghost races + pacing bots from day one; never show an empty lobby; regional queues merged by language. |
| R3 | **Cheating destroys ladder trust** | High | Replay verification for top ranks, aggressive paste/IME blocking, public anti-cheat page, manual review queue. |
| R4 | **Monkeytype/Nitro Type ship a ranked mode** | Medium | Our moat is Arabic + community + brand, not the mechanic. Speed of iteration and cultural specificity. |
| R5 | **"Famous" doesn't happen** — a good product with no audience | High | The share card and the clip are *product requirements*, not marketing afterthoughts. If share rate < 5% after 2 iterations, the thesis is wrong — pivot the artifact, not the game. |
| R6 | **Scope creep** (clubs, seasons, coach, BR all at once) | High | Phase gates with numeric exit criteria. Ship Phase 0 alone even if it feels small. |
| R7 | **Solo-dev burnout / no time** | Medium | Phase 0 is deliberately 3–4 weeks. Every phase must end in something shippable and demoable. |
| R8 | **Corpus licensing** | Medium | Public domain + original + user-provided only. No scraping copyrighted books. Keep `license` per text. |
| R9 | **Privacy of keystroke telemetry** | Medium | Aggregate-only by default, full logs only for verified top runs, plain-language policy. |
| R10 | **Arabic corpus quality** (bad texts kill credibility) | Medium | Native review of every Arabic text; no machine-generated filler; Darija texts reviewed by a Moroccan speaker. |

---

## 22. Open questions (decisions needed from Isam)

1. **Beachhead:** Arabic-first (smaller, defensible, unique) vs English-first (bigger, crowded, faster to validate)? *Recommendation: Arabic-first content + English UI at launch, so nobody is excluded.*
2. **Scope of Phase 0:** is 3–4 weeks realistic given other active projects (CareerOS, MailFlow, portfolio)?
3. **Name:** **decided — Keystorm** (2026-11-09). Remaining action: buy the domains and reserve the handles *before* the first public post.
4. **Multiplayer infra:** Cloudflare Durable Objects vs self-hosted Node/Colyseus — depends on willingness to manage servers.
5. **Is this a portfolio piece or a real business?** This changes Phase 3/4 decisions (spectator tooling, B2B, monetization) but **not** Phase 0.
6. **Does the brand need to be bilingual (Arabic logo/lockup)?**

---

## 23. References (checked 2026-11-09)

1. Monkeytype — product description and feature set: <https://monkeytype.com/about>
2. TypeBlast, "The 8 Best Free Typing Games in 2026 — Tested & Compared" (competitive landscape, Nitro Type classroom claim): <https://typeblastgame.com/best-typing-games>
3. TypeRacer: <https://play.typeracer.com/> · Nitro Type: <https://www.nitrotype.com/>
4. keybr (adaptive drills) — referenced via source 2.
5. Epistory / Nanotale — Typing Chronicles (premium narrative typing games): <https://nanotalegame.com/> and Steam listing for Epistory.
6. Ultimate Typing Championship: <https://ultimatetypingchampionship.com/>
7. Steam Typing Fest (2026) — evidence of platform-level commercial interest in the genre: <https://www.youtube.com/watch?v=4P-0OI3scWk>
8. Arabic typing education market (drill/courseware only, no competitive game found):
   - edclub Arabic typing course: <https://www.edclub.com/library/تحدي-الطباعة>
   - Arabic Typing Lab: <https://arabictypinglab.com/>
   - Arabic Typing 101: <https://arabictyping101.com/ar>
   - Maher Typing: <https://maher-typing.com/>
9. Newzoo, 2026 global games market key numbers (context only, not used for sizing): <https://newzoo.com/articles/2026-global-games-market-key-numbers/>
10. NYT, "What It's Like to Type 200 Words Per Minute" (competitive typing culture): <https://www.nytimes.com/2022/04/27/style/speed-typing-competitive.html>

> **Verification rule:** every number in §5 and §20 must be re-checked against its source before being repeated publicly. Any figure that cannot be re-verified is removed, not softened.

---

## 24. Appendix A — Why this is different, in one table

| Question a user asks | Monkeytype | TypeRacer | Nitro Type | **Keystorm** |
|---|---|---|---|---|
| "How fast am I?" | ✅ best in class | ✅ | ✅ | ✅ |
| "Who can I beat?" | ❌ | ✅ (random) | ✅ (kids) | ✅ ranked by skill |
| "Am I getting better?" | ⚠️ graphs | ❌ | ❌ | ✅ Coach proves it |
| "Why should I come back tomorrow?" | ❌ | ⚠️ | ⚠️ | ✅ Daily Gauntlet + streak |
| "Can I show someone?" | ⚠️ screenshot | ⚠️ | ⚠️ | ✅ designed share card |
| "Can I type in Arabic?" | ⚠️ exists, not first-class | ⚠️ | ❌ | ✅ first-class |
| "Can I watch the best?" | ❌ | ⚠️ | ❌ | ✅ Arena Nights |
| "Is my rank real?" | ❌ no rank | ❌ | ⚠️ | ✅ ELO + anti-cheat |

## 25. Appendix B — The one-sentence version

> Keystorm is chess.com for typing: a ranked, seasonal, shareable arena where a 60-second race has stakes, a rank, a rival, and a card you can send to a friend — and where Arabic is a first-class citizen, not a translation.

---

## 26. Decision log — 2026-11-10

These decisions update the earlier draft. Historical sections are kept; where they conflict, this log wins.

### Modes
- **Duel is casual 1v1**, not ranked. No signup required for casual play.
- **Ranked battle mode is Battle Royale**, not ranked 1v1. See `GAME_MODES.md`.
- `/play` becomes the **mode hub**, not a free-play-only page. Existing PRD §9.1 `/play` is superseded.
- Free Play moves to `/practice`.

### Battle Royale
- MVP default is **5 players total and 3 rounds**, not 100 players / 6 rounds.
- Default elimination: **5 → 3 → 2 → 1** (slowest 2, then slowest 1, then final head-to-head).
- The owner can change the player count, rounds, elimination, timers, and text category in `/admin`; new matches snapshot the settings.
- 100-player Arena Nights remains a later spectacle, not the MVP.

### Custom Rooms
- Rooms hold **2–8 players**; host can start with as few as 2.
- Every room has a **6-digit Room ID**.
- Visibility is **public** or **private**.
- Private rooms require a separate **4–6 character code**; private rooms are hidden from `/rooms`.
- Rooms are custom Battle rooms for now; Duel stays separate.
- 3 rounds, cumulative points, highest total wins.

### Owner dashboard
- `/admin` is the owner’s single settings dashboard for all modes.
- Owner controls BR player count, rooms, Duel, Daily, text categories, economy, feature flags, and maintenance.
- Values live in `game_settings`, never hardcoded; every change is audited.
- Production access is owner-role only; mock mode is open during Phase 1.

### Text corpus
- Texts are **curated**, not generated random strings.
- Categories: common words, prose, code, science, history/culture, quotes; later Darija, Tamazight, mixed drills.
- Daily is deterministic; Duel/Rooms use controlled random from reviewed pools; BR uses curated escalating rounds.
- Every published text carries source, license, difficulty, summary, takeaways, and glossary.
- A post-race learning card shows what the player typed and 2–3 verified takeaways. No learning content during rated races.
- Code category uses valid, purposeful snippets; “what this code does” is shown after the race.

### Delivery order
1. Documentation in `.documents/`.
2. Next.js front end with mock data.
3. Supabase integration.

### Related documents
`GAME_MODES.md`, `ROOMS_ADMIN.md`, `TEXT_CORPUS.md`, `ECONOMY.md`, `ARCHITECTURE_DATA.md`, `ROADMAP_QA.md`.
