# Season Wheel Card

A Lovelace card for Home Assistant that shows the current season as a wheel with the previous and next season beside it, using data from the [SolsticeHub](https://github.com/moerk-o/SolsticeHub) integration or any entity.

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

1. Download `season-wheel-card.js` from the [latest release](../../releases/latest)
2. Copy the file to your `config/www/` folder
3. Add the resource in Home Assistant:
   - Settings → Dashboards → ⋮ → **Resources**
   - **Add Resource**
   - URL: `/local/season-wheel-card.js`
   - Resource type: **JavaScript Module**
4. Reload the browser

## Configuration

With SolsticeHub, the card needs only the entity with the current season:

```yaml
type: custom:season-wheel-card
entity: sensor.four_seasons_astronomical_current_season
```

Options are documented once implemented.

## License

MIT — see [`LICENSE`](LICENSE)
