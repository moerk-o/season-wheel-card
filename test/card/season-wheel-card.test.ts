import {
  CARD_ENTRY,
  REFRESH_INTERVAL_MS,
  SeasonWheelCard,
  colorOverrideCss,
  registerCustomCard,
  type CustomCardEntry,
} from '../../src/season-wheel-card';
import { SeasonWheelCardEditor } from '../../src/editor';
import type { HassEntityState, HomeAssistant } from '../../src/hass-types';
import { DEFAULT_COLORS } from '../../src/types';
import {
  HomeAssistantMock,
  addSolsticeHubCalendar,
  flushPromises,
  setEntityState,
  shadowChildren,
  type LovelaceCardElement,
} from '../helpers';

const ENTITY = 'sensor.four_seasons_astronomical_current_season';
const TYPE = 'custom:season-wheel-card';

/** The card with the parts of its API the tests call; `render` is protected in the class. */
type CardUnderTest = LovelaceCardElement & SeasonWheelCard & { render(): unknown };

async function renderCard(
  mock: HomeAssistantMock,
  config: Record<string, unknown> = {}
): Promise<CardUnderTest> {
  const card = mock.addCard(TYPE, { type: TYPE, entity: ENTITY, ...config }) as CardUnderTest;
  await card.updateComplete;
  return card;
}

function query(card: Element, selector: string): Element | null {
  return card.shadowRoot?.querySelector(selector) ?? null;
}

/** Season names as SolsticeHub's translations give them through formatEntityState. */
const DUTCH_NAMES: Record<string, string> = {
  spring: 'Lente',
  summer: 'Zomer',
  autumn: 'Herfst',
  winter: 'Winter',
};
const GERMAN_NAMES: Record<string, string> = {
  spring: 'Frühling',
  summer: 'Sommer',
  autumn: 'Herbst',
  winter: 'Winter',
};
const FRENCH_NAMES: Record<string, string> = {
  spring: 'Printemps',
  summer: 'Été',
  autumn: 'Automne',
  winter: 'Hiver',
};

function setLanguage(mock: HomeAssistantMock, language: string): void {
  mock.hass.language = language;
  mock.hass.locale = { language };
}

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

  test('registerCustomCard does not add the card a second time', () => {
    const target = { customCards: [{ ...CARD_ENTRY }] };
    registerCustomCard(target);
    expect(target.customCards).toEqual([CARD_ENTRY]);
  });

  test('loading the resource a second time neither throws nor adds a second entry', async () => {
    await jest.isolateModulesAsync(async () => {
      await expect(import('../../src/season-wheel-card')).resolves.toBeDefined();
    });
    expect(customElements.get('season-wheel-card')).toBe(SeasonWheelCard);
    expect(customElements.get('season-wheel-card-editor')).toBe(SeasonWheelCardEditor);
    expect(window.customCards?.filter((entry) => entry.type === 'season-wheel-card')).toHaveLength(
      1
    );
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

describe('card API', () => {
  test('setConfig throws a readable error when entity is missing', () => {
    const card = document.createElement('season-wheel-card');
    expect(() => card.setConfig({ type: TYPE })).toThrow("the option 'entity' is required");
  });

  test('getCardSize suggests 7 rows', () => {
    expect(document.createElement('season-wheel-card').getCardSize()).toBe(7);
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

  test('getStubConfig without hass returns an empty entity that setConfig accepts', () => {
    const stub = SeasonWheelCard.getStubConfig();
    expect(stub).toEqual({ entity: '' });
    expect(() => document.createElement('season-wheel-card').setConfig(stub)).not.toThrow();
  });
});

describe('getStubConfig with hass', () => {
  function stubMock(): HomeAssistantMock {
    const mock = new HomeAssistantMock();
    mock.addEntity('sensor.light', 'on');
    mock.addEntity('sensor.season', 'winter');
    mock.addEntity('sensor.solstice_a', 'autumn', { season_progress: 75.3 });
    mock.addEntity('sensor.solstice_b', 'spring', { season_progress: 1 });
    mock.addEntity('sensor.fake_progress', 'on', { season_progress: 10 });
    return mock;
  }

  test('prefers the first SolsticeHub season sensor of all states', () => {
    expect(SeasonWheelCard.getStubConfig(stubMock().hass)).toEqual({
      entity: 'sensor.solstice_a',
    });
  });

  test('looks at entities first, then entitiesFallback, then all states', () => {
    const { hass } = stubMock();
    expect(
      SeasonWheelCard.getStubConfig(
        hass,
        ['sensor.light', 'sensor.solstice_b'],
        ['sensor.solstice_a']
      )
    ).toEqual({ entity: 'sensor.solstice_b' });
    expect(SeasonWheelCard.getStubConfig(hass, ['sensor.missing'], ['sensor.solstice_b'])).toEqual({
      entity: 'sensor.solstice_b',
    });
  });

  test('without season_progress the first entity with a season state is taken', () => {
    const mock = new HomeAssistantMock();
    mock.addEntity('sensor.light', 'on');
    mock.addEntity('sensor.season', 'summer');
    mock.addEntity('sensor.season_2', 'winter');
    expect(SeasonWheelCard.getStubConfig(mock.hass, ['sensor.season_2'])).toEqual({
      entity: 'sensor.season_2',
    });
    expect(SeasonWheelCard.getStubConfig(mock.hass)).toEqual({ entity: 'sensor.season' });
  });

  test('prefers the SolsticeHub season sensor over other sensors with a season progress', () => {
    const mock = stubMock();
    mock.addEntity('sensor.calendar_current_season', 'autumn', { season_progress: 75.3 });
    mock.addRegistryEntry('sensor.calendar_current_season', {
      device_id: 'calendar',
      platform: 'solsticehub',
      translation_key: 'current_season',
    });
    mock.addRegistryEntry('sensor.solstice_a', { platform: 'solstice_season' });
    mock.addRegistryEntry('sensor.solstice_b', {
      device_id: 'other',
      platform: 'solsticehub',
      translation_key: 'spring_equinox',
    });
    expect(SeasonWheelCard.getStubConfig(mock.hass)).toEqual({
      entity: 'sensor.calendar_current_season',
    });
    expect(SeasonWheelCard.getStubConfig(mock.hass, ['sensor.solstice_a'])).toEqual({
      entity: 'sensor.calendar_current_season',
    });
  });

  test('without any season entity the entity stays empty', () => {
    const mock = new HomeAssistantMock();
    mock.addEntity('sensor.fake_progress', 'on', { season_progress: 10 });
    expect(SeasonWheelCard.getStubConfig(mock.hass, ['sensor.unknown'])).toEqual({ entity: '' });
  });

  test('is pure: hass is not changed', () => {
    const { hass } = stubMock();
    const before = JSON.stringify(hass.states);
    SeasonWheelCard.getStubConfig(hass, ['sensor.season']);
    expect(JSON.stringify(hass.states)).toBe(before);
  });
});

describe('rendering the wheel', () => {
  test('ha-card is the outermost element and holds the svg with the autumn classes', async () => {
    const mock = new HomeAssistantMock();
    addSolsticeHubCalendar(mock);
    const card = await renderCard(mock);

    expect(shadowChildren(card).map((child) => child.tagName)).toEqual(['HA-CARD']);
    const svg = query(card, 'ha-card > svg.wheel');
    expect(svg).not.toBeNull();
    expect(svg?.querySelector('.slice.current.autumn')).not.toBeNull();
    expect(svg?.querySelector('.slice.current.autumn')?.classList).toHaveLength(3);
    expect(svg?.querySelector('path.progress-track')).not.toBeNull();
    expect(svg?.querySelector('path.progress')).not.toBeNull();
    expect(svg?.querySelector('circle.progress-dot')).not.toBeNull();
    expect(svg?.querySelector('.slice.previous.summer')).not.toBeNull();
    expect(svg?.querySelector('.slice.next.winter')).not.toBeNull();
    expect(svg?.querySelector('.slice.hidden.spring')).not.toBeNull();
    expect(svg?.querySelector('.text.current .percent')?.textContent).toBe('75%');
  });

  test('the sentence is plain HTML after the svg, in english by default', async () => {
    const mock = new HomeAssistantMock();
    addSolsticeHubCalendar(mock);
    const card = await renderCard(mock);

    const sentence = query(card, 'ha-card > .sentence');
    expect(sentence?.tagName).toBe('DIV');
    expect(sentence?.previousElementSibling?.tagName.toLowerCase()).toBe('svg');
    expect(sentence?.textContent).toBe(
      'It is autumn, from 09/23/2026 to 12/21/2026. Next comes winter.'
    );
    expect(sentence?.querySelector('span.sentence-next')?.textContent).toBe('Next comes winter.');
  });

  test('the sentence follows the german HA language', async () => {
    const mock = new HomeAssistantMock();
    setLanguage(mock, 'de');
    addSolsticeHubCalendar(mock);
    const card = await renderCard(mock);

    const sentence = query(card, '.sentence');
    expect(sentence?.textContent).toBe(
      'Es ist Herbst, vom 23.09.2026 bis 21.12.2026. Danach kommt der Winter.'
    );
    expect(query(card, '.sentence-next')?.textContent).toBe('Danach kommt der Winter.');
    expect(query(card, '.text.current .name')?.textContent).toBe('Herbst');
  });

  test('the card follows the dutch HA language', async () => {
    const mock = new HomeAssistantMock();
    setLanguage(mock, 'nl');
    addSolsticeHubCalendar(mock);
    const card = await renderCard(mock);

    expect(query(card, '.sentence')?.textContent).toBe(
      'Het is herfst, van 23-09-2026 tot 21-12-2026. Daarna komt de winter.'
    );
    expect(query(card, '.sentence-next')?.textContent).toBe('Daarna komt de winter.');
    expect(query(card, '.text.current .name')?.textContent).toBe('Herfst');
    expect(query(card, 'svg.wheel')?.getAttribute('aria-label')).toBe(
      'Het is herfst, van 23-09-2026 tot 21-12-2026.'
    );
  });

  test.each([
    [
      'a dutch user keeps the dutch names from HA',
      'nl',
      DUTCH_NAMES,
      ['Herfst', 'Zomer', 'Winter'],
      'Het is herfst, van 23-09-2026 tot 21-12-2026. Daarna komt de winter.',
    ],
    [
      'a german user keeps the german names from HA',
      'de',
      GERMAN_NAMES,
      ['Herbst', 'Sommer', 'Winter'],
      'Es ist Herbst, vom 23.09.2026 bis 21.12.2026. Danach kommt der Winter.',
    ],
    [
      'a french user gets an entirely english card instead of french names',
      'fr',
      FRENCH_NAMES,
      ['Autumn', 'Summer', 'Winter'],
      'It is autumn, from 23/09/2026 to 21/12/2026. Next comes winter.',
    ],
  ])('%s', async (_label, language, names, wheelNames, sentence) => {
    const mock = new HomeAssistantMock();
    setLanguage(mock, language);
    mock.hass.formatEntityState = jest.fn(
      (stateObj: HassEntityState) => names[stateObj.state] ?? stateObj.state
    );
    addSolsticeHubCalendar(mock);
    const card = await renderCard(mock);

    expect(
      ['current', 'previous', 'next'].map((slot) => query(card, `.text.${slot} .name`)?.textContent)
    ).toEqual(wheelNames);
    expect(query(card, '.sentence')?.textContent).toBe(sentence);
    expect(query(card, 'svg.wheel')?.getAttribute('aria-label')).toBe(
      sentence.replace(/ [^.]+\.$/, '')
    );
  });

  test('without dates of the current season there is no sentence (konzept step 3)', async () => {
    const mock = new HomeAssistantMock();
    mock.addEntity(ENTITY, 'autumn', { season_progress: 50 });
    const card = await renderCard(mock);

    expect(query(card, 'svg.wheel .slice.current.autumn')).not.toBeNull();
    expect(query(card, '.text.current .start')).toBeNull();
    expect(query(card, '.sentence')).toBeNull();
  });

  test('show_sentence: false removes the sentence and keeps the wheel', async () => {
    const mock = new HomeAssistantMock();
    addSolsticeHubCalendar(mock);
    const card = await renderCard(mock, { show_sentence: false });

    expect(query(card, '.sentence')).toBeNull();
    expect(query(card, 'svg.wheel')).not.toBeNull();
  });

  test('show_percent and show_progress reach the wheel', async () => {
    const mock = new HomeAssistantMock();
    addSolsticeHubCalendar(mock);
    const card = await renderCard(mock, { show_percent: false, show_progress: false });

    expect(query(card, '.percent')).toBeNull();
    expect(query(card, '.progress')).toBeNull();
    expect(query(card, '.progress-track')).toBeNull();
    expect(query(card, '.progress-dot')).toBeNull();
    expect(query(card, '.slice.current.autumn')).not.toBeNull();
  });

  test('no element in the shadow root has a style attribute (appendix D, rule 6)', async () => {
    const mock = new HomeAssistantMock();
    addSolsticeHubCalendar(mock);
    const card = await renderCard(mock, { colors: { winter: '#74b9ff' } });

    expect(query(card, 'svg.wheel')).not.toBeNull();
    expect(query(card, '[style]')).toBeNull();
  });
});

describe('colour option', () => {
  test('default colours add no stylesheet', async () => {
    const mock = new HomeAssistantMock();
    addSolsticeHubCalendar(mock);
    const card = await renderCard(mock, { colors: { ...DEFAULT_COLORS } });

    expect(query(card, 'ha-card style')).toBeNull();
  });

  test('only the differing colours are written into a stylesheet inside ha-card', async () => {
    const mock = new HomeAssistantMock();
    addSolsticeHubCalendar(mock);
    const card = await renderCard(mock, {
      colors: { spring: DEFAULT_COLORS.spring, winter: '#74b9ff', autumn: ' orange ' },
    });

    const style = query(card, 'ha-card > style');
    expect(style?.textContent).toBe(
      ':where(ha-card) { --season-wheel-color-autumn: orange; --season-wheel-color-winter: #74b9ff; }'
    );
    expect(style?.nextElementSibling?.tagName.toLowerCase()).toBe('svg');
  });

  test.each([
    ['a semicolon', 'red; background: url(x)'],
    ['a closing brace', 'red } ha-card { display: none'],
    ['an opening brace', 'red { x'],
    ['only whitespace', '   '],
    ['!important', 'red !important'],
  ])('a colour with %s is dropped', async (_label, value) => {
    const mock = new HomeAssistantMock();
    addSolsticeHubCalendar(mock);
    const card = await renderCard(mock, { colors: { summer: value, spring: 'lime' } });

    expect(query(card, 'ha-card > style')?.textContent).toBe(
      ':where(ha-card) { --season-wheel-color-spring: lime; }'
    );
  });

  test('with CSS.supports a colour must be a valid colour value', () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'CSS');
    expect(original).toBeUndefined();
    const supports = jest.fn(
      (_property: string, value: string) => !value.includes('!important') && value !== 'rgb(1,2,3'
    );
    Object.defineProperty(globalThis, 'CSS', { value: { supports }, configurable: true });
    try {
      expect(
        colorOverrideCss({
          ...DEFAULT_COLORS,
          spring: 'red !important',
          summer: 'rgb(1,2,3',
          winter: 'var(--my-winter)',
        })
      ).toBe(':where(ha-card) { --season-wheel-color-winter: var(--my-winter); }');
      expect(supports).toHaveBeenCalledWith('color', 'red !important');
      expect(supports).toHaveBeenCalledWith('color', 'rgb(1,2,3');
      expect(supports).toHaveBeenCalledWith('color', 'var(--my-winter)');
    } finally {
      delete (globalThis as { CSS?: unknown }).CSS;
    }
  });

  test('colorOverrideCss is empty when every colour is dropped or default', () => {
    expect(colorOverrideCss({ ...DEFAULT_COLORS, autumn: 'x;y' })).toBe('');
  });
});

describe('warnings', () => {
  test('without hass the card renders an empty ha-card', async () => {
    const card = document.createElement('season-wheel-card');
    card.setConfig({ type: TYPE, entity: ENTITY });
    document.body.appendChild(card);
    await card.updateComplete;

    expect(shadowChildren(card).map((child) => child.tagName)).toEqual(['HA-CARD']);
    expect(query(card, 'ha-card')?.childElementCount).toBe(0);
  });

  test('without config the card renders an empty ha-card', async () => {
    const { hass } = new HomeAssistantMock();
    const card = document.createElement('season-wheel-card');
    card.hass = hass;
    document.body.appendChild(card);
    await card.updateComplete;

    expect(query(card, 'ha-card')?.childElementCount).toBe(0);
  });

  test.each([
    [
      'a missing entity',
      undefined,
      'ui.panel.lovelace.warning.entity_not_found',
      'Entity not available: sensor.four_seasons_astronomical_current_season',
    ],
    [
      'an unavailable entity',
      'unavailable',
      'ui.panel.lovelace.warning.entity_unavailable',
      'sensor.four_seasons_astronomical_current_season is currently unavailable',
    ],
    [
      'an unknown entity state',
      'unknown',
      'ui.panel.lovelace.warning.entity_unavailable',
      'sensor.four_seasons_astronomical_current_season is currently unavailable',
    ],
  ])('%s shows the HA warning text', async (_label, state, key, fallback) => {
    const mock = new HomeAssistantMock();
    if (state !== undefined) {
      mock.addEntity(ENTITY, state);
    }
    const localize = jest.fn((k: string, values: { entity: string }) => `HA ${k} ${values.entity}`);
    mock.hass.localize = localize as HomeAssistant['localize'];
    const card = await renderCard(mock);

    const alert = query(card, 'ha-card > ha-alert.warning');
    expect(alert?.getAttribute('alert-type')).toBe('warning');
    expect(alert?.textContent).toBe(`HA ${key} ${ENTITY}`);
    expect(localize).toHaveBeenCalledWith(key, { entity: ENTITY });
    expect(query(card, 'svg')).toBeNull();

    mock.hass = { ...mock.hass, localize: undefined };
    card.hass = mock.hass;
    await card.updateComplete;
    expect(query(card, 'ha-alert')?.textContent).toBe(fallback);
  });

  test('an empty localize result falls back to the card text in german', async () => {
    const mock = new HomeAssistantMock();
    setLanguage(mock, 'de');
    mock.addEntity(ENTITY, 'unavailable');
    mock.hass.localize = jest.fn(() => '');
    const card = await renderCard(mock);

    expect(query(card, 'ha-alert')?.textContent).toBe(`${ENTITY} ist zurzeit nicht verfügbar`);
  });

  test.each([
    [undefined, `Entiteit niet beschikbaar: ${ENTITY}`],
    ['unavailable', `${ENTITY} is momenteel niet beschikbaar`],
  ])('without localize the state %s shows the dutch card text', async (state, text) => {
    const mock = new HomeAssistantMock();
    setLanguage(mock, 'nl');
    if (state !== undefined) {
      mock.addEntity(ENTITY, state);
    }
    mock.hass.localize = undefined;
    const card = await renderCard(mock);

    expect(query(card, 'ha-alert.warning')?.textContent).toBe(text);
  });

  test.each([
    ['de', 'Bitte eine Entität mit der aktuellen Jahreszeit auswählen.'],
    ['en', 'Select an entity that holds the current season.'],
    ['nl', 'Kies een entiteit met het huidige seizoen.'],
  ])('the empty stub entity shows a hint in %s instead of a warning', async (language, text) => {
    const mock = new HomeAssistantMock();
    setLanguage(mock, language);
    const card = await renderCard(mock, { entity: '' });

    const hint = query(card, 'ha-card > ha-alert.hint');
    expect(hint?.getAttribute('alert-type')).toBe('info');
    expect(hint?.textContent).toBe(text);
    expect(query(card, '.warning')).toBeNull();
    expect(mock.hass.localize).not.toHaveBeenCalled();
  });

  test.each([
    [
      'en',
      'sensor.four_seasons_astronomical_current_season has no season state (spring, summer, autumn, winter)',
    ],
    [
      'de',
      'sensor.four_seasons_astronomical_current_season hat keinen Jahreszeiten-Zustand (spring, summer, autumn, winter)',
    ],
    [
      'nl',
      'sensor.four_seasons_astronomical_current_season heeft geen seizoenstoestand (spring, summer, autumn, winter)',
    ],
  ])(
    'an invalid state shows the card text in %s, with or without localize',
    async (language, text) => {
      const mock = new HomeAssistantMock();
      setLanguage(mock, language);
      mock.addEntity(ENTITY, 'monsoon');
      const card = await renderCard(mock);
      expect(query(card, 'ha-alert.warning')?.textContent).toBe(text);
      expect(mock.hass.localize).not.toHaveBeenCalled();

      card.hass = { ...mock.hass, localize: undefined };
      await card.updateComplete;
      expect(query(card, 'ha-alert.warning')?.textContent).toBe(text);
    }
  );
});

describe('updates only when an involved entity changed', () => {
  const OVERRIDES = {
    progress: { entity: 'sensor.progress' },
    seasons: {
      spring: { next_start: { entity: 'sensor.spring_start' } },
      summer: { last_start: { entity: 'sensor.summer_last', attribute: 'start' } },
    },
  };

  async function setup(config: Record<string, unknown> = {}): Promise<{
    mock: HomeAssistantMock;
    card: CardUnderTest;
    render: jest.SpyInstance;
  }> {
    const mock = new HomeAssistantMock();
    addSolsticeHubCalendar(mock);
    mock.addEntity('sensor.unrelated', 'on');
    mock.addEntity('sensor.progress', '10');
    mock.addEntity('sensor.spring_start', '2027-03-20');
    mock.addEntity('sensor.summer_last', 'x', { start: '2026-06-21' });
    const card = await renderCard(mock, config);
    const render = jest.spyOn(card, 'render');
    return { mock, card, render };
  }

  test('a change of an uninvolved entity does not re-render', async () => {
    const { mock, card, render } = await setup(OVERRIDES);
    setEntityState(mock, 'sensor.unrelated', 'off');
    await card.updateComplete;
    expect(render).not.toHaveBeenCalled();
  });

  test('a new hass object without any change does not re-render', async () => {
    const { mock, card, render } = await setup();
    card.hass = { ...mock.hass };
    await card.updateComplete;
    expect(render).not.toHaveBeenCalled();
  });

  test('a change of the season entity re-renders the wheel', async () => {
    const { mock, card, render } = await setup();
    setEntityState(mock, ENTITY, 'winter');
    await card.updateComplete;
    expect(render).toHaveBeenCalledTimes(1);
    expect(query(card, '.slice.current.winter')).not.toBeNull();
  });

  test('a change of a discovered SolsticeHub date sensor re-renders', async () => {
    const { mock, card, render } = await setup();
    setEntityState(
      mock,
      'sensor.four_seasons_astronomical_winter_solstice',
      '2026-12-22T00:00:00Z'
    );
    await card.updateComplete;
    expect(render).toHaveBeenCalledTimes(1);
  });

  test.each([
    ['the progress source', 'sensor.progress', '20'],
    ['a next_start source', 'sensor.spring_start', '2027-03-21'],
    ['a last_start source', 'sensor.summer_last', 'y'],
  ])('a change of %s from the YAML options re-renders', async (_label, entityId, state) => {
    const { mock, card, render } = await setup(OVERRIDES);
    setEntityState(mock, entityId, state);
    await card.updateComplete;
    expect(render).toHaveBeenCalledTimes(1);
  });

  test.each([
    ['language', (hass: HomeAssistant): HomeAssistant => ({ ...hass, language: 'de' })],
    ['locale', (hass: HomeAssistant): HomeAssistant => ({ ...hass, locale: { language: 'en' } })],
    [
      'entities',
      (hass: HomeAssistant): HomeAssistant => ({ ...hass, entities: { ...hass.entities } }),
    ],
    [
      'localize',
      (hass: HomeAssistant): HomeAssistant => ({ ...hass, localize: (key: string) => key }),
    ],
    [
      'formatEntityState',
      (hass: HomeAssistant): HomeAssistant => ({ ...hass, formatEntityState: () => 'Herbst' }),
    ],
  ])('a new %s re-renders', async (_label, change) => {
    const { mock, card, render } = await setup();
    card.hass = change(mock.hass);
    await card.updateComplete;
    expect(render).toHaveBeenCalledTimes(1);
  });

  test('a new config re-renders', async () => {
    const { card, render } = await setup();
    card.setConfig({ type: TYPE, entity: ENTITY, show_sentence: false });
    await card.updateComplete;
    expect(render).toHaveBeenCalledTimes(1);
    expect(query(card, '.sentence')).toBeNull();
  });

  test('the first hass after a render without hass renders', async () => {
    const mock = new HomeAssistantMock();
    addSolsticeHubCalendar(mock);
    const card = document.createElement('season-wheel-card');
    card.setConfig({ type: TYPE, entity: ENTITY });
    document.body.appendChild(card);
    await card.updateComplete;
    expect(query(card, 'svg')).toBeNull();

    card.hass = mock.hass;
    await card.updateComplete;
    expect(query(card, 'svg.wheel')).not.toBeNull();

    card.hass = undefined;
    await card.updateComplete;
    expect(query(card, 'ha-card')?.childElementCount).toBe(0);
  });

  test('a hass change without config renders', async () => {
    const mock = new HomeAssistantMock();
    const card = document.createElement('season-wheel-card') as CardUnderTest;
    card.hass = mock.hass;
    document.body.appendChild(card);
    await card.updateComplete;
    const render = jest.spyOn(card, 'render');

    card.hass = { ...mock.hass };
    await card.updateComplete;
    expect(render).toHaveBeenCalledTimes(1);
  });
});

describe('hourly refresh', () => {
  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['queueMicrotask', 'nextTick'] });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('requests an update every 60 minutes while connected and stops when disconnected', async () => {
    const mock = new HomeAssistantMock();
    addSolsticeHubCalendar(mock);
    const card = await renderCard(mock);
    const requestUpdate = jest.spyOn(card, 'requestUpdate');

    expect(REFRESH_INTERVAL_MS).toBe(60 * 60 * 1000);
    jest.advanceTimersByTime(REFRESH_INTERVAL_MS - 1);
    expect(requestUpdate).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(requestUpdate).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(REFRESH_INTERVAL_MS);
    expect(requestUpdate).toHaveBeenCalledTimes(2);

    card.remove();
    jest.advanceTimersByTime(3 * REFRESH_INTERVAL_MS);
    expect(requestUpdate).toHaveBeenCalledTimes(2);
  });

  test('the refresh re-renders, so progress computed from the dates moves on', async () => {
    jest.setSystemTime(new Date('2026-11-07T12:00:00Z'));
    const mock = new HomeAssistantMock();
    addSolsticeHubCalendar(mock, { progress: undefined });
    const card = await renderCard(mock);
    const before = query(card, '.percent')?.textContent;

    jest.setSystemTime(new Date('2026-12-07T12:00:00Z'));
    jest.advanceTimersByTime(REFRESH_INTERVAL_MS);
    await card.updateComplete;
    expect(query(card, '.percent')?.textContent).not.toBe(before);
  });
});

/** Stands in for card-mod 3, which offers applyToElement as a static method of its element. */
class FakeCardMod extends HTMLElement {
  static applyToElement?: jest.Mock = jest.fn();
}

describe('card-mod', () => {
  const CARD_MOD = { style: 'ha-card { background: none; }' };

  beforeEach(() => {
    FakeCardMod.applyToElement = jest.fn();
  });

  test('waits for card-mod and applies the raw config once', async () => {
    const mock = new HomeAssistantMock();
    addSolsticeHubCalendar(mock);
    const config = { type: TYPE, entity: ENTITY, card_mod: CARD_MOD };
    const card = mock.addCard(TYPE, config);
    await card.updateComplete;
    // The card's own content is complete before card-mod is there (appendix D, rule 2).
    expect(query(card, 'svg.wheel')).not.toBeNull();
    expect(customElements.get('card-mod')).toBeUndefined();

    customElements.define('card-mod', FakeCardMod);
    await flushPromises();
    expect(FakeCardMod.applyToElement).toHaveBeenCalledTimes(1);
    expect(FakeCardMod.applyToElement).toHaveBeenCalledWith(
      card,
      'card',
      CARD_MOD,
      { config },
      true,
      'type-custom-season-wheel-card'
    );
    const [, , , variables] = FakeCardMod.applyToElement?.mock.calls[0] as unknown[];
    expect((variables as { config: unknown }).config).toBe(config);

    setEntityState(mock, ENTITY, 'winter');
    card.setConfig({ ...config, show_sentence: false });
    await card.updateComplete;
    card.remove();
    document.body.appendChild(card);
    await flushPromises();
    expect(FakeCardMod.applyToElement).toHaveBeenCalledTimes(1);
  });

  test('a card removed while card-mod loads is skipped, and handled when it is attached again', async () => {
    const mock = new HomeAssistantMock();
    addSolsticeHubCalendar(mock);
    const card = document.createElement('season-wheel-card') as CardUnderTest & {
      firstUpdated(): void;
    };
    card.setConfig({ type: TYPE, entity: ENTITY, card_mod: CARD_MOD });
    card.hass = mock.hass;
    // card-mod is already defined, so its promise settles right after firstUpdated; detaching the
    // card inside firstUpdated puts the removal before that.
    const firstUpdated = card.firstUpdated.bind(card);
    card.firstUpdated = (): void => {
      firstUpdated();
      card.remove();
    };
    document.body.appendChild(card);
    await card.updateComplete;
    await flushPromises();
    expect(card.isConnected).toBe(false);
    expect(FakeCardMod.applyToElement).not.toHaveBeenCalled();

    document.body.appendChild(card);
    await flushPromises();
    expect(FakeCardMod.applyToElement).toHaveBeenCalledTimes(1);
    expect(FakeCardMod.applyToElement).toHaveBeenCalledWith(
      card,
      expect.anything(),
      CARD_MOD,
      expect.anything(),
      true,
      expect.any(String)
    );
  });

  test('a config without card_mod does not call card-mod', async () => {
    const mock = new HomeAssistantMock();
    addSolsticeHubCalendar(mock);
    const card = await renderCard(mock);
    await flushPromises();
    expect(card).toBeDefined();
    expect(FakeCardMod.applyToElement).not.toHaveBeenCalled();
  });

  test('a card-mod element without applyToElement is ignored', async () => {
    FakeCardMod.applyToElement = undefined;
    const mock = new HomeAssistantMock();
    addSolsticeHubCalendar(mock);
    const card = await renderCard(mock, { card_mod: CARD_MOD });
    await flushPromises();
    expect(query(card, 'svg.wheel')).not.toBeNull();
  });
});
