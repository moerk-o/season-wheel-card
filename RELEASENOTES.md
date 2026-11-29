### ✨ New Features

- **Season wheel**: Shows the current season at the top of a disc of five wedges, with the previous and next season beside it, the progress as a line along the rim of the top field, the start and end dates and a sentence below the wheel
- **SolsticeHub auto-discovery**: With a SolsticeHub "current season" entity, the card finds the four date sensors on the same device by itself; one `entity` line is enough
- **Custom data sources**: `progress` and `seasons` take the progress and the season dates from any entity state or attribute; missing progress is calculated from the dates
- **Display switches**: `show_progress`, `show_percent` and `show_sentence` turn the progress line, the percentage and the sentence on or off independently
- **Colours and icons**: `colors` and `icons` set the colour and the icon per season
- **Visual editor**: Season entity, the three display switches and the four season colours
- **card-mod styling**: Documented CSS variables (`--season-wheel-*`) and class names; works with `card_mod: style:` directly on the card, including fixed heights
- **Languages**: German, English and Dutch texts, translations in one JSON file per language; dates follow the Home Assistant language and date format setting

### 📝 Documentation

- README with installation, configuration options, other data sources and the card-mod reference

**Full Changelog**: https://github.com/moerk-o/season-wheel-card/commits/v1.0.0

---
