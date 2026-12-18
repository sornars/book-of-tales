# Book of Tales — Multi-Game Roadmap

Roadmap for evolving `Future King` into the **`book-of-tales`** monorepo supporting both *Tales of the Arthurian Knights* (`futureking.sornars.com`) and *Tales of the Arabian Nights (Z-Man Edition, 2009)* (`scheherazade.sornars.com`).

---

## [x] Future King Table Ergonomics Milestones *(Completed)*

- **Milestone 1**: Phone-friendly lookup, client-side IndexedDB `tales.json` import (`CodexManagerModal`), copyright-safe Vite build guard.
- **Milestone 2**: `Location #` & `Current Age #` Table Context Bar + pure formula evaluator (`formulaEval.ts`).
- **Milestone 3**: Interactive `1d6` + physical die Skill Check Roller (`SkillCheckModal.tsx`, `skillChecks.ts`) with spoiler-safe auto-reveal.

---

## Multi-Game Monorepo Roadmap

### [x] Phase 1 — Monorepo Foundation (`book-of-tales`) *(Completed)*
- Extract shared reader shell, lookup/bookmarks/history, IndexedDB storage (`meta.gameId` & `extras` support), `shouldAutoJump` (`fixed-length` + `unique-prefix`), and `createCodexViteConfig()` into `packages/codex-core`.
- Migrate Future King into `apps/futureking` preserving `fk-*` localStorage keys, `futureking-codex` IndexedDB store, and 100% feature parity.
- Modularize `pipeline/` into `pipeline/core/` + `pipeline/games/arthurian/`.
- Switch deployment workflow to GitHub Actions → Cloudflare Pages (`futureking.sornars.com`).

### [x] Phase 2 — `apps/scheherazade` (`scheherazade.sornars.com`) — Book of Tales Reader v1 *(Completed)*
- Scaffold `apps/scheherazade` on `@book-of-tales/core`:
  - Lapis/Gold (`Parchment`) & `Starlit` (`candlelight`) themes + arabesque SVG ornaments.
  - Entry IDs `174`–`2600` (Z-Man 2009) with `unique-prefix` auto-jump and Arabian cross-reference tokenizer (`See N`, `Go to N`, `paragraph N`).
  - Arabian Table Assist: Destiny Die (`- / 0 / +`) paragraph `±1` shifter, spoiler-safe `d6` / Destiny Die outcome bracket roller, and `D` / `S` / `W±` reward badge styling.
  - Original Arabian sample entries (`apps/scheherazade/src/data/sampleTales.ts`).
- Implement `pipeline/games/scheherazade/`:
  - 2-column Book of Tales PDF OCR (`pages 16–300`, `book_page_offset=0`), Places of Power (`174`–`182`) chart parser, Z-Man 2009 ALL-CAPS / `(mandatory)` / 2d6 parser, TTS `pglist` tile downloader (`fetch_tts.py`), batched Gemini Vision OCR (`ocr_tts.py`), and unit tests.
- Add `deploy-scheherazade` job to `.github/workflows/deploy.yml` targeting Cloudflare Pages project `scheherazade` (`scheherazade.sornars.com`).

### [x] Phase 3 — Arabian Nights Encounter Tables & Reaction Matrices *(Completed)*
- [x] Extract/compile Encounter Tables (`1–121`) & Reaction Matrices (`A`–`O`) locally into `matrices.json` and `tales.json` under `dataset.extras` (zero-OCR PDF extractors `parse_encounters.py` and `parse_matrices.py`, so mobile users still import a single `tales.json` into IndexedDB).
- [x] Plug an **Encounter / Matrix** tool (`EncounterMatrixModal.tsx`) into `GameConfig.extraHeaderTools` allowing players to pick/roll Encounter Table → Matrix Letter + Action → Destiny Die (`- / 0 / +`) → jump directly to the resulting paragraph.

### [x] Phase 4 — Cloud Sync, In-App PWA Updates & Pipeline Hygiene *(Completed)*
- [x] **Hardened In-App PWA Updates**: Prompt-based Service Worker (`registerType: 'prompt'`, `clientsClaim`, `updateViaCache: 'none'`), non-precached `version.json` build checks, Cloudflare `_headers`, and Settings **App Updates** + cache-safe **Reload** (`usePwaUpdater.ts`).
- [x] **Private Cloudflare R2 Codex Sync**: Authenticated Pages Functions (`/api/codex`, `/api/codex/meta` via `codexHandler.ts`), one-tap `CodexUpdateBanner`, `scripts/upload-codex.mjs`, and opt-in `.githooks/post-commit` auto-upload (`--if-changed`).
- [x] **Repeatable OCR Patch Pipeline**: Idempotent `pipeline/core/ocr_patches.py` applied automatically from local `data/<game>/ocr_patches.json` during parsing, plus auto-discovery of adjacent `matrices.json` and upload validation for `scheherazade`.
- [x] **Tabletop & Mobile Polish**: Spoiler-free Scheherazade Start Folio (`ArabianHomeView.tsx`), Places of Power Choice Cards with centered Destiny Die glyphs, grouped parent/child **Dice & Table Rollers** settings (`assistOptions.ts`), and compact mobile lookup placeholders.

### [x] Phase 5 — Read-Aloud Narration (TTS) *(Completed)*
- [x] **Lazy Gemini TTS + R2 Cache (`packages/codex-core/src/cloudflare/audioHandler.ts`)**: Generates narration audio once on demand (`Charon` for Future King, `Vindemiatrix` for Scheherazade via `gemini-2.5-flash-preview-tts`), caches WAV files privately in R2 behind Bearer auth (`/api/audio`), and serves replays at \$0 egress.
- [x] **Spoiler-Safe Narration UI (`useSpeechReader.ts`, `TaleBanner.tsx`, `TaleView.tsx`, `OutcomeAccordion.tsx`, `SettingsModal.tsx`)**: Header speaker button + inline playback bar (narrative/choices/prompt only, never collapsed outcomes), per-outcome **Listen** buttons inside expanded cards, live speed controls (`0.85×–1.3×`), and automatic offline Web Speech API fallback.

---

## Backlog
- **Knight Sheet & Story Token Tracker (`futureking`)**: Plug into `GameConfig.extraHeaderTools` to track the 12 Skills, Renown, Destiny Points, Statuses, Quests, and Story Tokens.
- **Character & Status Sheet (`scheherazade`)**: Track Destiny / Story Points, Wealth track, Skills, Statuses, and Treasures alongside outcome highlighting.
