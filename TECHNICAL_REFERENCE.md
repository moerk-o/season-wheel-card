# Season Wheel Card — Technical Reference

**Version:** 1.3.0
**Stand:** November 2026
**Target Platform:** Home Assistant Lovelace custom card
**Development Language:** English (code, comments, documentation)
**Translations:** English (fallback), German, Dutch
**Repository:** https://github.com/moerk-o/season-wheel-card

---

## 1. Project Overview

### 1.1 Purpose

The card answers the question that the small season tile on a dashboard cannot: which season it is, from when to when it lasts, how far it has got, what came before and what comes next. It draws the year as a disc of wedges that turns with the seasons, so that the current season always sits at the top.

The card is meant for a detail view behind such a tile: a popup of 460 px width on a wall tablet and a full-width card on a phone. It therefore grows with the card width and has to be readable on dark and light themes.

With the [SolsticeHub](https://github.com/moerk-o/SolsticeHub) integration the card needs one option, the entity with the current season. Every other data source can be replaced, so the card also works with other integrations or helpers.

The card provides:

- A disc of five equal parts of 72°; the current season takes two parts (144°) at the top, the previous season sits on the left, the next season on the right, the fourth season at the bottom
- A fade towards the bottom, so that only the upper part of the disc is visible
- A progress line that runs clockwise along the rim of the top field, ending in a dot
- Icon, name, percentage, start and end date of the current season; icon, name and period of the neighbours
- A sentence below the wheel ("Es ist Herbst, vom 23.09.2026 bis 21.12.2026." / "Danach kommt der Winter.")
- Automatic discovery of the SolsticeHub date sensors, with per-field overrides from YAML
- A visual editor for the entity, the three display switches and the four colours
- Styling through card-mod with documented CSS variables and class names

### 1.2 Out of Scope

These are deliberate decisions from the brief (`konzept.md` section 4), not gaps:

- **No replacement for the small tile.** The card is the detail view, not the dashboard tile.
- **No season calculation.** The card computes no equinoxes or solstices. It shows what the source delivers; without date sources it shows no dates. The only computation is the progress fallback from two known dates (section 3.3).
- **No interaction.** Tapping the card does nothing; it has no `tap_action`.
- **No animation.** When the season changes, the wheel jumps to the new arrangement.
- **No dashboard integration.** Placing the card in the developer's own dashboards is a separate step outside this repository.

### 1.3 Naming Convention

| Item                     | Value                                                  |
| ------------------------ | ------------------------------------------------------ |
| Custom element           | `season-wheel-card` (`type: custom:season-wheel-card`) |
| Editor element           | `season-wheel-card-editor`                             |
| Display name             | "Season Wheel Card" (card picker, `hacs.json`)         |
| Bundle                   | `dist/season-wheel-card.js`                            |
| CSS variable prefix      | `--season-wheel-`                                      |
| SVG ids (mask, gradient) | `season-wheel-fade`, `season-wheel-fade-gradient`      |
| card-mod class           | `type-custom-season-wheel-card`                        |

The class names and CSS variables listed in the README are part of the public interface (section 5.2) and change only with a note in the release notes.

### 1.4 Internal Working Documents

The binding brief and the visual reference are kept in the project root and are listed in `.gitignore`, so they are not part of the repository:

| File                           | Content                                                                                                               |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `konzept.md`                   | Implementation brief (German); appendix A geometry, appendix B periods, appendix C configuration, appendix D card-mod |
| `entscheidungen.md`            | Decisions agreed on the mockup, with the variants that were rejected                                                  |
| `mockup-jahreszeiten-rad.html` | Drawn mockup, binding for the appearance; season and progress can be switched in the browser                          |
| `mockup-herbst-75.png`         | Image of the mockup (autumn, 75 %)                                                                                    |

Where this reference cites "appendix A" to "appendix D", it means the appendices of `konzept.md`.

---

## 2. Architecture and Data Flow

### 2.1 Layers

The code is split into four layers on top of shared types, with one-way dependencies from top to bottom of the flow. Data, i18n and wheel are pure functions; the element layer is the only place that touches the DOM lifecycle.

| Layer   | Files                                                                             | Input → Output                                   | Home Assistant access                           |
| ------- | --------------------------------------------------------------------------------- | ------------------------------------------------ | ----------------------------------------------- |
| Types   | `types.ts`, `hass-types.ts`                                                       | —                                                | —                                               |
| Data    | `data/config.ts`, `data/discovery.ts`, `data/dates.ts`, `data/resolve.ts`         | raw config + `hass` → `WheelData`                | reads `states`, `entities`, `formatEntityState` |
| i18n    | `i18n/view-model.ts`, `i18n/format.ts`, `i18n/localize.ts`, `translations/*.json` | `WheelData` + config + `hass` → `WheelViewModel` | reads `locale` and `language` only              |
| Wheel   | `wheel/geometry.ts`, `wheel/render.ts`                                            | `WheelViewModel` → Lit `TemplateResult` (SVG)    | none                                            |
| Element | `season-wheel-card.ts`, `editor.ts`, `styles.ts`                                  | Lovelace API → shadow DOM                        | everything above, plus `localize` for warnings  |

```
  YAML config ──► normalizeConfig() ──► NormalizedConfig ──────────┐
                                                                   ▼
  hass.entities ──► discoverSeasonSensors() ──► sensor ids ──► resolveWheelData() ──► WheelData
  hass.states, hass.formatEntityState ───────────────────────────► (parseDate,           │
                                                                    progress, names)     │
                                                                                          ▼
  hass.locale, hass.language ──────────────────────────────► buildViewModel() / buildSentence()
                                                              (format.ts, localize.ts)
                                                                   │
                                                                   ▼
                                     WheelViewModel ──► renderWheel() ──► <svg class="wheel">
                                     SentenceViewModel ─────────────────► <div class="sentence">
```

### 2.2 Contracts

**`types.ts`** holds the season order and the defaults that both the stylesheet and the editor use:

- `SeasonId` (`'spring' | 'summer' | 'autumn' | 'winter'`) and `SEASON_ORDER`, always spring → summer → autumn → winter.
- `DEFAULT_COLORS` and `DEFAULT_ICONS` (section 3.5 for the icons).
- `SeasonWheelCardConfig`: the YAML as the user writes it; `EntitySource` (`entity`, optional `attribute`) and `SeasonSources` (`next_start`, `last_start`).
- `SeasonSlot` and `WheelData`: four slots (`current`, `previous`, `next`, `hidden`) with id, name, icon and optional `Date` values, plus `progress` in 0..100 or undefined. A slot name is an empty string when Home Assistant has no translation; the i18n layer fills it, and replaces it when the card does not support the user's language (section 3.7).
- `WheelViewModel`: every string already formatted (`percent`, `start`, `until`, `end`, `range`), the progress as a fraction 0..1, the accessible `label`, and the two flags `showProgress` and `showPercent`. The renderer formats nothing itself.
- `SentenceViewModel`: `main` and `next`.

**`hass-types.ts`** is a structural subset of the frontend `hass` object (`states`, `entities`, `language`, `locale`, `formatEntityState`, `localize`). The card does not depend on any Home Assistant frontend package.

**`data/`**

- `normalizeConfig(raw)` validates and completes the YAML into `NormalizedConfig`: flags default to `true`, `colors` and `icons` are complete maps (empty or non-string values keep the default), a source is kept only with a non-empty `entity` and, if given, a string `attribute`. It throws only for a non-object config and a missing (non-string) `entity`. An empty `entity` is accepted so that the stub config from the card picker can be rendered and edited.
- `discoverSeasonSensors(hass, entityId)` returns the SolsticeHub date sensors per season (section 3.2).
- `parseDate(value)` turns a state or attribute into a `Date` (section 3.4).
- `resolveWheelData(config, hass, now)` returns a `ResolveResult`: either `{ ok: true, data }` or `{ ok: false, reason, entity }` with `reason` one of `entity_missing`, `entity_unavailable`, `invalid_state`. `now` is a parameter for tests.

**`i18n/`**

- `buildViewModel(data, config, hass)` and `buildSentence(data, hass)` produce the view models; `hasCurrentPeriod(data)` is the type guard that decides whether a sentence exists (section 3.6).
- `format.ts`: `formatDate`, `formatDayMonth`, `formatPercent` (section 3.4).
- `localize.ts`: imports the translation files `translations/en.json`, `de.json`, `nl.json` and exports `SUPPORTED_LANGUAGES`, the `TranslationKey` type (dotted paths derived from `en.json`), `TRANSLATION_KEYS`, `resolveLanguage(hass)`, `supportsUserLanguage(hass)`, `setupLocalize(hass)`, `lookup(tables, language, key)` and `format(template, values)` (section 3.7). The files are flattened into `Map`s so that keys like `constructor` cannot hit the object prototype; an unknown key comes back unchanged and is visible on the card.

**`wheel/`**

- `geometry.ts`: `VIEWBOX`, `CENTER`, `RADIUS`, `polar()`, `round3()`, `wedgePath()`, `arcPath()`.
- `render.ts`: `renderWheel(vm)`, the only export that draws; no Home Assistant access, no text formatting, no inline styles.

**Element**

- `season-wheel-card.ts`: the `SeasonWheelCard` element, the card picker entry, the `colors` stylesheet (section 5.4), card-mod application (section 5.5) and `shouldUpdate` (section 5.6).
- `editor.ts`: `SeasonWheelCardEditor` on `ha-form` (chapter 6).
- `styles.ts`: `cardStyles`, the only stylesheet of the card.

### 2.3 The Card Element

`setConfig()` stores the normalized config and the raw config. The raw config is kept unchanged because card-mod receives it as its template variable `config`.

`render()` has four outcomes, all with `ha-card` as the outermost element:

| Situation                       | Output                                                                      |
| ------------------------------- | --------------------------------------------------------------------------- |
| No config or no `hass` yet      | empty `<ha-card>`                                                           |
| `entity` is empty (stub config) | `<ha-alert alert-type="info" class="hint">` with "Select an entity …"       |
| `resolveWheelData` fails        | `<ha-alert alert-type="warning" class="warning">`                           |
| Data resolved                   | optional `<style>` for `colors`, the SVG, optional `<div class="sentence">` |

For `entity_missing` and `entity_unavailable` the warning text comes from Home Assistant's own keys `ui.panel.lovelace.warning.entity_not_found` and `ui.panel.lovelace.warning.entity_unavailable` via `hass.localize`, so it reads like the warnings of built-in cards. `invalid_state` has no Home Assistant key; for it, and whenever `localize` is missing or returns an empty string, the card's own text from the translation files (`warning.*`) is used.

`getStubConfig(hass, entities, entitiesFallback)` looks through `entities`, then `entitiesFallback`, then all states for an entity whose state is a season id and ranks the matches: first the current season sensor of a SolsticeHub calendar (registry entry with platform `solsticehub` and translation key `current_season`, whose date sensors can be discovered), then any sensor with a `season_progress` attribute, then any entity with a season state. Within a rank the first match wins. Without a match it returns `entity: ''`, which renders the hint. The ranking matters on systems that also run older season integrations with a `season_progress` attribute: picking one of those gave a preview without dates.

`getCardSize()` returns 7 and `getGridOptions()` returns `{ columns: 12, rows: 'auto', min_columns: 6 }`. Both are suggestions only (section 5.1, rule 3).

---

## 3. Core Logic

### 3.1 Period Mapping

Every season needs two dates (appendix B): `next_start`, the next start of this season (in the future), and `last_start`, the most recent start (in the past). SolsticeHub delivers them as the state of each date sensor and as its attribute `last_start`. With C = current, P = previous, N = next and H = the season after next (the hidden one):

| Slot       | Start             | End               |
| ---------- | ----------------- | ----------------- |
| `current`  | `last_start` of C | `next_start` of N |
| `previous` | `last_start` of P | `last_start` of C |
| `next`     | `next_start` of N | `next_start` of H |
| `hidden`   | —                 | —                 |

`resolveWheelData()` finds the position of the current season in `SEASON_ORDER` and takes the others at offsets +1 (next), +2 (hidden) and +3 (previous), modulo 4. Example on 29.11.2026, current season autumn: autumn 23.09.2026 to 21.12.2026, summer 21.06. to 23.09., winter 21.12. to 20.03.

A period is used only when both dates are known (`periodOf()` in `view-model.ts`); half a period is not shown. Since the current season moves on through the year, a user with custom sources has to give both sources for all four seasons.

#### No hemisphere remapping in the card

**Decision:** The card maps the four SolsticeHub date sensors to the seasons by their `translation_key` alone (`spring_equinox` → spring, `summer_solstice` → summer, `autumn_equinox` → autumn, `winter_solstice` → winter), on both hemispheres. It does not read the `hemisphere` attribute.

**Context:** On the southern hemisphere spring starts with the September equinox. The open question in the brief (`konzept.md` section 7, point 2) was whether SolsticeHub's `spring_equinox` sensor then holds the September equinox (the local spring) or the astronomical March equinox, in which case the card would have to swap the sensors.

**Why this approach:** SolsticeHub resolves this itself. `SEASON_MAPPING` in `custom_components/solsticehub/calculations.py` maps each season to its astronomical event per hemisphere (northern: spring → `march_equinox`; southern: spring → `september_equinox`, summer → `december_solstice`, autumn → `march_equinox`, winter → `june_solstice`), and the value behind `spring_equinox` and its `previous_spring_equinox` (the `last_start` attribute) is computed through that mapping. The sensor key therefore names the local season, not the astronomical event. The meteorological calendar uses per-hemisphere start dates in the same way.

**Alternatives considered:**

- Swap the sensors in the card when `hemisphere` is `southern` — rejected: it would apply the hemisphere a second time and show the wrong dates.

**Consequences:** The card stays free of astronomy and of SolsticeHub internals beyond the four translation keys. If SolsticeHub ever changed the meaning of its keys, the card would follow the keys without noticing.

#### Period end is the start of the next season

**Decision:** The end of every displayed period is the start instant of the following season, formatted as its date. Adjacent periods therefore share a date (summer 21.06. to 23.09., autumn 23.09. to 21.12.).

**Context:** Appendix B and the agreed mockup define the periods this way. Astronomical seasons change at a time of day (for example 21.12.2026 at 20:49:59 UTC); the day of the change belongs to both seasons. The question came up in the real test whether the double date is an error.

**Why this approach:** The displayed date is the exact boundary SolsticeHub delivers, without the card deriving anything. It is correct on the day of the change itself: on 21.12. before the solstice the card still says "autumn until 21.12.".

**Alternatives considered:**

- End as the last full day (start of the next season minus one day: autumn 23.09. to 20.12.) — rejected: no double dates, but on the day of the change the card would show a period that has already "ended" while the season is still running, and the card would have to compute a date instead of showing the source value.

**Consequences:** Users may read the shared date as an overlap; the README explains it in the section on date sources.

### 3.2 Sibling Discovery and Override Precedence

`discoverSeasonSensors(hass, entityId)` reads the frontend entity registry `hass.entities`:

1. The registry entry of `entityId` must exist, have `platform: 'solsticehub'` (`SOLSTICEHUB_PLATFORM`) and a `device_id`. Otherwise the result is empty and the card relies on explicit sources only.
2. Every registry entry with the same `device_id` **and** the platform `solsticehub` is a candidate. The platform check matters because another integration may attach entities to the same device.
3. The candidate's `translation_key` is looked up in `SEASON_SENSOR_KEYS`; matching entries become the sensor of that season.

`resolveDates()` then builds two sources per season, each independently:

| Field        | Explicit (`seasons.<id>.…`) | Discovered fallback                             |
| ------------ | --------------------------- | ----------------------------------------------- |
| `next_start` | as configured               | `{ entity: <sensor> }` (the state)              |
| `last_start` | as configured               | `{ entity: <sensor>, attribute: 'last_start' }` |

The explicit source wins per field with `??`, so overriding only `seasons.winter.last_start` keeps the discovered `next_start` of winter and all sources of the other seasons. A source that `normalizeConfig` dropped as unreadable (no entity, non-string attribute) falls back to discovery as if it had not been written. The same applies to `progress` (section 3.3).

#### Discovery through the entity registry

**Decision:** The date sensors are found through `hass.entities` by device, platform and `translation_key`.

**Context:** The default configuration has to be a single line (`entity:`), but the card needs four more sensors. SolsticeHub can create several calendars (astronomical and meteorological), each as its own device with the same set of sensors.

**Why this approach:** The registry entry carries exactly the three facts needed: the device groups one calendar, the platform excludes foreign entities on that device, and the translation key identifies the sensor independently of its entity id and of the user's language. Two calendars cannot get mixed up because they are separate devices.

**Alternatives considered:**

- Derive the sibling ids from the entity id (`sensor.<prefix>_current_season` → `sensor.<prefix>_spring_equinox`) — rejected: entity ids can be renamed by the user, and the prefix depends on the device name.
- Require all eight sources in YAML — rejected: contradicts the one-line default of the brief.

**Consequences:** Discovery depends on `hass.entities`, which the frontend only provides for registered entities. Without it the card still works with explicit sources. `shouldUpdate` has to include the discovered sensors in its list of involved entities (section 5.6), and a change of `hass.entities` must trigger a render.

### 3.3 Progress

`resolveProgress()` determines the progress in percent in this order:

1. **Configured source:** `config.progress` (state or attribute of any entity), if set.
2. **Default source:** the attribute `season_progress` of `entity` (SolsticeHub provides it with one decimal).
3. **Computed fallback:** if the value from step 1 or 2 is not usable, and the current season has a start and an end with end after start: `(now − start) / (end − start) × 100`.
4. Otherwise undefined: no progress line and no percentage.

`parsePercent()` accepts a finite number or a non-empty string that `Number()` parses to a finite number. Everything else (empty string, `unavailable`, `NaN`, objects) counts as missing and leads to step 3. Values from all steps are clamped to 0..100. The view model divides by 100; `progressLine()` in `render.ts` clamps the fraction to 0..1 once more before drawing.

**Hourly refresh.** A computed progress changes with the clock, not with a state. `connectedCallback()` therefore starts a `setInterval` of `REFRESH_INTERVAL_MS` (one hour) that calls `requestUpdate()`; `disconnectedCallback()` clears it. A request without changed properties passes `shouldUpdate` (the changed map is empty, not of size 1), so the wheel is rebuilt with a fresh `now`. With a progress sensor the refresh renders the same picture again; the cost is one render per hour.

#### Computed progress with an hourly refresh

**Decision:** A missing progress is computed from the dates of the current season, and the card re-renders every hour.

**Context:** Users with their own date sensors often have no progress sensor. The brief asks for a wheel that shows as much as the data allows (`konzept.md` section 6, step 3).

**Why this approach:** The two dates are already known, and a linear fraction between them is what SolsticeHub's own `season_progress` computes by days. One hour keeps the displayed whole percent current (one percent of a season of about 89 days is about 21 hours) at the cost of one render per hour.

**Alternatives considered:**

- Render only on state changes — rejected: a computed progress would stand still until some involved entity happens to change.

**Consequences:** The card holds one timer per connected instance. Tests drive it with fake timers.

### 3.4 Date Parsing and Formatting

#### Parsing

`parseDate(value)` in `data/dates.ts` accepts:

| Input                                                      | Result                                                                                 |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `number`                                                   | epoch milliseconds; `NaN`, infinities and numbers outside the `Date` range → undefined |
| `''`, `unavailable`, `unknown` (after trimming)            | undefined                                                                              |
| `YYYY-MM-DD`                                               | local midnight of that day; days that do not exist (`2026-02-30`) → undefined          |
| String starting with `YYYY-MM-DD` followed by `T` or space | `Date.parse()` after replacing the first space with `T`; unparsable → undefined        |
| Anything else (`2026`, `Dec 21`, `5`, objects)             | undefined                                                                              |

Notes on the rules:

- **ISO prefix check** (`ISO_DAY_FIRST`): `Date.parse()` accepts much more than ISO 8601, for example a bare year or `Dec 21`, and the result of such input differs between browsers. Only strings that begin with an ISO day reach it.
- **Space → `T`:** `input_datetime` states use a space between date and time (`2026-12-21 20:49:59`). WebKit's `Date.parse()` rejects that form; with `T` all engines accept it.
- **Strict plain dates:** `new Date(2026, 1, 30)` rolls over into March. The parser compares year, month and day of the result with the input and rejects a mismatch.
- **Numbers** are accepted only as attribute values; a state is always text, and a numeric string is not treated as epoch milliseconds.

#### Plain dates are local midnight

**Decision:** A plain `YYYY-MM-DD` value is parsed as local midnight (`new Date(year, month, day)`), not with `Date.parse()`.

**Context:** SolsticeHub writes `last_start` as a plain local date (`local_date(...).isoformat()` in its `sensor.py`), while the states are full timestamps with offset. ECMAScript parses a date-only ISO string as UTC midnight.

**Why this approach:** A plain date names a calendar day where the user lives. Parsed as UTC, `2026-09-23` would be 22.09.2026 22:00 in a zone west of Greenwich and display as the 22nd.

**Alternatives considered:**

- `Date.parse()` for every string — rejected for the reason above.

**Consequences:** Plain dates follow the browser time zone (see the limitation in chapter 8). Tests run in `Europe/Berlin` so that the difference to UTC is visible.

#### Formatting

`format.ts` formats every date as numeric day and month, with or without year, following the Home Assistant user profile (`hass.locale`):

- **Language:** `hass.locale.language`, else `hass.language`, else `en`. Plain `en` combined with `time_format: '24'` becomes `en-GB`, as the Home Assistant frontend does it; this turns US order into day-first order for users who chose a 24-hour clock.
- **`date_format`:**
  - `system`: `Intl.DateTimeFormat` without a locale (the browser's own format).
  - `language`, missing or unknown: the language's own order and separators.
  - `DMY`, `MDY`, `YMD`: the fields in that order, joined with the first literal separator the language produces, plus the language's trailing literal. This mirrors `formatDateNumeric` in the Home Assistant frontend: German `DMY` gives `23.09.2026`, German without year `23.09.` (with the trailing dot), English `YMD` `2026/09/23`.
- **Percent:** `Intl.NumberFormat` with `style: 'percent'` and no fraction digits in the plain language (`75 %` in German, `75%` in English).

#### Two-digit day and month

**Decision:** Day and month are always two digits (`day: '2-digit', month: '2-digit'`).

**Context:** Home Assistant's numeric date format uses `numeric` for day and month, which gives `3.9.2026`. The agreed mockup and the decisions (`entscheidungen.md` items 11 to 13) show `23.09.2026` and `21.06. to 23.09.`.

**Why this approach:** The mockup is binding for the appearance, and the developer confirmed the two-digit form.

**Alternatives considered:**

- Home Assistant's numeric format unchanged — rejected: deviates from the mockup.

**Consequences:** Dates in this card can differ from the same date in a built-in card by the leading zero. The field order and separators still follow the user's settings.

### 3.5 Season Names and Icons

**Names** come from two sources:

1. `seasonName()` in `data/resolve.ts` asks `hass.formatEntityState()` with the state object of `entity`. For the season that is the current state the object is passed as it is; for the other three seasons a shallow copy with `state` set to that season id is passed. Home Assistant translates a state by the entity's translation key plus the state value, so the copy yields the localized name of the other season from SolsticeHub's translations, for example "Frühling" in German.
2. If `formatEntityState` is missing, or its result is not a string, or it returns the raw id unchanged (`name === id`, strict equality), Home Assistant had no translation. The slot name is then an empty string, and `seasonName()` in `i18n/view-model.ts` fills it with the card's own text (`season.spring` … in the translation files).
3. `seasonName()` in `i18n/view-model.ts` uses the name from Home Assistant only when `supportsUserLanguage(hass)` is true. For a language the card has no file for, it uses the card's own English name instead, so that the wheel shows no French "Automne" next to English words (section 3.7).

The strict equality works because a real translation differs at least in capitalisation (`autumn` → `Autumn`). An entity without translations, for example a template sensor with the state `autumn`, therefore gets the card's own name.

**Icons** come from `config.icons`, completed by `DEFAULT_ICONS`. The defaults are the icons SolsticeHub itself uses (`ICON_SPRING` … in its `const.py`): `mdi:flower`, `mdi:white-balance-sunny`, `mdi:leaf`, `mdi:snowflake`. The card does not read the `icon` attribute of the entity, because it only describes the current season.

#### Whole phrases for "Next comes …"

**Status:** Superseded on 2026-11-29 — see section 3.7, "Whole sentences per season"

**Decision:** The second line of the sentence is one complete translation per season (`sentence.next.spring` … `sentence.next.winter`), not a template with the season name.

**Context:** German needs the article: "Danach kommt der Winter." The brief requires the dictionary to carry the full phrase per season (`konzept.md` section 6, step 5).

**Why this approach:** Grammatical gender and article depend on the language and on the season; a full phrase lets each translation handle that without logic in the code. In English the phrase can keep the season in lower case ("Next comes winter."), which a template filled with Home Assistant's capitalised name could not.

**Alternatives considered:**

- `Next comes {season}` / `Danach kommt der {season}` — rejected: hard-codes the German article in a template and puts a capitalised name mid-sentence in English.

**Consequences:** The second line never uses Home Assistant's translated name; it always uses the card's own wording in German or English. Adding a language means adding four phrases.

#### Names through formatEntityState

**Status:** Superseded on 2026-11-29 — see section 3.7, "Home Assistant names only in a supported language"

**Decision:** Season names are taken from `hass.formatEntityState()` with a cloned state object; the card's own names are only the fallback.

**Context:** SolsticeHub translates its season states in Home Assistant. The card itself has only German and English texts.

**Why this approach:** `formatEntityState` returns exactly the text that Home Assistant shows for that state elsewhere, in the user's language, including languages the card does not know. Cloning the state object with another state value is the only way to get the names of the three seasons that are not the current state.

**Alternatives considered:**

- Own translations only — rejected: names would differ from the rest of the Home Assistant UI and would be English for every language except German.

**Consequences:** The fixed words ("until", the sentence, the second line) are in German or English only, while the names may be in any language Home Assistant supports. In English the name inside the main sentence is capitalised (chapter 8).

### 3.6 Sentence and Accessible Label

The sentence is shown only when `show_sentence` is on **and** the current season has both dates (`hasCurrentPeriod()`); without a period there is nothing to say "from … to". `buildSentence()` takes the whole sentence `sentence.current.<current season>`, fills in the two dates with year, and takes `sentence.next.<next season>` for the second line. No season name is put into either sentence (section 3.7).

The SVG has `role="img"` and an `aria-label` from the view model: the main sentence when the period is known, otherwise the wheel's season name and, if known, the percentage (`"Autumn, 75%"`). The label is independent of `show_sentence` and `show_percent`, so screen readers get the information even when it is hidden visually.

### 3.7 Languages and Translation Files

The card's texts live in one JSON file per language in `src/translations/`: `en.json`, `de.json`, `nl.json`. The files are nested objects, addressed by dotted keys (`season.autumn`, `sentence.current.autumn`, `editor.show_percent`). `en.json` is the source of truth; every other file has exactly its keys.

| Key                                                                               | Use                                                                     |
| --------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `season.spring` … `season.winter`                                                 | Season names on the wheel when Home Assistant gives none                |
| `until`, `range`                                                                  | "until" under the current season, `{start} … {end}` of neighbours       |
| `sentence.current.spring` … `sentence.current.winter`                             | First line of the sentence and the accessible label, `{start}`, `{end}` |
| `sentence.next.spring` … `sentence.next.winter`                                   | Second line of the sentence                                             |
| `warning.entity_not_found`, `warning.entity_unavailable`, `warning.invalid_state` | Card warnings, `{entity}`                                               |
| `hint.select_entity`                                                              | Hint for the empty stub config                                          |
| `editor.*`                                                                        | Editor labels, the entity helper and the YAML note                      |

`i18n/localize.ts` is the only module that reads the files:

- `resolveLanguage(hass)` takes `hass.locale.language`, then the legacy `hass.language`, then `en`. It looks for an exact file tag (case-insensitive, `_` read as `-`), then for the base language before the first `-` (`de-CH` → `de`, `nl-BE` → `nl`), and falls back to `en` (`fr`, `pt-BR`).
- `setupLocalize(hass)` returns `localize(key, values)`, like Home Assistant's own `localize`. It looks the key up in the resolved language, falls back to English for a missing or empty text, then to the key itself, and fills `{name}` placeholders from `values`. A placeholder without a value stays visible.
- `supportsUserLanguage(hass)` is true when the base language of the user's language equals the base language of the resolved file, that is when `resolveLanguage` did not fall back to English for a user of another language. The view model uses Home Assistant's season names only then.

Dates and the percentage are formatting, not words: they follow the user's language and format settings in every language, also when the texts fall back to English (section 3.4).

#### Translation files per language

**Decision:** Translations are JSON files per language (`src/translations/<language>.json`, `en.json` as source), read by one localize module that picks the language from `hass.locale.language`, falls back to English and then to the key.

**Context:** Home Assistant has no official mechanism for translations of custom cards; only integrations get their `translations/` loaded by the backend. The Home Assistant frontend's own rules ([translations in the frontend](https://contributors.home-assistant.io/frontend/architecture/translations/)) use one English source file, other languages with the same keys, placeholders in curly braces in ICU message format, and whole sentences instead of composed pieces. Mushroom (`piitaya/lovelace-mushroom`), the most widely used custom card collection, set the de-facto layout for cards: `src/translations/<language-tag>.json` plus a `localize` module with English fallback. The first implementation kept German and English as TypeScript dictionaries.

**Why this approach:** A contributor adds a language by copying `en.json` and translating values, without reading or changing code apart from one import line. The layout is the one contributors know from Mushroom and from Home Assistant itself. The test suite reads every file in the directory and checks keys, empty values and placeholders against `en.json`, so a broken file fails `npm test` instead of showing keys on the card. Vite bundles the JSON into the single output file, so the card still needs no extra request at runtime.

**Alternatives considered:**

- TypeScript dictionaries as before — rejected: contributors would have to edit code, and the type annotations and escaping get in the way of translating.
- `intl-messageformat` for full ICU syntax — rejected for now: no text needs plural or select, and it would add to the bundle size. The plain `{name}` placeholders are valid ICU syntax, so the files can move to it unchanged if a translation ever needs it.
- A translation platform (Weblate, Lokalise) — not now: three languages do not justify the setup; it remains possible later because the files are in the format these platforms read.

**Consequences:** Every language is bundled into the one output file; the Dutch file together with the move to JSON added about 0.65 kB gzip. A new file must be imported in `localize.ts`; the test that compares the directory listing with `SUPPORTED_LANGUAGES` fails otherwise. `TranslationKey` is derived from `en.json`, so a typo in a key used by the code fails the type check.

#### Whole sentences per season

**Supersedes:** Section 3.5, "Whole phrases for "Next comes …"" (decision of November 2026)

**Decision:** Both lines of the sentence are one complete translation per season: `sentence.current.<season>` with the placeholders `{start}` and `{end}`, and `sentence.next.<season>` without placeholders. No season name is put into a sentence.

**Context:** The first implementation had whole phrases only for the second line; the first line was the template `sentence.main` with a `{season}` placeholder that received Home Assistant's name. The Home Assistant frontend rules require whole sentences, and the new Dutch translation, like German, depends on the season for articles ("Daarna komt de winter.").

**Why this approach:** Each translation controls grammar, articles and capitalisation of the season inside the sentence. English now reads "It is autumn, from …" in lower case, which a template filled with a capitalised name could not do. A sentence can no longer mix the card's language with a name in another language.

**Alternatives considered:**

- Keep `sentence.main` with `{season}` — rejected: a composed sentence, against the Home Assistant rules, and the cause of the capitalised "It is Autumn" in English.

**Consequences:** Adding a language means translating eight sentences instead of one template and four phrases. Home Assistant's season names appear only on the wheel itself (and in the accessible label when no period is known).

#### Home Assistant names only in a supported language

**Supersedes:** Section 3.5, "Names through formatEntityState" (decision of November 2026)

**Decision:** Season names from `hass.formatEntityState()` are used on the wheel only when the card has a translation for the user's language (`supportsUserLanguage`). Otherwise the card uses its own English names, so the whole card is English.

**Context:** With names from Home Assistant in any language but fixed words in German or English only, a French user saw "Automne" next to "until" and the English sentence. The card now has three languages, and every other language falls back to English.

**Why this approach:** One language per card is easier to read than a mix. Where the card supports the language, Home Assistant's names still win, so the wheel uses the same words as the rest of the Home Assistant UI, including variants of the integration's translation.

**Alternatives considered:**

- Always Home Assistant's names (as before) — rejected: mixed-language cards for every language the card does not support.
- Always the card's own names — rejected: in supported languages the wheel could differ from what Home Assistant shows for the same state elsewhere.

**Consequences:** Users of unsupported languages see English season names even though Home Assistant could translate them; adding their language to the card fixes that. `resolve.ts` still fills `SeasonSlot.name` from Home Assistant; the decision is made in the view model.

---

## 4. Rendering

### 4.1 Geometry

All values come from appendix A and are constants in `wheel/geometry.ts` and `wheel/render.ts`:

| Constant              | Value                    | Meaning                                              |
| --------------------- | ------------------------ | ---------------------------------------------------- |
| `VIEWBOX`             | 460 × 350                | Drawing area; the bottom of the disc lies outside it |
| `CENTER`              | (230, 236)               | Centre of the disc                                   |
| `RADIUS`              | 222                      | Radius of the disc                                   |
| `PART`                | 72°                      | One fifth of the circle                              |
| Current wedge         | −72° … +72°              | Two parts, centred at the top                        |
| Next wedge            | +72° … +144°             | Right                                                |
| Hidden wedge          | +144° … +216°            | Bottom                                               |
| Previous wedge        | −144° … −72°             | Left                                                 |
| `DIVIDER_ANGLES`      | −144°, −72°, +72°, +144° | Lines from the centre to the rim                     |
| `FADE_START_Y`        | 166                      | Disc fully visible above this y                      |
| `MIN_PROGRESS`        | 0.005                    | Below 0.5 % only the progress track is drawn         |
| `PROGRESS_RADIUS`     | 216.5                    | Radius of the progress track, line and dot           |
| `PROGRESS_DOT_RADIUS` | 5                        | Radius of the dot at the end of the progress line    |

Angles are measured clockwise from 12 o'clock: `polar(r, angle)` returns `(CENTER.x + r·sin a, CENTER.y − r·cos a)`. `round3()` rounds every coordinate to three decimals, which keeps path strings short and free of floating point noise such as `230.00000000000003`.

`wedgePath(start, end)` draws a closed slice: move to the centre, line to the rim at `start`, arc with radius 222 clockwise (sweep flag 1) to the rim at `end`, close. The large-arc flag is 1 only when the span exceeds 180°. In the current layout no wedge is wider than 144°, so the flag is always 0; the rule keeps the function correct for any span.

`arcPath(start, end, radius)` draws an open arc for stroking: move to the point at `start` on the given radius, arc clockwise to the point at `end`, no line to the centre and no close. Angle convention, large-arc rule and rounding are the same as in `wedgePath`. The arc has no fill; its width comes from CSS (`stroke-width`).

### 4.2 Draw Order and Wedges

Inside `<svg class="wheel">` the order is:

1. `<defs>` with the fade gradient and mask.
2. `<g class="disc" mask="url(#season-wheel-fade)">` with, in this order: previous, next and hidden wedge, the current wedge, the four dividers, then the progress track, the progress line and its dot (section "Progress as a line along the rim" below).
3. The text groups of the previous and next season.
4. The text group of the current season.

**Dividers** are `<line class="divider">` from the centre to the rim. Colour and width come from CSS (`stroke`, `stroke-width`), not from attributes.

#### Progress as a brighter wedge

**Status:** Superseded on 2026-11-29 — see "Progress as a line along the rim" below

**Current wedge and progress.** The current wedge always covers the full 144°. With progress fill it has the "open" opacity (0.22), and a second wedge `.slice.progress` from −72° to `−72° + 144° × fraction` lies on top with the "done" opacity (0.72). Without progress fill (`show_progress: false` or no progress known) the current wedge gets the class `.solid` and the "done" opacity, and no progress wedge exists. Below a fraction of 0.005 the progress wedge would be a hairline at the left edge; it is left out, as in the mockup.

The progress wedge carries `.slice.progress.<season>` but not `.current`, so that `.slice.current` rules in card-mod do not hit it by accident.

#### Progress as a line along the rim

**Supersedes:** "Progress as a brighter wedge" above (decision of November 2026)

**Decision:** The current wedge `.slice.current.<season>` always covers the full 144° with the opacity `--season-wheel-opacity-current` (0.72), with or without progress. The progress is a thin line along the outer rim of the field, at radius 216.5 (the centre of the 214–219 band in the mockup):

- `<path class="progress-track">`: `arcPath(−72°, +72°, 216.5)`, the dark track over the whole field.
- `<path class="progress">`: `arcPath(−72°, angle, 216.5)` with `angle = −72° + 144° × fraction`, the light line on top of the track.
- `<circle class="progress-dot" r="5">` at `polar(216.5, angle)`, the dot at the end of the line.

Track and line are stroked paths with `fill: none`; their width is `--season-wheel-progress-width` (5 drawing units), with butt caps on the line. Without a progress (none known, or `show_progress: false`) none of the three is drawn, and the field looks exactly as it does with progress. Up to a fraction of 0.005 (`MIN_PROGRESS`) only the track is drawn, so that a hairline and a lone dot do not sit at the left edge. The fraction is clamped to 0..1 before drawing.

The three parts are drawn after the dividers. The mockup draws the dividers last; then the divider at +72° cuts through the dot at 100 %, which the visual check of the built card showed. Drawn last, the dot is whole, and the line covers half the divider width over the line's 5 units at −72°, which is not visible at normal size.

**Context:** In the real dashboard the hard radial edge between the bright reached part and the dark remaining part was a straight line from the centre to the rim, exactly like the boundaries between the seasons. The dark remainder read as a fifth season (`entscheidungen.md` point 21). Six variants were compared in `docs/mockup-fortschritt-varianten.html`, with a slider for the progress: A is the former state, B and C soften the edge, D, E and F show the progress with a shape that is not a wedge.

**Why this approach:** A line along the rim has no edge from the centre outwards, so nothing in it can be mistaken for a season boundary, and the field stays one calm surface behind the text. It runs clockwise like the year on the wheel. Of the six variants it was the calmest (mockup text of variant F), and the developer chose it.

**Alternatives considered:**

- B, soft edge with little contrast (open part at 0.45 instead of 0.22, the edge blurred as a gradient) — rejected: the field is still split into two parts along a line from the centre, only less sharply; the impression of an extra piece is weaker but not gone.
- C, hatching for the open part — rejected: the boundary is still a radius from the centre to the rim, and the stripes put a busy pattern behind the current season's text.
- D, wide progress band at the rim (204–222, light over a dark track) — rejected: the same idea as F, but the 18-unit band takes up much of the field and draws more attention than the season it belongs to; F is the thin, quieter form of it.
- E, filling from the centre outward (area-true, the boundary an arc) — rejected: no confusion with a season boundary, but the field is again two areas of different brightness, with the boundary running through the text, and the progress no longer runs clockwise with the year.

**Consequences:** The public styling interface changed: `--season-wheel-opacity-done` is renamed to `--season-wheel-opacity-current`; `--season-wheel-opacity-open` and the class `.solid` are gone; `.progress` is now the line, no longer a `.slice` with a season class; `.progress-track` and `.progress-dot` and the variables `--season-wheel-progress-color`, `--season-wheel-progress-opacity`, `--season-wheel-progress-track-color` and `--season-wheel-progress-width` are new. This happened before the first release, so there is nothing to migrate. `show_progress` keeps its name and now means "show the progress line". The view model is unchanged. The dot's `r` is an attribute: it is geometry, which appendix D rule 6 allows, and a test asserts that the dot carries only `class`, `cx`, `cy` and `r`.

### 4.3 Fade

The fade is a luminance mask, taken over from the mockup: a `linearGradient` in user space from y = 0 to y = 350 with three stops (white at 0, white at `round3(166 / 350)` = 0.474, white with `stop-opacity="0"` at 1), applied through a `<mask>` with one rectangle over the whole viewBox. The mask hangs on the `.disc` group, so it fades wedges, dividers and the progress line together. The text groups are drawn outside the group and stay fully visible, as appendix A requires for the neighbour text.

Because it is a mask, the disc fades into transparency: whatever is behind the card shows through, and there is no fade colour to configure. The stop colours are mask luminance values, not visible colours, and stay fixed attributes.

The ids `season-wheel-fade` and `season-wheel-fade-gradient` are fixed. Ids are scoped to the card's shadow root, so several cards on one page do not collide.

### 4.4 Text Positions

All text is SVG `<text>` with `text-anchor="middle"`; sizes and colours come from CSS variables (section 5.2).

**Current season** at x = 230 (`CURRENT_TEXT_Y`): name at y = 104, percent 130, start 156, "until" 172, end 189 (baselines). The icon box is 32 × 32 with its top at y = 40, so it ends at y = 72, close to the mockup's emoji baseline at y = 70. The percent line exists only when `show_percent` is on and a progress is known; the three date lines only when both dates are known.

**Neighbours:** anchored at 62 % of the radius (137.64) at −103° (previous) and +103° (next), which gives anchors at about (95.9, 267.0) and (364.1, 267.0). Relative to the anchor (`NEIGHBOR_OFFSET`): icon box (22 × 22) top at −39, name baseline at +2, range baseline at +19. The range line exists only when both dates of that neighbour are known.

### 4.5 Icons

Each icon is `<foreignObject class="icon">` with an `<ha-icon icon="…">` inside, sized by its box. `ha-icon` is centred in the box with flexbox; its size comes from `--mdc-icon-size`, set to `--season-wheel-icon-size` (current) or `--season-wheel-icon-size-neighbor`. The box has `overflow: visible`, so a larger icon size spills over the box symmetrically instead of being clipped.

#### Icons as ha-icon in a foreignObject

**Decision:** Icons are Home Assistant's `ha-icon` elements inside SVG `foreignObject`s.

**Context:** The icon names are MDI names (`mdi:leaf`) that users can change in `icons`. The icons have to sit at fixed positions in the SVG and scale with it.

**Why this approach:** `ha-icon` resolves any icon name that Home Assistant knows, including custom icon sets, without bundling icon data. Inside a `foreignObject` it takes part in the SVG coordinate system and scales with the viewBox like the text.

**Alternatives considered:**

- Bundle `@mdi/js` paths and draw `<path>`s — rejected: adds the icon data to the bundle (or a selection of it) and supports only the icons bundled, not every name a user can set.
- Absolutely positioned HTML overlay over the SVG — rejected: the overlay would have to recompute positions from the rendered SVG size, and a card-mod height change would move icons and wedges apart.

**Consequences:** WebKit has a long-standing problem with `foreignObject` content that gets its own compositing layer: it is drawn at the wrong position. A CSS `filter` (for example `drop-shadow` as an icon outline) creates such a layer. The stylesheet therefore uses no `filter` on icons, and `test/other/styles.test.ts` asserts that neither `filter` nor `drop-shadow` appears. Safari and iOS have not been tested (chapter 8).

---

## 5. card-mod Compatibility

[card-mod](https://github.com/thomasloven/lovelace-card-mod) lets users add CSS to a card with `card_mod: style:`. The developer's dashboards depend on it (fixed tile sizes, own backgrounds, cut-off edges), and other cards cost considerable effort because they did not handle it. For this card it is a hard requirement (`konzept.md` section 6, step 7 and appendix D), and it shapes the DOM and the stylesheet more than any other requirement.

### 5.1 The Eight Rules of Appendix D

| Rule                                                     | Implementation                                                                                                                                                                                                                                                                                                                                                                                                                               |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. `ha-card` is the outermost element in the shadow root | Every branch of `render()` returns `<ha-card>` as the only top-level element, including the empty, hint and warning states. `ha-card { … }` in card-mod reaches background, border, shadow, radius, padding and height.                                                                                                                                                                                                                      |
| 2. Content is complete after the normal Lit render       | No `requestAnimationFrame`, no `setTimeout`, no lazy parts. The only asynchronous step is waiting for card-mod itself (section 5.5); the card's own DOM is complete before that.                                                                                                                                                                                                                                                             |
| 3. No forced dimensions                                  | No `min-height` (except `0` on the SVG), no `max-height`, no fixed height, no vertical centring. The SVG has `width: 100%`, `height: auto` and `preserveAspectRatio="xMidYMid meet"`. `getCardSize` and `getGridOptions` are suggestions with `rows: 'auto'`. A fixed `ha-card` height shrinks the wheel (section 5.7).                                                                                                                      |
| 4. All appearance through CSS variables with defaults    | 28 variables with the prefix `--season-wheel-` (4 colours, 2 opacities, divider colour and width, progress colour, opacity, track colour and width, text colour, outline colour and two widths, 6 font sizes for the wheel text, 2 icon sizes, 2 sentence colours, 2 sentence font sizes). The option `colors` sets the same variables (section 5.4). The fade colour of the brief has no variable because the fade is a mask (section 4.3). |
| 5. Fixed, documented class names                         | Wedges `.slice` plus position (`.current`, `.previous`, `.next`, `.hidden`) and season (`.spring` …); `.progress-track`, `.progress`, `.progress-dot`, `.divider`, `.disc`, `.wheel`; text groups `.text` with `.current` or `.neighbor` plus position; lines `.icon`, `.name`, `.percent`, `.start`, `.until`, `.end`, `.range`; `.sentence`, `.sentence-next`, `.warning`, `.hint`. The README lists them as interface.                    |
| 6. No `style` attributes, no `!important`                | Colours, opacities and sizes come from `cardStyles` through classes and variables. Geometry (`d`, `x`, `y`, `width`, `height`, `cx`, `cy`, `r`, `text-anchor`) and the mask stops are SVG attributes, which the rule allows. The `colors` option is a stylesheet, not a `style` attribute (section 5.4). A test asserts that no element in the shadow root has a `style` attribute.                                                          |
| 7. One flat shadow root                                  | The card defines no nested custom elements of its own. The only custom elements inside are Home Assistant's `ha-card`, `ha-alert` and `ha-icon`. No card-mod `$` paths are needed for any part of the card.                                                                                                                                                                                                                                  |
| 8. The sentence is plain HTML below the SVG              | `<div class="sentence">` with `<span class="sentence-next">` (displayed as a block) after the SVG, so it can be styled and wraps like any card text.                                                                                                                                                                                                                                                                                         |

Appendix D also defines the manual checks, each with `card_mod: style:` directly on the card and without `mod-card`: transparent background without border; fixed height of 200 px with the wheel fitting inside; a season colour through its variable; `.sentence` hidden and `.name` enlarged; the same in a `browser_mod` popup and in a nested `layout-card`.

### 5.2 Stylesheet Structure

`cardStyles` in `styles.ts` has four kinds of rules:

1. `:host { display: block; --season-wheel-color-…: …; }` — the four colour defaults, built from `DEFAULT_COLORS` so that the stylesheet and the editor cannot drift apart.
2. `ha-card { display: flex; flex-direction: column; box-sizing: border-box; overflow: hidden; }` — layout only, no variables.
3. `:where(ha-card) { --season-wheel-…: …; }` — the 24 other variable defaults.
4. Rules for the parts (`.slice.<season>`, `.slice.current`, `.text.current .name`, `.icon ha-icon`, `.sentence` …) that only read variables.

The split between `:host` and `:where(ha-card)` follows from the cascade, explained in the next two sections.

**How card-mod and Lit order their styles.** Two facts decide which rule wins when card-mod and the card declare the same variable on `ha-card`:

- Lit puts `static styles` into the shadow root's `adoptedStyleSheets`. In the cascade, adopted stylesheets count as coming after all `<style>` elements of the tree.
- card-mod 4 (4.2.1 in the test system) inserts its `<card-mod>` element, which holds card-mod's `<style>`, into the shadow root. For a Lit element whose `renderOptions.renderBefore` is `null` it uses `prepend()` ("Lit prepend workaround" in card-mod's debug output), so card-mod's style comes first in tree order.

With equal specificity, the later rule wins. A plain `ha-card { --season-wheel-x: … }` in the card would therefore beat card-mod's `ha-card { --season-wheel-x: … }`, in whatever order card-mod inserts its element.

#### Variable defaults with zero specificity

**Decision:** The variable defaults are declared on `:where(ha-card)`.

**Context:** Appendix D rule 4 requires the variables to be set on `ha-card` and to be overridable from outside. card-mod users write `ha-card { --season-wheel-…: … }`.

**Why this approach:** `:where()` has specificity 0, so card-mod's `ha-card` selector (specificity 0,0,1) wins regardless of stylesheet order. The defaults still sit on `ha-card` itself, which is where the README tells users to set them, and they still apply when nothing overrides them.

**Alternatives considered:**

- `ha-card { … }` — rejected: ties with card-mod's selector and wins by order (adopted stylesheet after card-mod's `<style>`).
- `!important` — rejected: forbidden by rule 6, and it would beat card-mod even more.

**Consequences:** Any rule on `ha-card` with a real selector overrides the defaults, including theme rules that target `ha-card` inside the card's shadow root. `test/other/styles.test.ts` asserts that the `:where(ha-card)` block holds exactly 24 variables and no colour.

### 5.3 Colour Defaults on the Host

The four colour defaults are not in `:where(ha-card)` but on `:host`, and `ha-card` inherits them. The reason is the `colors` option: it has to override the defaults, and card-mod has to override the option. Inherited values lose against any declaration on `ha-card` itself, so the option can use a zero-specificity selector and still beat the default (section 5.4). If the colour defaults were on `:where(ha-card)` as well, the option's `:where(ha-card)` in a `<style>` element would tie with them, and the adopted default stylesheet would win by order.

The resulting precedence, from weakest to strongest:

| Source                                   | Selector           | Wins because                                 |
| ---------------------------------------- | ------------------ | -------------------------------------------- |
| Colour default (`cardStyles`)            | `:host`, inherited | —                                            |
| `colors` option (`<style>` in `ha-card`) | `:where(ha-card)`  | declared on `ha-card` itself beats inherited |
| card-mod `style:`                        | `ha-card`          | specificity 0,0,1 beats 0,0,0                |

### 5.4 The colors Option as a Stylesheet

`colorOverrideCss(colors)` builds one rule `:where(ha-card) { --season-wheel-color-<id>: <value>; … }` for every configured colour that differs from its default, and returns an empty string when none does. `render()` puts it as `<style>` element as the first child of `ha-card`; with default colours there is no `<style>` element at all.

Each value is trimmed and validated before it is written into the declaration (`isSafeColor()`): with `CSS.supports('color', value)` where available, otherwise (jsdom) by rejecting `;`, `{`, `}` and `!`, the characters that could end the declaration, open a new rule or add `!important`. An invalid value is dropped and the default stays.

The `<style>` content is a Lit text binding, so the value is never parsed as HTML. `colorStyle()` and `sentenceBlock()` are kept on one line with `// prettier-ignore`, so that formatting cannot add whitespace text nodes.

#### The colors option as a :where(ha-card) stylesheet

**Decision:** The `colors` option is emitted as a `<style>` element inside `ha-card` with the selector `:where(ha-card)`; the colour defaults move to `:host`.

**Context:** Appendix D rule 4 says that `colors` sets the same variables as card-mod and that card-mod may override them. Rule 6 forbids `style` attributes. The README promises: when both are set, the value from card-mod wins.

**Why this approach:** A zero-specificity rule loses against card-mod's `ha-card` selector whatever the tree order, and a declaration on `ha-card` beats the inherited default from `:host`. This gives the precedence default < option < card-mod without depending on where card-mod inserts its element.

**Alternatives considered:**

- `styleMap` or a `style` attribute on `ha-card` — rejected: an inline declaration beats every stylesheet rule without `!important`, so card-mod could no longer change a colour set by the option; rule 6 forbids it anyway.
- `ha-card { … }` in the `<style>` element — rejected: in the real test with card-mod 4 the card's `<style>` came after card-mod's prepended style, tied on specificity and won, so card-mod's colour had no effect.
- `!important` — rejected: forbidden by rule 6 and the opposite of the requirement.

**Consequences:** The colour defaults are the only variables on `:host`. Tests assert that the four colour variables are declared on `:host` and nowhere else in `cardStyles`, and that the option writes only colours that differ from the default.

### 5.5 Applying card-mod Explicitly

`firstUpdated()` calls `_applyCardMod()`, and `connectedCallback()` calls it again for an element that has rendered before and is attached anew. `_applyCardMod()`:

1. returns unless the raw config has `card_mod`;
2. waits for `customElements.whenDefined('card-mod')`, because card-mod may load after this card;
3. returns if card-mod was already applied or the card is no longer connected (it may have been replaced while card-mod was loading);
4. looks the constructor up with `customElements.get('card-mod')` instead of using the promise value, because older browsers resolve `whenDefined` with `undefined`;
5. calls the static `applyToElement(this, 'card', rawConfig.card_mod, { config: rawConfig }, true, 'type-custom-season-wheel-card')` and sets `_cardModApplied`.

The third argument is the whole `card_mod` object (with `style`, `class`, `debug`), which is the signature card-mod 4 expects; passing only the style string makes card-mod 4 log an "outdated signature" warning. The type `CardModConstructor` in the source covers card-mod 3 and 4, which offer the same static method with the same parameter order. card-mod reuses an existing `<card-mod>` element of the same type on the target, so an additional automatic application by card-mod does not create a second one.

#### Explicit applyToElement after the first render

**Decision:** The card calls card-mod's `applyToElement` itself after the first render, guarded by `isConnected` and a once-only flag.

**Context:** The brief names the failure seen with another card: card-mod styles on the card did not take effect in nested layouts. The developer's `year-timeline-card` calls `applyToElement` in `firstUpdated` for the same reason.

**Why this approach:** An explicit call does not depend on how the card is wrapped (stack, `layout-card`, `browser_mod` popup). Calling it after the first render satisfies rule 2: card-mod finds the finished `ha-card`. The `isConnected` guard prevents styling a detached element that the dashboard has already replaced; the second call from `connectedCallback` covers an element that was detached during loading and attached again.

**Alternatives considered:**

- Rely on card-mod's automatic handling only — rejected: that is the path that failed for other cards in nested layouts, and the appendix D checks include a nested `layout-card`.

**Consequences:** The card relies on the static `applyToElement` API of card-mod; a card-mod element without it is ignored silently. The behaviour is covered with a fake `card-mod` element in `test/card/season-wheel-card.test.ts`.

### 5.6 Update Strategy

Home Assistant assigns a new `hass` object on every state change anywhere in the system. `shouldUpdate(changed)` lets a render through when:

- the changed map holds more or fewer than one entry (`changed.size !== 1`), which covers the hourly refresh (empty map);
- there is no previous `hass` in the changed map (the single change is something else, for example a new `_config`), or no current `hass`, or no config;
- one of the references `language`, `locale`, `entities`, `localize` or `formatEntityState` differs from the previous `hass` (language, date format, registry or translations changed);
- the state object of an involved entity differs.

The involved entities (`_involvedEntities()`) are `entity`, the `progress` entity, every explicit `seasons` source, and the SolsticeHub sensors found by `discoverSeasonSensors()` on the current `hass`. State objects are compared by reference, which is how Home Assistant signals a change: it replaces the state object of a changed entity and keeps the others.

#### Render only for involved entities

**Decision:** The card compares a fixed list of involved entity ids and five `hass` references instead of rendering on every `hass` assignment.

**Context:** A dashboard with many entities replaces `hass` several times per second. The card's render runs discovery, resolution, formatting and SVG templating.

**Why this approach:** The wheel depends on at most nine entities and on the locale and translation functions. Comparing references is cheap, and the list is rebuilt on each check, so a newly discovered sensor or a changed registry is picked up.

**Alternatives considered:**

- Render on every `hass` change and rely on Lit's DOM diffing — rejected: Lit would still run the whole data and formatting pipeline for every state change in the system.

**Consequences:** Every new input of the card (for example a future data source) has to be added to `_involvedEntities()` or to the reference comparison, otherwise changes to it do not show until something else triggers a render.

### 5.7 Fixed Heights

`ha-card` is a column flexbox with `overflow: hidden`. The SVG has `flex: 1 1 auto` and `min-height: 0`; the sentence has its natural height. Without a height on `ha-card`, the SVG is as tall as its width demands and the card as tall as its content. When card-mod sets a height (`ha-card { height: 200px; }`), the SVG shrinks into the remaining space below the sentence, and `preserveAspectRatio="xMidYMid meet"` keeps the wheel undistorted and centred horizontally. `min-height: 0` is needed because a flex item's default minimum height is its content height, which would keep the SVG at full size and push the sentence out of the card.

---

## 6. Visual Editor

`SeasonWheelCardEditor` (`season-wheel-card-editor`) renders one `ha-form` and a note that `progress`, `seasons` and `icons` can only be set in YAML (`konzept.md` section 6, step 8: overrides are the rare case and would crowd the editor).

**Schema** (`FORM_SCHEMA`):

| Field                                                          | Selector                         |
| -------------------------------------------------------------- | -------------------------------- |
| `entity` (required)                                            | `entity` with `domain: 'sensor'` |
| `show_progress`, `show_percent`, `show_sentence`               | `boolean`                        |
| `color_spring`, `color_summer`, `color_autumn`, `color_winter` | `color_rgb`                      |

Labels, the entity helper text and the YAML note come from the translation files (`editor.*`) through `computeLabel` and `computeHelper` and `setupLocalize(hass)`, in the language `resolveLanguage` picks; without `hass` they are English.

**Mapping between config and form** (`configToFormData`, `formDataToConfig`):

- The `color_rgb` selector works with `[r, g, b]` arrays. `hexToRgb()` converts only 6-digit hex values; any other CSS colour in the YAML (`red`, `#abc`, `rgb(…)`) has no form value, so the picker shows nothing for it, and `formDataToConfig()` leaves that colour as written. `rgbToHex()` clamps and rounds each channel.
- Defaults are removed from the YAML: a switch that is on is deleted, a colour equal to its default is deleted, and an empty `colors` map is removed.
- The next config is built from a copy of the previous one, so keys the form does not know (`progress`, `seasons`, `icons`, `card_mod`, `type`) stay as written.

`_valueChanged()` stops the propagation of `ha-form`'s own `value-changed` event and dispatches `config-changed` with the new config (bubbling, composed), which is the event the card editor dialog listens for.

#### Editor on ha-form

**Decision:** The editor uses `ha-form` with a selector schema instead of individual form elements.

**Context:** The first version of the editor was built from individual elements, among them `ha-formfield` and `ha-textfield`, following older card editors. Home Assistant 2026.11 no longer defines `ha-formfield` and `ha-textfield`; in the real card editor dialog the fields showed no labels.

**Why this approach:** `ha-form` is the documented way for card editors, and its selectors (`entity`, `boolean`, `color_rgb`) are maintained with the frontend. The card no longer depends on which internal form elements a given frontend version happens to define.

**Consequences:** The editor can only offer what the selectors offer; the colour picker handles only 6-digit hex values, so other CSS colours remain YAML-only. Labels come through `computeLabel` instead of markup.

---

## 7. Technical Reference

### 7.1 Project Language & Code Style

All development is in English: code, comments, commit messages, release notes and this document. The conversation with the developer is in German.

- **Language:** TypeScript with `strict` plus `noUncheckedIndexedAccess`, `noImplicitReturns`, `noUnusedLocals` and `noUnusedParameters`; target ES2020, `moduleResolution: bundler`, `experimentalDecorators` with `useDefineForClassFields: false` for Lit's decorators.
- **Imports:** sources import siblings with the `.js` extension (ESM style); Jest maps them back to `.ts`.
- **Linting:** ESLint 9 flat config with `@eslint/js` recommended and `typescript-eslint` `recommendedTypeChecked`; `explicit-function-return-type` (warn), `no-explicit-any` (error), `no-console` except `warn`/`error`; `eslint-config-prettier` last.
- **Formatting:** Prettier with single quotes, semicolons, `trailingComma: es5`, print width 100.

### 7.2 Distribution (Marketplace/HACS)

- **`hacs.json`:** `name: "Season Wheel Card"`, `filename: "season-wheel-card.js"`, `render_readme: true`. Category `plugin` (Dashboard).
- **Bundle:** Vite in library mode builds one IIFE file `dist/season-wheel-card.js` (global name `SeasonWheelCard`) with Lit included, minified by esbuild, without source map. The file registers both custom elements and the card picker entry when loaded. `dist/` is gitignored; the file exists only as a release asset.
- **Release workflow** (`.github/workflows/release.yml`): on a published release, a `test` job runs `npm ci` and `npm test` on Node 24, then a `build` job runs `npm run build` and uploads `dist/season-wheel-card.js` to the release with `softprops/action-gh-release`.
- **Validate workflow** (`.github/workflows/validate.yaml`): HACS validation with `category: plugin` on push, pull request, daily schedule and manual dispatch. It runs no tests; tests run in the release workflow and locally.

### 7.3 File Structure

```
SeasonWheel/
├── src/
│   ├── season-wheel-card.ts      # Card element, card picker entry, colors stylesheet, card-mod, shouldUpdate
│   ├── editor.ts                 # Visual editor on ha-form, config ↔ form mapping
│   ├── styles.ts                 # cardStyles: variables, layout, part rules
│   ├── types.ts                  # SeasonId, defaults, WheelData, WheelViewModel, config types
│   ├── hass-types.ts             # Structural subset of the frontend hass object
│   ├── data/
│   │   ├── config.ts             # normalizeConfig
│   │   ├── discovery.ts          # discoverSeasonSensors, SEASON_SENSOR_KEYS
│   │   ├── dates.ts              # parseDate
│   │   └── resolve.ts            # resolveWheelData: periods, progress, names
│   ├── i18n/
│   │   ├── view-model.ts         # buildViewModel, buildSentence, hasCurrentPeriod
│   │   ├── format.ts             # formatDate, formatDayMonth, formatPercent
│   │   └── localize.ts           # resolveLanguage, setupLocalize, supportsUserLanguage, format
│   ├── translations/
│   │   ├── en.json               # English texts, source of truth for the keys
│   │   ├── de.json               # German
│   │   └── nl.json               # Dutch
│   └── wheel/
│       ├── geometry.ts           # viewBox, centre, radius, polar, wedgePath, arcPath
│       └── render.ts             # renderWheel
├── test/
│   ├── card/                     # Element tests: card, editor, Lit in jsdom
│   ├── other/                    # Unit tests of the pure modules (one file per module)
│   ├── helpers.ts                # HomeAssistantMock, SolsticeHub fixture, builders
│   └── setup.ts                  # Removes card elements after each test
├── .github/
│   └── workflows/
│       ├── release.yml           # Test, build, attach season-wheel-card.js
│       └── validate.yaml         # HACS validation
├── package.json                  # Version, scripts, dependencies
├── vite.config.ts                # IIFE library build
├── jest.config.js                # jsdom, ts-jest, TZ, coverage threshold
├── eslint.config.js
├── tsconfig.json
├── .prettierrc
├── .nvmrc                        # Node 24
├── hacs.json
└── README.md, RELEASENOTES.md, TECHNICAL_REFERENCE.md, LICENSE (MIT), THIRD_PARTY_LICENSES.md (Lit, BSD 3-Clause), screenshot.png, screenshot-editor.png
```

### 7.4 Dependencies

| Package                                                                            | Use                                                          |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `lit` 3                                                                            | Runtime: elements, templates, `css`; bundled into the output |
| `vite` 8, `esbuild`                                                                | Build and minification                                       |
| `typescript` 5.9                                                                   | Type checking (`npm run typecheck`)                          |
| `jest` 29, `ts-jest`, `jest-environment-jsdom`                                     | Tests                                                        |
| `eslint` 9, `@eslint/js`, `typescript-eslint`, `eslint-config-prettier`, `globals` | Linting                                                      |
| `prettier` 3                                                                       | Formatting                                                   |

Node 24 is pinned in `.nvmrc` and used by the release workflow. Home Assistant elements (`ha-card`, `ha-alert`, `ha-icon`, `ha-form`) are not dependencies; they come from the frontend at runtime.

Scripts: `npm run build`, `npm test`, `npm run test:coverage`, `npm run lint`, `npm run typecheck`, `npm run format`.

### 7.5 Testing

**Environment.** Jest runs in jsdom. Lit is published as ESM only, so `transformIgnorePatterns` lets `lit`, `@lit`, `lit-html`, `lit-element` and `@lit-labs` through, and ts-jest compiles them to CommonJS together with the sources. `moduleNameMapper` strips the `.js` extension of relative imports. `jest.config.js` sets `process.env.TZ = 'Europe/Berlin'` before anything runs, so tests of local midnight and of date formatting are deterministic and differ visibly from UTC. `test/card/lit-environment.test.ts` guards this setup with a minimal decorated Lit element.

**Coverage.** `collectCoverageFrom: ['src/**/*.ts']` with a global threshold of 100 % for branches, functions, lines and statements; `npm run test:coverage` fails below it.

**jsdom differences** the tests account for: jsdom has no `adoptedStyleSheets`, so Lit falls back to `<style>` elements in the shadow root (`shadowChildren()` in `helpers.ts` filters them out); jsdom has no `CSS.supports`, which exercises the fallback branch of `isSafeColor()`, while a dedicated test installs a `CSS.supports` stub.

**Helpers** (`test/helpers.ts`):

- `HomeAssistantMock`: a `hass` object with `states`, `entities`, `language`, `locale`, a `localize` mock that returns `[key]` and a `formatEntityState` mock that returns the raw state (no translation). `addEntity()`, `addRegistryEntry()` and `addCard()` build the scene; `setState()` on an entity replaces the state object and the `hass` object like Home Assistant does and hands the new `hass` to every card.
- `addSolsticeHubCalendar(mock, options)`: adds the current season sensor and the four date sensors of one SolsticeHub calendar with registry entries on one device; prefix, device id, season, progress and dates are configurable, so tests can add a second calendar on another device. Default data is `SOLSTICEHUB_EXAMPLE_DATES`, the astronomical calendar on 29.11.2026.
- `makeConfig()`, `makeAutumnWheelData()` (the appendix B example as `WheelData`), `setEntityState()`, `flushPromises()`, `removeCards()`.

`test/setup.ts` calls `removeCards()` after each test.

**Layout.** `test/card/` holds element tests (`season-wheel-card.test.ts`, `editor.test.ts`, `lit-environment.test.ts`); `test/other/` holds one unit test file per pure module (`config`, `dates`, `discovery`, `format`, `geometry`, `localize`, `render`, `resolve`, `styles`, `types`, `view-model`). `localize.test.ts` reads every file in `src/translations/` and checks that it has exactly the keys of `en.json`, no empty text and the same placeholders per key, and that every file is imported. `styles.test.ts` checks the stylesheet text itself (declared variables, `:where(ha-card)` block, no forced heights, no `filter`).

**Manual tests** run in the Home Assistant test system: the built file is copied to `_HA Testsystem/ha_config/www/season-wheel-card/` and loaded as resource `/local/season-wheel-card/season-wheel-card.js`, next to card-mod 4.2.1.

### 7.6 Registration Guards

A resource can be loaded twice, for example once plain and once with a cache-busting query. Both `customElements.define()` calls are wrapped in `if (!customElements.get(…))`, and `registerCustomCard()` adds the card picker entry only if no entry with `type: 'season-wheel-card'` exists. A second load neither throws nor duplicates the picker entry.

### 7.7 Security Notes

- No `innerHTML`, `unsafeHTML` or `unsafeSVG`. Entity states, attributes, names and translations reach the DOM only through Lit text and attribute bindings, so they are never parsed as markup.
- `unsafeCSS` is used only in `styles.ts` for text built from the constants `SEASON_ORDER` and `DEFAULT_COLORS`, never for user input.
- User-supplied colours are written into the `colors` stylesheet only after `isSafeColor()` (section 5.4), so a value cannot close the declaration, open a new rule or add `!important`.
- The card performs no network requests and calls no services.

---

## 8. Known Limitations and Open Points

- **Safari and iOS are untested.** The icons depend on `foreignObject`, which WebKit draws wrongly when its content gets its own compositing layer. The stylesheet avoids the known trigger (CSS `filter`), and `parseDate()` avoids WebKit's stricter `Date.parse()`, but the card has not been checked on a WebKit browser.
- **Home Assistant's time zone setting is ignored.** Plain dates are parsed in the browser's time zone, dates are formatted in the browser's time zone, and the computed progress uses the browser clock. If the user profile is set to the server time zone and the browser runs in another zone, a timestamp close to midnight (for example a solstice at 20:49 UTC) can show a different day than in other Home Assistant cards. The card is consistent within itself.
- **Home Assistant's number format setting is ignored.** `formatPercent()` follows the language, not `hass.locale.number_format`.
- **99.5 % and above show as 100 %.** The percentage is rounded to whole numbers, so the last hours of a season read "100 %" while the progress line has not yet reached the end of the field. Likewise, below 0.5 % the text reads "0 %" and only the track of the progress line is drawn.
- **Texts in three languages.** The card's texts exist in English, German and Dutch only; users of any other language get an entirely English card, including the season names, while dates and the percentage still follow their language (section 3.7).

---

## 9. Resources

### Home Assistant and Distribution

| Topic                                | Link                                                                       |
| ------------------------------------ | -------------------------------------------------------------------------- |
| Custom cards                         | https://developers.home-assistant.io/docs/frontend/custom-ui/custom-card/  |
| Selectors (used by ha-form)          | https://www.home-assistant.io/docs/blueprint/selectors/                    |
| HACS plugin (dashboard) requirements | https://www.hacs.xyz/docs/publish/plugin/                                  |
| Frontend translation rules           | https://contributors.home-assistant.io/frontend/architecture/translations/ |

### Libraries and Standards

| Topic                        | Link                                                                        |
| ---------------------------- | --------------------------------------------------------------------------- |
| Lit                          | https://lit.dev/docs/                                                       |
| card-mod                     | https://github.com/thomasloven/lovelace-card-mod                            |
| `adoptedStyleSheets` (CSSOM) | https://drafts.csswg.org/cssom/#dom-documentorshadowroot-adoptedstylesheets |
| `:where()` specificity       | https://developer.mozilla.org/en-US/docs/Web/CSS/:where                     |
| SVG `foreignObject`          | https://developer.mozilla.org/en-US/docs/Web/SVG/Element/foreignObject      |

### Related Projects

| Project                                                  | Relevance                                                                |
| -------------------------------------------------------- | ------------------------------------------------------------------------ |
| [SolsticeHub](https://github.com/moerk-o/SolsticeHub)    | Default data source; `SEASON_MAPPING` and icons referenced in chapter 3  |
| `../YearTimelineCard`                                    | Template for project layout, build and the explicit card-mod application |
| [Mushroom](https://github.com/piitaya/lovelace-mushroom) | Layout of the translation files and the localize module (section 3.7)    |

---

## 10. Release Process

The general process is described in `RELEASE_GUIDE.md` (section 5, Lovelace cards). Card-specific points:

### Before Release

1. All changes merged into `main`; `npm run build`, `npm run lint`, `npm run typecheck` and `npm run test:coverage` pass.
2. Changes tested in the Home Assistant test system, including the card-mod checks of section 5.1 when styles or DOM changed.
3. Bump `version` in `package.json` (the only place the card version lives).
4. Update `RELEASENOTES.md` following the release guide (new content at the top without a version heading).
5. Commit as `chore: release vX.Y.Z` and push `main`.

### Create Release

Create a GitHub release with the tag `vX.Y.Z` on `main` and the full `RELEASENOTES.md` as body, for example:

```bash
gh release create vX.Y.Z --target main --title "vX.Y.Z" --notes-file RELEASENOTES.md
```

### After Release

- `release.yml` runs the tests, builds and attaches `season-wheel-card.js` to the release. Its file name must match `filename` in `hacs.json`.
- Check that the asset is present and that the update appears in Marketplace or HACS.

If a change renames or removes a CSS variable or class name, the release notes must say so (section 1.3).

---

## 11. Version History

| Version | Date          | Changes                                                                                                                                 |
| ------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 1.3.0   | November 2026 | Progress as a line along the rim instead of a brighter wedge (section 4.2), `arcPath()`, renamed and new progress variables and classes |
| 1.2.0   | November 2026 | Translation files per language, Dutch, whole sentences per season, no mixed languages (section 3.7)                                     |
| 1.1.0   | November 2026 | Decision on period ends (shared date with the next season)                                                                              |
| 1.0.0   | November 2026 | Initial version                                                                                                                         |

For release notes of the card itself, see [`RELEASENOTES.md`](RELEASENOTES.md).
