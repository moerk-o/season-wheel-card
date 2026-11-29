# Season Wheel Card

> A Lovelace card for Home Assistant that shows the current season as a wheel with the previous and next season beside it, using data from the [SolsticeHub](https://github.com/moerk-o/SolsticeHub) integration or any other entity.

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://hacs.xyz/)

![Season Wheel Card showing autumn at 75%](screenshot.png)

## What the card shows

The current season sits at the top of the wheel and takes twice the space of the others. The previous season is on the left, the next one on the right, the fourth fades out at the bottom. The top field shows the progress of the season as a line along its rim, running clockwise up to a dot, and shows icon, name, percentage and the period. A sentence below the wheel sums it up: "It is autumn, from 23.09.2026 to 21.12.2026. Next comes winter."

When the season changes, the wheel moves on by one position. The card only displays data: it does not calculate seasons, and tapping it does nothing.

The card fits a popup on a wall tablet as well as a full-width card on a phone, and it works with dark and light themes.

## Requirements

- An entity whose state is `spring`, `summer`, `autumn` or `winter`.
- Recommended: the [SolsticeHub](https://github.com/moerk-o/SolsticeHub) integration. It provides the progress and all season dates, so the card needs a single line of configuration. Both its astronomical and meteorological calendar work, on both hemispheres.
- Without SolsticeHub, for example with Home Assistant's built-in Season integration, the progress and the dates come from your own helpers or sensors; see [Using other data sources](#using-other-data-sources).
- Optional: [card-mod](https://github.com/thomasloven/lovelace-card-mod) for custom styling.

## Installation

### Marketplace (Home Assistant 2026.11 and newer)

1. Settings → Marketplace → **Add from link**
2. Enter `moerk-o/season-wheel-card` and select **Add**
3. Open the repository page, select **Install** and reload the browser

### HACS (Home Assistant 2026.10 and older)

1. HACS → ⋮ → Custom repositories
2. Add `https://github.com/moerk-o/season-wheel-card` as type **Dashboard**
3. Install, then reload the browser

### Manual

1. Download `season-wheel-card.js` from the [latest release](https://github.com/moerk-o/season-wheel-card/releases/latest)
2. Copy the file to `config/www/season-wheel-card/season-wheel-card.js`
3. Add the resource in Home Assistant:
   - Settings → Dashboards → ⋮ → **Resources**
   - **Add Resource**
   - URL: `/local/season-wheel-card/season-wheel-card.js`
   - Resource type: **JavaScript module**
4. Reload the browser

## Configuration

With SolsticeHub, the card needs only the entity with the current season:

```yaml
type: custom:season-wheel-card
entity: sensor.four_seasons_astronomical_current_season
```

The card reads the season and the attribute `season_progress` from this entity and finds the four date sensors (spring equinox, summer solstice, autumn equinox, winter solstice) on the same SolsticeHub device by itself.

When the card is added from the card picker, it preselects the current season sensor of a SolsticeHub calendar if there is one.

### Options

| Option          | Type    | Default                         | Description                                                                            |
| --------------- | ------- | ------------------------------- | -------------------------------------------------------------------------------------- |
| `entity`        | string  | required                        | Entity with the current season (`spring`, `summer`, `autumn`, `winter`)                |
| `show_progress` | boolean | `true`                          | Progress as a line along the rim of the top field                                      |
| `show_percent`  | boolean | `true`                          | Percentage as text in the top field                                                    |
| `show_sentence` | boolean | `true`                          | Sentence below the wheel                                                               |
| `colors`        | map     | see below                       | Colour per season, any CSS colour                                                      |
| `icons`         | map     | see below                       | Icon per season, any `mdi:` icon                                                       |
| `progress`      | object  | `season_progress` of `entity`   | Source of the progress in percent, see [other data sources](#using-other-data-sources) |
| `seasons`       | map     | found on the SolsticeHub device | Date sources per season, see [other data sources](#using-other-data-sources)           |

`colors` and `icons` take the keys `spring`, `summer`, `autumn` and `winter`. Seasons left out keep their default:

| Season | Colour    | Icon                      |
| ------ | --------- | ------------------------- |
| spring | `#4cd137` | `mdi:flower`              |
| summer | `#fbc531` | `mdi:white-balance-sunny` |
| autumn | `#ff9f43` | `mdi:leaf`                |
| winter | `#54a0ff` | `mdi:snowflake`           |

The three switches are independent of each other; every combination is allowed, for example the progress line without the percentage or the percentage without the progress line.

### Using other data sources

Every source can be set on its own. Whatever is not set keeps coming from SolsticeHub, as long as `entity` is a SolsticeHub sensor. Example with a different season entity, custom date sensors, no percentage and a different winter colour:

```yaml
type: custom:season-wheel-card
entity: sensor.season
show_percent: false
colors:
  winter: '#74b9ff'
progress:
  entity: sensor.season_progress
seasons:
  spring:
    next_start: { entity: sensor.spring_start }
    last_start: { entity: sensor.spring_start, attribute: last_start }
  summer:
    next_start: { entity: sensor.summer_start }
    last_start: { entity: sensor.summer_start, attribute: last_start }
  # autumn and winter in the same way
```

**Date sources.** For each season the card needs two dates:

- `next_start`: the next start of this season, in the future.
- `last_start`: the most recent start of this season, in the past.

The periods on the wheel are built from them:

| Shown season | Start                           | End                                   |
| ------------ | ------------------------------- | ------------------------------------- |
| current      | `last_start` of the current     | `next_start` of the next season       |
| previous     | `last_start` of the previous    | `last_start` of the current season    |
| next         | `next_start` of the next season | `next_start` of the season after next |

Since the current season moves on through the year, give both sources for all four seasons. A period is shown only when both of its dates are known.

**The end of a season is the start of the next one.** A period ends at the moment the next season begins, so the same date appears twice: summer runs from 21.06. to 23.09. and autumn from 23.09. to 21.12. This is intended. Astronomical seasons change at a time of day, not at midnight (the winter solstice 2026 is on 21.12. at 21:49 CET), so 21.12. belongs to autumn until that moment and to winter after it. The card shows the date of the change, not the last full day.

Each source reads the state of the entity, or the attribute given in `attribute`. Accepted values:

- ISO 8601 timestamps, with or without offset, for example `2026-12-21T20:49:59+00:00`
- plain dates `YYYY-MM-DD`, for example `2026-12-21`, taken as local midnight
- numbers as milliseconds since 1970-01-01 (only as an attribute value, since a state is always text)

`unavailable`, `unknown`, an empty value and dates that do not exist (such as `2026-02-30`) count as missing.

**Progress source.** The value must be a number from 0 to 100, as a number or as text. Values outside this range are limited to 0 and 100.

**Missing data.** The card shows as much as it can:

| Situation                                                  | Result                                                                |
| ---------------------------------------------------------- | --------------------------------------------------------------------- |
| No dates                                                   | The wheel without date lines and without the sentence.                |
| No progress, but start and end of the current season known | The progress is calculated from the two dates and updated every hour. |
| Neither progress nor dates                                 | No progress line and no percentage.                                   |
| Entity missing or unavailable                              | The usual Home Assistant warning instead of the wheel.                |
| Entity state is not a season                               | A warning that the entity has no season state.                        |
| No entity selected                                         | A hint to select an entity.                                           |

## Visual editor

The visual editor offers the season entity, the three switches for progress line, percentage and sentence, and the four season colours. The options `progress`, `seasons` and `icons` can only be set in YAML.

![Visual editor of the Season Wheel Card with the entity, the display switches, the season colours and the live preview](screenshot-editor.png)

When you add the card from the card picker, it preselects the current season sensor of a SolsticeHub calendar, so the preview shows the full wheel right away. Every change in the editor shows up in the preview at once.

## Languages

The texts of the card ("until", the sentence, warnings, editor labels) are available in English, German and Dutch. The card follows the Home Assistant language of the user (`de-CH` uses German, `nl-BE` Dutch) and falls back to English for any other language.

Season names come from Home Assistant's own translation of the entity state (as with SolsticeHub) when the card supports the user's language. For any other language the whole card is English, including the season names, so that no text is mixed: a French user sees "Autumn", not "Automne" inside English text.

Dates and numbers follow the user's language and format settings in every language, always with two-digit day and month (`23.09.2026` in German, `23-09-2026` in Dutch, `09/23/2026` in English with US order, `23/09/2026` in English with a 24-hour clock or DMY). The percentage follows the number format of the language (`75 %` in German, `75%` in English and Dutch).

### Adding a language

1. Copy `src/translations/en.json` to `src/translations/<language>.json`, for example `fr.json`.
2. Translate every value. Keep the keys and the `{placeholders}` as they are, and translate each sentence as a whole; there is one sentence per season, so articles and word order can follow the language.
3. Import the new file in `src/i18n/localize.ts` and add it to `FILES`.
4. Run `npm test`. The parity test checks that the file has exactly the keys and placeholders of `en.json` and no empty text.
5. Open a pull request.

## Styling with card-mod

The card supports [card-mod](https://github.com/thomasloven/lovelace-card-mod) with `card_mod: style:` directly on the card, without `mod-card` and without `$` paths. Its outermost element is an `ha-card`, all parts sit in one flat shadow root, the content is complete after the first render, and the card sets no height of its own and no inline styles. When `ha-card` gets a fixed height, the wheel shrinks to fit and the sentence stays inside the card.

The CSS variables and class names below are part of the card's interface. They only change with a note in the release notes.

### CSS variables

Set the variables on `ha-card`. Sizes inside the wheel are in units of the 460 × 350 drawing and scale with the card width; the sentence sizes are regular CSS sizes.

| Variable                                     | Default                                                            | Applies to                                                          |
| -------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------- |
| `--season-wheel-color-spring`                | `#4cd137`                                                          | Colour of spring                                                    |
| `--season-wheel-color-summer`                | `#fbc531`                                                          | Colour of summer                                                    |
| `--season-wheel-color-autumn`                | `#ff9f43`                                                          | Colour of autumn                                                    |
| `--season-wheel-color-winter`                | `#54a0ff`                                                          | Colour of winter                                                    |
| `--season-wheel-opacity-current`             | `0.72`                                                             | The current season's field at the top                               |
| `--season-wheel-opacity-neighbor`            | `0.6`                                                              | Previous, next and fourth season                                    |
| `--season-wheel-divider-color`               | `var(--ha-card-background, var(--card-background-color, #1d1f25))` | Lines between the wedges                                            |
| `--season-wheel-divider-width`               | `2`                                                                | Width of the lines between the wedges                               |
| `--season-wheel-progress-color`              | `#fff`                                                             | Progress line and its dot                                           |
| `--season-wheel-progress-opacity`            | `0.9`                                                              | Opacity of the progress line (the dot stays opaque)                 |
| `--season-wheel-progress-track-color`        | `rgba(20, 21, 26, 0.35)`                                           | Track along the whole rim of the top field, under the progress line |
| `--season-wheel-progress-width`              | `5`                                                                | Width of the progress line and its track                            |
| `--season-wheel-text-color`                  | `#fff`                                                             | Text and icons in the wheel                                         |
| `--season-wheel-text-outline`                | `rgba(20, 21, 26, 0.55)`                                           | Outline of the text and shadow of the icons in the wheel            |
| `--season-wheel-text-outline-width`          | `3`                                                                | Outline width of the current season's text                          |
| `--season-wheel-text-outline-width-neighbor` | `2`                                                                | Outline width of the previous and next season's text                |
| `--season-wheel-font-name`                   | `26px`                                                             | Name of the current season                                          |
| `--season-wheel-font-percent`                | `20px`                                                             | Percentage                                                          |
| `--season-wheel-font-date`                   | `14px`                                                             | Start and end date of the current season                            |
| `--season-wheel-font-until`                  | `12px`                                                             | The word "until"                                                    |
| `--season-wheel-font-neighbor-name`          | `14px`                                                             | Name of the previous and next season                                |
| `--season-wheel-font-neighbor-range`         | `11.5px`                                                           | Period of the previous and next season                              |
| `--season-wheel-icon-size`                   | `32px`                                                             | Icon of the current season                                          |
| `--season-wheel-icon-size-neighbor`          | `22px`                                                             | Icons of the previous and next season                               |
| `--season-wheel-sentence-color`              | `var(--primary-text-color, #e8e8ee)`                               | First line of the sentence                                          |
| `--season-wheel-sentence-next-color`         | `var(--secondary-text-color, #9a9aa8)`                             | Second line of the sentence ("Next comes …")                        |
| `--season-wheel-font-sentence`               | `15px`                                                             | First line of the sentence                                          |
| `--season-wheel-font-sentence-next`          | `13px`                                                             | Second line of the sentence                                         |

The option `colors` sets the same colour variables. When both are set, the value from card-mod wins.

### Class names

| Class                                       | Element                                                                                                                           |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `.wheel`                                    | The SVG with the wheel                                                                                                            |
| `.disc`                                     | Group of all wedges, dividers and the progress line; the fade towards the bottom applies to it                                    |
| `.slice`                                    | Every wedge                                                                                                                       |
| `.current`, `.previous`, `.next`, `.hidden` | Position of a wedge (`.hidden` is the fourth season at the bottom); `.current`, `.previous` and `.next` also mark the text groups |
| `.spring`, `.summer`, `.autumn`, `.winter`  | Season of a wedge                                                                                                                 |
| `.divider`                                  | Lines between the wedges                                                                                                          |
| `.progress-track`                           | Track along the whole rim of the top field (an unfilled `path`, drawn with `stroke`)                                              |
| `.progress`                                 | Progress line from the left edge of the top field to the current progress (an unfilled `path`, drawn with `stroke`)               |
| `.progress-dot`                             | Dot at the end of the progress line (a `circle`)                                                                                  |
| `.text`                                     | Text group of a season: `.text.current`, `.text.neighbor.previous`, `.text.neighbor.next`                                         |
| `.neighbor`                                 | Text groups of the previous and next season                                                                                       |
| `.icon`                                     | Icon of a season (contains an `ha-icon`)                                                                                          |
| `.name`                                     | Season name                                                                                                                       |
| `.percent`                                  | Percentage                                                                                                                        |
| `.start`, `.until`, `.end`                  | Start date, the word "until" and end date of the current season                                                                   |
| `.range`                                    | Period of the previous and next season                                                                                            |
| `.sentence`                                 | Sentence below the wheel (HTML)                                                                                                   |
| `.sentence-next`                            | Second line of the sentence, inside `.sentence`                                                                                   |
| `.warning`                                  | Warning shown instead of the wheel                                                                                                |
| `.hint`                                     | Hint shown when no entity is selected                                                                                             |

Text inside the wheel is SVG text: change its colour with `fill` or `--season-wheel-text-color`, not with `color`.

Without a known progress or with `show_progress: false`, the card draws none of `.progress-track`, `.progress` and `.progress-dot`. At 0 % it draws the track only.

### Examples

Different winter colour, larger season names and no sentence:

```yaml
type: custom:season-wheel-card
entity: sensor.four_seasons_astronomical_current_season
card_mod:
  style: |
    ha-card {
      --season-wheel-color-winter: #74b9ff;
      --season-wheel-font-name: 30px;
    }
    .sentence {
      display: none;
    }
```

Transparent background without border and a fixed height of 200 px:

```yaml
type: custom:season-wheel-card
entity: sensor.four_seasons_astronomical_current_season
card_mod:
  style: |
    ha-card {
      background: transparent;
      border: none;
      box-shadow: none;
      height: 200px;
      --season-wheel-divider-color: #1d1f25;
    }
```

The dividers use the card background colour by default. With a transparent card, set `--season-wheel-divider-color` to the colour behind the card.

## Troubleshooting

**The card does not appear or shows "Custom element doesn't exist".** Check that the resource is registered as a JavaScript module, then reload the browser and clear its cache. In the Companion app, clear the frontend cache in the app settings.

**The wheel shows no dates and no sentence.** The card did not find the date sensors. With SolsticeHub, make sure `entity` is the "current season" sensor of a SolsticeHub calendar, not a sensor of another integration. Without SolsticeHub, set `seasons` for all four seasons.

**The same date appears as end of one season and start of the next.** This is intended; see [Using other data sources](#using-other-data-sources).

**A colour set with card-mod has no effect.** Set the variable on `ha-card`, for example `ha-card { --season-wheel-color-winter: #74b9ff; }`. Text inside the wheel is SVG text and takes `fill`, not `color`.

## Documentation

- Technical reference for maintainers: [`TECHNICAL_REFERENCE.md`](TECHNICAL_REFERENCE.md)
- Release history: [`RELEASENOTES.md`](RELEASENOTES.md) or [Releases](https://github.com/moerk-o/season-wheel-card/releases)
- Issues and questions: [issue tracker](https://github.com/moerk-o/season-wheel-card/issues)

## License

MIT — see [`LICENSE`](LICENSE)

The release file bundles [Lit](https://lit.dev/) under the BSD 3-Clause License; see [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md).
