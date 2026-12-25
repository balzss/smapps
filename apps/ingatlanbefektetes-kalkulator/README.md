# Ingatlanbefektetés kalkulátor

Single-file Hungarian web app (`index.html`) for modeling residential real estate ROI with mortgage amortization, rental cashflow, saved scenario tabs, side-by-side comparison, and an optional government-bond benchmark.

## Stack & Layout

- **Single file**: `index.html` (HTML, Tailwind CDN with `darkMode: 'class'`, CSS custom properties for SVG charts, and an IIFE script). No build step or external state library.
- **Pages** (toggled via `switchPage`):
  1. `Kalkulátor` (`#pageCalc`): Left input panel + right summary card, interactive SVG chart, and expandable yearly table.
  2. `Összehasonlítás` (`#pageCompare`): Multi-series SVG chart (`Vagyon`, `Haszon`, `Hozam %`) and sticky-column comparison table for `Jelenlegi` and saved calculations.
  3. `Beállítások` (`#pageSettings`): Theme selector (`system`, `light`, `dark`) and editable default calculation values.
- **Modals**: Save/rename/duplicate calculation, Állampapír (visibility toggle + yield), and Közjegyzői díj (`Hitel alapján` vs. `Fix összeg` + statutory breakdown).

## State & Persistence

- **Storage key**: `ingatlan_roi_store_v1` in `localStorage`.
- **Persisted `store`**:
  - `theme`: `'system' | 'light' | 'dark'` (also read in `<head>` to prevent dark-mode FOUC).
  - `customDefaults`: user-defined defaults used by `↺ Alapértékek`.
  - `currentCalc`: working scenario object.
  - `savedCalcs`: array of `{ id, name, data }`.
  - `activeTabId`: `'current'` or a saved calculation `id`.
- **Ephemeral `state`**: UI view flags (`activePage`, `chartMode`, `upfrontOpen`, `expandedYear`, `scrubYear`, `compareMode`, `compareHiddenIds`, `deleteArmed`) plus form-backed mode/draft values that are synced into calc data snapshots on save.

## Core Logic

- **`computeScenario(data, horizonOverride)`**: Pure projection engine. Returns upfront costs, annuity monthly payment, net monthly rent/cashflow, and `rows[1..horizon]` with `propertyValFt`, `remainingDebtFt`, `principalPaidFt`, `netEquityFt`, `cumCashflowFt`, `extractedWealthFt`, `earnedMoneyFt`, `annualRoiPct` (CAGR-style with negative-wealth fallback), `bondWealthFt`, and `vsBondFt`.
- **`calculateNotaryFee(loanAmountHuf, ...)`**: Implements the `22/2018. IM` (amended by `10/2025. IM`) tiered base fee, 30% residential deed multiplier, certified copy + transcription fees, +40% overhead on work fees, and 0% VAT.
- **Units & parsing**: Inputs use Hungarian comma decimals (`parseNum` normalizes spaces, commas, and Unicode minus signs; `formatInput` keeps editable fields plain; `formatCompactFt` / `formatDec` handle display output).

## Key Design Decisions

- **Value anchors**: Down payment, loan principal, and percentage upfront fees (`dutyPct`, `lawyerPct`) anchor to `priceM`; appreciation compounds from `valueAfterM` (which tracks `priceM` until `valueAfterTouched` is true).
- **Compact tables**: The main yearly table stays at 4 columns for mobile readability; secondary metrics (`Nettó lakásvagyon`, `Törlesztett tőke`, bond comparison) live in the expanded row.
- **Scrubbing without thrashing**: Chart hover/touch updates `scrubYear` and highlights rows via `syncScrubbedTableRow()` instead of rebuilding the table DOM on every move.
- **Two-step delete**: Deleting a saved tab arms `state.deleteArmed` with auto-disarm on timeout or outside click.

## Editing Guidelines

- Keep all UI copy and labels in natural Hungarian.
- When adding a calculation parameter, update `FACTORY_DEFAULTS`, `sanitizeCalcData`, `loadCalcDataIntoInputs`, `snapshotInputsToCalcData`, `computeScenario`, and the Settings form together so saved tabs and comparisons stay compatible.
- Update both light and dark CSS variables (`--chart-*`) and Tailwind `dark:` classes when changing chart colors.