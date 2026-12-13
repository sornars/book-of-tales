# Future King — Feature Roadmap

Roadmap for the next three table-ergonomics milestones on top of the indexed 1,296-entry Book of Tales PWA (`404ddb8`).

## Recommended Execution Order

```text
Milestone 1 (#2: Mobile Keypad & Deployment to futureking.sornars.com)
   └──► Milestone 2 (#3: Location # & Age # Auto-Calculator)
           └──► Milestone 3 (#5: Interactive Skill Check Roller)
```

Implement **Milestone 2** before **Milestone 3** so the Skill Check Roller reuses the pure formula evaluator for dynamic targets like `3 + Location #` and `5 + Current Age #`.

---

## [x] Milestone 1 — Phone-Friendly 4-Digit Keypad & Static Deployment to `futureking.sornars.com` (#2) *(Completed)*

**Goal:** Enable 1-handed 4-digit entry jumps on mobile without wrestling with a full system keyboard, and deploy the PWA publicly at `https://futureking.sornars.com` with client-side `tales.json` import into browser IndexedDB—keeping copyrighted Book of Tales prose strictly off git and off the public server.

### Deliverables

1. **Touch Numpad Modal (`src/components/NumpadModal.tsx`, `src/components/LookupBar.tsx`)**
   - Add a prominent keypad button inside `LookupBar` opening a bottom-sheet/modal `0–9` touch grid (48px+ tap targets).
   - Live 4-digit entry slot display (`_ _ _ _`) with instant codex lookup feedback (shows whether the typed ID exists and previews its book page number).
   - `Backspace`, `Clear`, quick-jump chips (`1000`, `Epilogue`), and an optional **Auto-jump on 4th digit** toggle (persisted in `useLocalStorage`).
2. **Client-Side Codex Import into IndexedDB (`src/lib/codexStorage.ts`, `src/lib/talesLoader.ts`, `src/components/CodexManagerModal.tsx`)**
   - Load priority in `talesLoader.ts`:
     1. Imported codex persisted in browser `IndexedDB` (works fully offline on `futureking.sornars.com` as an installed PWA).
     2. Local `/tales.json` (seamless during `npm run dev` on your own machine).
     3. Bundled `SAMPLE_TALES` fallback.
   - `CodexManagerModal.tsx` (opened from the codex badge in `HeaderBar`): file picker (`accept=".json,application/json"`) + schema validation (`meta`, `entries`), status summary (e.g., `Full Codex · 1,296 entries stored locally`), and `Clear / Re-import` actions.
3. **Copyright-Safe Production Build & 1-Step Deploy to `futureking.sornars.com`**
   - **Build guard (`vite.config.ts`)**: Exclude any local `public/tales.json` from `dist/` during `vite build` so a local production build or deploy can never accidentally publish copyrighted Book of Tales text publicly (while `public/tales.json` continues serving in `vite dev`).
   - **Static deploy setup**: Configure root `base: '/'`, add a GitHub Actions workflow (`.github/workflows/deploy.yml`) + `public/CNAME` (`futureking.sornars.com`) for push-to-deploy static hosting (also compatible with Cloudflare Pages / Netlify pointing at `npm run build` → `dist/`), and document the one-time `CNAME` DNS record for `futureking.sornars.com` in `README.md`.

### Verification Criteria

- `npm run typecheck`, `npm test` (unit tests for keypad input/auto-jump state helpers, IndexedDB storage/validation, and loader priority), and `npm run build`.
- Verify `dist/tales.json` does **not** exist after `npm run build` even when `public/tales.json` is present locally.
- Manual viewport check at `375px` width confirming no horizontal overflow and comfortable thumb reach.

---

## [x] Milestone 2 — Location `#` & Current Age `#` Auto-Calculator (#3) *(Completed)*

**Goal:** Eliminate manual arithmetic across the **~472 dynamic skill targets** (`454` `N + Location #`, `18` `N + [Current] Age #`) and **~477 dynamic Destiny rewards** (`347` `N + Location #/Number`, `112` `Location #`, `18` `[N +] [Current] Age #`) observed across the 1,296-entry codex.

### Deliverables

1. **Table Context Bar (`src/components/TableContextBar.tsx`)**
   - Compact collapsible control strip below `LookupBar` (persisted via `useLocalStorage`) with 1-tap selectors for:
     - **Current Age**: `1`, `2`, `3` (or unset)
     - **Location `#`**: `1`–`6` (or unset)
     - Quick `Clear` button so stale modifiers aren't carried between encounters.
2. **Formula Parser & Evaluator (`src/lib/formulaEval.ts`, `src/lib/formulaEval.test.ts`)**
   - Pure helper parsing and evaluating:
     - **Difficulty formulas**: `N`, `N + Location #`, `N + Current Age #`, `N + Age #` (plus `Automatic Success` detection).
     - **Reward formulas**: `Gain Destiny = Location #`, `Gain Destiny = N + Location #`, `Gain Destiny = N + Location Number`, `Gain Destiny = Age #`, `Gain Destiny = N + Current Age #`, `Gain Destiny = N + Age #`.
   - Returns `{ resolved: number; formula: string } | null`, falling back cleanly when a required context value (`Location #` or `Age #`) is unset or when special text rules apply (e.g., `4 + Location # of Destination City`).
3. **Inline Computed Badges (`src/components/OutcomeAccordion.tsx`, `src/components/TaleView.tsx`)**
   - Show computed target beside the raw difficulty badge (e.g., `3 + Location # → 7` when `Location # = 4`).
   - Show computed Destiny total beside dynamic reward pills (e.g., `Gain Destiny = 2 + Location # (6)`).

### Verification Criteria

- Unit tests in `src/lib/formulaEval.test.ts` covering every formula shape observed in `public/tales.json`.
- `npm run typecheck`, `npm test`, and `npm run build`.

---

## [x] Milestone 3 — Interactive Skill Check Roller (#5) *(Completed)*

**Goal:** Let players resolve skill checks via digital dice or physical table dice and auto-reveal **only** the matching Success or Failure outcome—preventing accidental spoilers.

### Deliverables

1. **Outcome Pairing & Resolution Logic (`src/lib/skillChecks.ts`, `src/lib/skillChecks.test.ts`)**
   - Group `TaleOutcome[]` entries into check pairs/actions by skill name, distinguishing:
     - **Rolled checks**: numeric or formula-based difficulty paired with `(Failure)` (covers single skills like `Sword & Shield`, compound skills like `Mounted or Sword & Shield`, and composite totals like `Total Martial Skill`).
     - **Rank-threshold / Destiny branches**: e.g., `Divinity (4 Ranks or higher)`, `Romance (0 - 2 Ranks)`, `Destiny Points (7 - 11)` — kept as direct non-rolled toggles.
     - **Automatic / Narrative decisions**: e.g., `Automatic Success`, `<Skill> Victory`, `From dawn until dusk` — kept as standard spoiler-protected accordions.
   - Pure resolver `resolveSkillCheck({ dieRoll, skillRank, target })` returning `total`, `target`, and `'success' | 'failure'`.
2. **Skill Check Roller Modal (`src/components/SkillCheckModal.tsx`)**
   - Triggered from a `Roll / Resolve` action on rolled outcome groups in `OutcomeAccordion`.
   - Displays Skill name and effective target (with inline `Location #` / `Age #` quick-picker if the check needs a missing table modifier).
   - **Skill Rank** stepper (`0`–`6`, expandable for `Total <Category> Skill` checks).
   - **Roll 1d6** button (animated/instant digital roll) **plus** `1`–`6` **Physical Die** buttons for players rolling real dice at the table.
3. **Spoiler-Safe Auto-Reveal (`src/components/OutcomeAccordion.tsx`)**
   - Displays a concise resolution summary banner (e.g., `Rolled 4 + Rank 2 = 6 vs Target 5 · Success!`) and expands **only** the matching outcome card while leaving the opposite outcome collapsed.

### Verification Criteria

- Unit tests in `src/lib/skillChecks.test.ts` covering outcome pairing, rank-threshold exclusion, dynamic target resolution, and pass/fail boundary cases (`total === target` succeeds).
- `npm run typecheck`, `npm test`, and `npm run build`.

---

## Later / Backlog

- **Knight Sheet & Story Token Tracker**: Track the 12 Skills, Renown (Divinity / Romance / Villainy), Destiny Points, Statuses, Quests, and Story Tokens—with automatic callout highlighting when an entry checks a held Story Token (e.g., `Story Token #29`).
- **Read-Aloud Narration (TTS)**: Web Speech API play/pause controls per tale and revealed outcome.
