# Book of Tales — Multi-Game Roadmap

Roadmap for evolving `Future King` into the **`book-of-tales`** monorepo supporting both *Tales of the Arthurian Knights* (`futureking.sornars.com`) and *Tales of the Arabian Nights (Z-Man Edition, 2009)* (`scheherazade.sornars.com`).

---

## [x] Future King Table Ergonomics Milestones *(Completed)*

- **Milestone 1**: Phone-friendly lookup, client-side IndexedDB `tales.json` import (`CodexManagerModal`), copyright-safe Vite build guard.
- **Milestone 2**: `Location #` & `Current Age #` Table Context Bar + pure formula evaluator (`formulaEval.ts`).
- **Milestone 3**: Interactive `1d6` + physical die Skill Check Roller (`SkillCheckModal.tsx`, `skillChecks.ts`) with spoiler-safe auto-reveal.

---

## Multi-Game Monorepo Roadmap

### [ ] Phase 1 — Monorepo Foundation (`book-of-tales`) *(In Progress)*
- Extract shared reader shell, lookup/bookmarks/history, IndexedDB storage (`meta.gameId` & `extras` support), `shouldAutoJump` (`fixed-length` + `unique-prefix`), and `createCodexViteConfig()` into `packages/codex-core`.
- Migrate Future King into `apps/futureking` preserving `fk-*` localStorage keys, `futureking-codex` IndexedDB store, and 100% feature parity.
- Modularize `pipeline/` into `pipeline/core/` + `pipeline/games/arthurian/`.
- Switch deployment workflow to GitHub Actions → Cloudflare Workers Static Assets (`futureking.sornars.com`).

### [ ] Phase 2 — `apps/scheherazade` (`scheherazade.sornars.com`) — Book of Tales Reader v1
- Scaffold `apps/scheherazade` on `@book-of-tales/core`:
  - Lapis/Gold (Parchment) & Starlit Night (Candlelight) themes + arabesque SVG ornaments.
  - Entry IDs `1`–`2533` with `unique-prefix` auto-jump and Arabian cross-reference tokenizer (`See N`, `Go to N`, `paragraph N`).
  - Arabian Table Assist: Destiny Die (`- / 0 / +`) paragraph `±1` shifter, spoiler-safe `d6` / Destiny Die outcome bracket roller, and `D` / `S` / `W±` reward badge styling.
  - Original Arabian sample entries (`apps/scheherazade/src/data/sampleTales.ts`).
- Implement `pipeline/games/scheherazade/`:
  - 2-column Z-Man 2009 Book of Tales OCR prompt + parser + unit tests, validated on a 5–10 page sample before full extraction.
- Add `deploy-scheherazade` job to `.github/workflows/deploy.yml` targeting Cloudflare Worker `scheherazade` (`scheherazade.sornars.com`).

### [ ] Phase 3 — Arabian Nights Encounter Tables & Reaction Matrices
- Extract/compile Encounter Tables & Reaction Matrices (`A`–`O`) locally into `tales.json` under `dataset.extras` (so mobile users still import a single `tales.json` into IndexedDB).
- Plug an **Encounter / Matrix** tool into `GameConfig.extraHeaderTools` allowing players to pick Encounter → Table → Matrix Letter + Action → roll Destiny Die (`- / 0 / +`) → jump directly to the resulting paragraph.

---

## Future King Backlog
- **Knight Sheet & Story Token Tracker**: Plug into `GameConfig.extraHeaderTools` to track the 12 Skills, Renown, Destiny Points, Statuses, Quests, and Story Tokens.
- **Read-Aloud Narration (TTS)**: Web Speech API play/pause controls in `packages/codex-core`.
