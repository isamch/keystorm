# Keystorm — Economy

**Status:** Proposed; not final
**Date:** 2026-11-10
**Owner:** Isam
**Related:** `PRD.md`, `GAME_MODES.md`

## Currency model

| Currency | Who | Earned | Spent | Notes |
|---|---|---|---|---|
| **Diamonds** | Accounts only | Milestones, seasons, events | Cosmetics only | Premium; no gameplay power |
| **Sparks** | Guests + accounts | Daily, Duel, rooms, BR | Cosmetics, entry-free items | Soft currency; guest wallet is device-bound |
| **RP** | Accounts | Ranked BR only | Nothing | Never purchasable; season reset |

## Rules

- Cosmetics only: no pay-to-win, no stat boosts, no extra ranked attempts.
- No loot boxes in v1.
- Real-money Diamond purchases are **deferred** until legal/payment review.
- Guest players can earn capped Sparks; Diamonds and RP require a permanent account.
- Every balance change goes through `wallet_ledger`; never overwrite a balance without a ledger row.
- Daily streak Diamonds are awarded only to permanent accounts, never guests.

## Rewards (proposal — pending approval)

| Mode | Sparks | Diamonds | RP |
|---|---|---|---|
| Daily | 10–30 | Streak milestone only | No |
| Duel (casual) | 5–15, capped | No | No |
| Custom Room | 0 | No | No |
| Ranked BR | 20–50 | Season reward | Yes |
| Free Play | 0 | No | No |

## Store

- Cosmetic items: themes, carets, profile frames, share-card styles.
- Store is browsable by guests; purchase requires an account.
- Prices are server-authoritative; client never supplies a balance or price.

## Open decisions

- One currency (Diamonds only) vs Diamonds + Sparks.
- Real-money purchases in v1.
- Whether Daily streak rewards include Diamonds.
- Season reward quantities.
