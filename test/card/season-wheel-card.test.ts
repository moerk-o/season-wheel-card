import {
  CARD_ENTRY,
  SeasonWheelCard,
  registerCustomCard,
  type CustomCardEntry,
} from '../../src/season-wheel-card';
import { SeasonWheelCardEditor } from '../../src/editor';
import { HomeAssistantMock } from '../helpers';

const ENTITY = 'sensor.four_seasons_astronomical_current_season';

describe('card registration', () => {
  test('loading the module defines the card and editor elements', () => {
    expect(customElements.get('season-wheel-card')).toBe(SeasonWheelCard);
    expect(customElements.get('season-wheel-card-editor')).toBe(SeasonWheelCardEditor);
  });

  test('loading the module adds the card to window.customCards with preview enabled', () => {
    expect(window.customCards).toContainEqual({
      type: 'season-wheel-card',
      name: 'Season Wheel Card',
      description: expect.any(String) as string,
      preview: true,
    });
  });

  test('registerCustomCard creates the list when none exists yet', () => {
    const target: { customCards?: CustomCardEntry[] } = {};
    registerCustomCard(target);
    expect(target.customCards).toEqual([CARD_ENTRY]);
  });

  test('registerCustomCard appends to an existing list of other cards', () => {
    const other: CustomCardEntry = {
      type: 'other-card',
      name: 'Other',
      description: '',
      preview: false,
    };
    const target = { customCards: [other] };
    registerCustomCard(target);
    expect(target.customCards).toEqual([other, CARD_ENTRY]);
  });
});

describe('season-wheel-card element', () => {
  test('renders an ha-card as outermost element of the shadow root', async () => {
    const hass = new HomeAssistantMock();
    hass.addEntity(ENTITY, 'autumn', { season_progress: 75.3 });
    const card = hass.addCard('custom:season-wheel-card', { entity: ENTITY });
    await card.updateComplete;

    const children = Array.from(card.shadowRoot?.children ?? []).filter(
      (child) => child.tagName !== 'STYLE'
    );
    expect(children.map((child) => child.tagName)).toEqual(['HA-CARD']);
    expect(card.shadowRoot?.querySelector('ha-card .placeholder')?.textContent).toBe(
      'Season Wheel Card'
    );
  });

  test('renders without any style attribute', async () => {
    const hass = new HomeAssistantMock();
    const card = hass.addCard('custom:season-wheel-card', { entity: ENTITY });
    await card.updateComplete;
    expect(card.shadowRoot?.querySelector('[style]')).toBeNull();
  });

  test('setConfig throws a readable error when entity is missing', () => {
    const card = document.createElement('season-wheel-card');
    expect(() => card.setConfig({ type: 'custom:season-wheel-card' })).toThrow(
      "the option 'entity' is required"
    );
  });

  test('getCardSize returns a positive size suggestion', () => {
    expect(document.createElement('season-wheel-card').getCardSize()).toBeGreaterThan(0);
  });

  test('getGridOptions suggests full width and automatic height', () => {
    expect(document.createElement('season-wheel-card').getGridOptions()).toEqual({
      columns: 12,
      rows: 'auto',
      min_columns: 6,
    });
  });

  test('getConfigElement returns the editor element', () => {
    expect(SeasonWheelCard.getConfigElement()).toBeInstanceOf(SeasonWheelCardEditor);
  });

  test('getStubConfig returns an empty entity that setConfig accepts', () => {
    const stub = SeasonWheelCard.getStubConfig();
    expect(stub).toEqual({ entity: '' });
    expect(() => document.createElement('season-wheel-card').setConfig(stub)).not.toThrow();
  });
});
