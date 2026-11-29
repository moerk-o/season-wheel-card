import { buildSentence, buildViewModel, hasCurrentPeriod } from '../../src/i18n/view-model';
import type { DatedWheelData } from '../../src/i18n/view-model';
import { SEASON_ORDER, type SeasonId, type WheelData } from '../../src/types';
import { HomeAssistantMock, makeAutumnWheelData, makeConfig } from '../helpers';

const NBSP = '\u00a0';

/** buildSentence only takes data with a known current period; the fixtures always have one. */
function dated(data: WheelData): DatedWheelData {
  if (!hasCurrentPeriod(data)) {
    throw new Error('fixture without a current period');
  }
  return data;
}

// The fixture keeps the winter solstice and the spring equinox as instants (20:49 and 20:24 UTC),
// which fall on 22.12. and 21.03. east of UTC+3. The mockup strings need the European calendar days.
function onMockupDays(data: WheelData): WheelData {
  return {
    ...data,
    current: { ...data.current, end: new Date(2026, 11, 21) },
    next: { ...data.next, start: new Date(2026, 11, 21), end: new Date(2027, 2, 20) },
  };
}

function localDay(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
}

/** The autumn fixture as delivered when HA has no translated names: the card's own words apply. */
function withoutNames(data: WheelData): WheelData {
  return {
    current: { ...data.current, name: '' },
    previous: { ...data.previous, name: '' },
    next: { ...data.next, name: '' },
    hidden: { ...data.hidden, name: '' },
    progress: data.progress,
  };
}

function hassIn(language: string): HomeAssistantMock['hass'] {
  return new HomeAssistantMock(language).hass;
}

type Names = Record<SeasonId, string>;

/** Names as Home Assistant's formatEntityState delivers them in the user's language. */
const FRENCH_HA_NAMES: Names = {
  spring: 'Printemps',
  summer: 'Été',
  autumn: 'Automne',
  winter: 'Hiver',
};

// Marked, so the tests can tell HA's names from the card's own (equal) Dutch words.
const DUTCH_HA_NAMES: Names = {
  spring: 'Lente (HA)',
  summer: 'Zomer (HA)',
  autumn: 'Herfst (HA)',
  winter: 'Winter (HA)',
};

function withNames(data: WheelData, names: Names): WheelData {
  const named = (slot: WheelData['current']): WheelData['current'] => ({
    ...slot,
    name: names[slot.id],
  });
  return {
    current: named(data.current),
    previous: named(data.previous),
    next: named(data.next),
    hidden: named(data.hidden),
    progress: data.progress,
  };
}

describe('buildViewModel', () => {
  test('autumn in german gives the strings of the mockup', () => {
    const viewModel = buildViewModel(
      withoutNames(onMockupDays(makeAutumnWheelData())),
      makeConfig(),
      hassIn('de')
    );
    expect(viewModel).toEqual({
      current: {
        id: 'autumn',
        icon: 'mdi:leaf',
        name: 'Herbst',
        percent: `75${NBSP}%`,
        start: '23.09.2026',
        until: 'bis',
        end: '21.12.2026',
      },
      previous: {
        id: 'summer',
        icon: 'mdi:white-balance-sunny',
        name: 'Sommer',
        range: '21.06. bis 23.09.',
      },
      next: { id: 'winter', icon: 'mdi:snowflake', name: 'Winter', range: '21.12. bis 20.03.' },
      hidden: { id: 'spring' },
      progress: 0.753,
      label: 'Es ist Herbst, vom 23.09.2026 bis 21.12.2026.',
      showProgress: true,
      showPercent: true,
    });
  });

  test('autumn in english uses the english words and formats', () => {
    const viewModel = buildViewModel(
      withoutNames(onMockupDays(makeAutumnWheelData())),
      makeConfig(),
      hassIn('en')
    );
    expect(viewModel.current).toEqual({
      id: 'autumn',
      icon: 'mdi:leaf',
      name: 'Autumn',
      percent: '75%',
      start: '09/23/2026',
      until: 'until',
      end: '12/21/2026',
    });
    expect(viewModel.previous.range).toBe('06/21 to 09/23');
    expect(viewModel.next.range).toBe('12/21 to 03/20');
    expect(viewModel.label).toBe('It is autumn, from 09/23/2026 to 12/21/2026.');
  });

  test('autumn in dutch uses the dutch words and formats', () => {
    const viewModel = buildViewModel(
      withoutNames(onMockupDays(makeAutumnWheelData())),
      makeConfig(),
      hassIn('nl')
    );
    expect(viewModel).toEqual({
      current: {
        id: 'autumn',
        icon: 'mdi:leaf',
        name: 'Herfst',
        percent: '75%',
        start: '23-09-2026',
        until: 'tot',
        end: '21-12-2026',
      },
      previous: {
        id: 'summer',
        icon: 'mdi:white-balance-sunny',
        name: 'Zomer',
        range: '21-06 tot 23-09',
      },
      next: { id: 'winter', icon: 'mdi:snowflake', name: 'Winter', range: '21-12 tot 20-03' },
      hidden: { id: 'spring' },
      progress: 0.753,
      label: 'Het is herfst, van 23-09-2026 tot 21-12-2026.',
      showProgress: true,
      showPercent: true,
    });
  });

  test('names provided by HA win over the card words', () => {
    const data = makeAutumnWheelData();
    data.current.name = 'Herbst (astronomisch)';
    const viewModel = buildViewModel(data, makeConfig(), hassIn('de'));
    expect(viewModel.current.name).toBe('Herbst (astronomisch)');
    expect(viewModel.previous.name).toBe('Summer');
    expect(viewModel.next.name).toBe('Winter');
  });

  test('a dutch user gets the dutch names from HA', () => {
    const data = withNames(onMockupDays(makeAutumnWheelData()), DUTCH_HA_NAMES);
    const viewModel = buildViewModel(data, makeConfig(), hassIn('nl-BE'));
    expect(viewModel.current.name).toBe('Herfst (HA)');
    expect(viewModel.previous.name).toBe('Zomer (HA)');
    expect(viewModel.next.name).toBe('Winter (HA)');
    // Dates follow the user's language with its region: Belgian Dutch writes 23/09/2026.
    expect(viewModel.label).toBe('Het is herfst, van 23/09/2026 tot 21/12/2026.');
  });

  test.each(['fr', 'fr-CA', 'pt-BR', 'it'])(
    'a user of the unsupported language "%s" gets an entirely english card',
    (language) => {
      const data = withNames(onMockupDays(makeAutumnWheelData()), FRENCH_HA_NAMES);
      const viewModel = buildViewModel(data, makeConfig(), hassIn(language));
      expect(viewModel.current.name).toBe('Autumn');
      expect(viewModel.previous.name).toBe('Summer');
      expect(viewModel.next.name).toBe('Winter');
      expect(viewModel.current.until).toBe('until');
      expect(viewModel.label).toMatch(/^It is autumn, from \S+ to \S+\.$/);
    }
  );

  test('a french user without dates gets the english name in the label', () => {
    const data = withNames(makeAutumnWheelData(), FRENCH_HA_NAMES);
    delete data.current.end;
    expect(buildViewModel(data, makeConfig(), hassIn('fr')).label).toBe(`Autumn, 75${NBSP}%`);
  });

  test('an english user with a region gets the names from HA', () => {
    const data = makeAutumnWheelData();
    data.current.name = 'Fall';
    expect(buildViewModel(data, makeConfig(), hassIn('en-US')).current.name).toBe('Fall');
  });

  test('empty names fall back per slot to the card words', () => {
    const data = makeAutumnWheelData();
    data.previous.name = '';
    const viewModel = buildViewModel(data, makeConfig(), hassIn('de'));
    expect(viewModel.previous.name).toBe('Sommer');
    expect(viewModel.current.name).toBe('Autumn');
  });

  test('the hidden season carries only its id', () => {
    const viewModel = buildViewModel(makeAutumnWheelData(), makeConfig(), hassIn('de'));
    expect(viewModel.hidden).toEqual({ id: 'spring' });
  });

  test.each(['start', 'end', 'both'] as const)(
    'current without %s date has neither date but keeps "bis"',
    (missing) => {
      const data = makeAutumnWheelData();
      if (missing !== 'end') delete data.current.start;
      if (missing !== 'start') delete data.current.end;
      const viewModel = buildViewModel(data, makeConfig(), hassIn('de'));
      expect(viewModel.current.start).toBeUndefined();
      expect(viewModel.current.end).toBeUndefined();
      expect(viewModel.current.until).toBe('bis');
      expect(viewModel.previous.range).toBe('21.06. bis 23.09.');
    }
  );

  test.each(['start', 'end', 'both'] as const)(
    'neighbours without %s date have no range',
    (missing) => {
      const data = makeAutumnWheelData();
      for (const slot of [data.previous, data.next]) {
        if (missing !== 'end') delete slot.start;
        if (missing !== 'start') delete slot.end;
      }
      const viewModel = buildViewModel(data, makeConfig(), hassIn('de'));
      expect(viewModel.previous.range).toBeUndefined();
      expect(viewModel.next.range).toBeUndefined();
      expect(viewModel.current.start).toBe('23.09.2026');
    }
  );

  test('only the neighbour with both dates gets a range', () => {
    const data = makeAutumnWheelData();
    delete data.next.end;
    const viewModel = buildViewModel(data, makeConfig(), hassIn('de'));
    expect(viewModel.previous.range).toBe('21.06. bis 23.09.');
    expect(viewModel.next.range).toBeUndefined();
  });

  test('no dates anywhere leaves every date text undefined', () => {
    const data = makeAutumnWheelData();
    for (const slot of [data.current, data.previous, data.next]) {
      delete slot.start;
      delete slot.end;
    }
    const viewModel = buildViewModel(data, makeConfig(), hassIn('en'));
    expect(viewModel.current).toEqual({
      id: 'autumn',
      icon: 'mdi:leaf',
      name: 'Autumn',
      percent: '75%',
      start: undefined,
      until: 'until',
      end: undefined,
    });
    expect(viewModel.previous.range).toBeUndefined();
    expect(viewModel.next.range).toBeUndefined();
  });

  test('missing progress gives neither percent nor progress', () => {
    const data = makeAutumnWheelData();
    delete data.progress;
    const viewModel = buildViewModel(data, makeConfig(), hassIn('de'));
    expect(viewModel.current.percent).toBeUndefined();
    expect(viewModel.progress).toBeUndefined();
  });

  test('progress 0 is a value, not a missing progress', () => {
    const data = makeAutumnWheelData();
    data.progress = 0;
    const viewModel = buildViewModel(data, makeConfig(), hassIn('de'));
    expect(viewModel.current.percent).toBe(`0${NBSP}%`);
    expect(viewModel.progress).toBe(0);
  });

  test('progress 99.6 rounds to 100 % in the text but keeps the exact fraction', () => {
    const data = makeAutumnWheelData();
    data.progress = 99.6;
    const viewModel = buildViewModel(data, makeConfig(), hassIn('en'));
    expect(viewModel.current.percent).toBe('100%');
    expect(viewModel.progress).toBeCloseTo(0.996);
  });

  test.each([
    [false, false],
    [false, true],
    [true, false],
  ])('show_progress %s and show_percent %s pass through unchanged', (showProgress, showPercent) => {
    const config = makeConfig({ show_progress: showProgress, show_percent: showPercent });
    const viewModel = buildViewModel(makeAutumnWheelData(), config, hassIn('de'));
    expect(viewModel.showProgress).toBe(showProgress);
    expect(viewModel.showPercent).toBe(showPercent);
    // The renderer applies the switches; the texts stay available.
    expect(viewModel.current.percent).toBe(`75${NBSP}%`);
    expect(viewModel.progress).toBe(0.753);
  });

  test('a timestamp is shown on its local calendar day', () => {
    const data = makeAutumnWheelData();
    const viewModel = buildViewModel(data, makeConfig(), hassIn('de'));
    expect(viewModel.current.end).toBe(localDay(data.current.end as Date));
    expect(viewModel.next.range).toBe(
      `${localDay(data.next.start as Date).slice(0, 6)} bis ${localDay(data.next.end as Date).slice(0, 6)}`
    );
  });

  test('honours the HA date format', () => {
    const { hass } = new HomeAssistantMock('de');
    hass.locale = { language: 'de', date_format: 'YMD' };
    const viewModel = buildViewModel(makeAutumnWheelData(), makeConfig(), hass);
    expect(viewModel.current.start).toBe('2026.09.23');
    expect(viewModel.previous.range).toBe('06.21. bis 09.23.');
  });
});

describe('buildViewModel: accessible label', () => {
  test('with both dates the label is the main sentence', () => {
    const data = onMockupDays(makeAutumnWheelData());
    const viewModel = buildViewModel(data, makeConfig(), hassIn('en'));
    expect(viewModel.label).toBe('It is autumn, from 09/23/2026 to 12/21/2026.');
    expect(viewModel.label).toBe(buildSentence(dated(data), hassIn('en')).main);
  });

  test.each([
    ['de', true, `Herbst, 75${NBSP}%`],
    ['en', true, 'Autumn, 75%'],
    ['de', false, 'Herbst'],
  ] as const)(
    'without dates in %s (progress %p) the label is "%s"',
    (language, withProgress, label) => {
      const data = withoutNames(makeAutumnWheelData());
      delete data.current.end;
      if (!withProgress) delete data.progress;
      expect(buildViewModel(data, makeConfig(), hassIn(language)).label).toBe(label);
    }
  );

  test('the label keeps the percent even when show_percent is off', () => {
    const data = withoutNames(makeAutumnWheelData());
    delete data.current.start;
    const viewModel = buildViewModel(data, makeConfig({ show_percent: false }), hassIn('en'));
    expect(viewModel.label).toBe('Autumn, 75%');
  });
});

describe('buildSentence', () => {
  test('german sentence with dates matches the mockup', () => {
    expect(
      buildSentence(dated(withoutNames(onMockupDays(makeAutumnWheelData()))), hassIn('de'))
    ).toEqual({
      main: 'Es ist Herbst, vom 23.09.2026 bis 21.12.2026.',
      next: 'Danach kommt der Winter.',
    });
  });

  test('english sentence with dates keeps the season in lower case', () => {
    expect(buildSentence(dated(onMockupDays(makeAutumnWheelData())), hassIn('en'))).toEqual({
      main: 'It is autumn, from 09/23/2026 to 12/21/2026.',
      next: 'Next comes winter.',
    });
  });

  test('dutch sentence with dates', () => {
    expect(buildSentence(dated(onMockupDays(makeAutumnWheelData())), hassIn('nl'))).toEqual({
      main: 'Het is herfst, van 23-09-2026 tot 21-12-2026.',
      next: 'Daarna komt de winter.',
    });
  });

  test('the sentence is a whole translation and uses no name from HA', () => {
    const data = onMockupDays(makeAutumnWheelData());
    data.current.name = 'Herbstzeit';
    data.next.name = 'Winterzeit';
    expect(buildSentence(dated(data), hassIn('de'))).toEqual({
      main: 'Es ist Herbst, vom 23.09.2026 bis 21.12.2026.',
      next: 'Danach kommt der Winter.',
    });
  });

  test('a french user with french HA names gets the english sentence', () => {
    const data = withNames(onMockupDays(makeAutumnWheelData()), FRENCH_HA_NAMES);
    expect(buildSentence(dated(data), hassIn('fr'))).toEqual({
      main: 'It is autumn, from 23/09/2026 to 21/12/2026.',
      next: 'Next comes winter.',
    });
  });

  test.each([['start'], ['end'], ['both']] as const)(
    'without %s date the current season has no period, so there is no sentence',
    (missing) => {
      const data = makeAutumnWheelData();
      if (missing !== 'end') delete data.current.start;
      if (missing !== 'start') delete data.current.end;
      expect(hasCurrentPeriod(data)).toBe(false);
    }
  );

  test('with both dates the current season has a period', () => {
    expect(hasCurrentPeriod(makeAutumnWheelData())).toBe(true);
  });

  const CURRENT: Record<'de' | 'en' | 'nl', Record<SeasonId, string>> = {
    de: {
      spring: 'Es ist Frühling, vom 23.09.2026 bis 21.12.2026.',
      summer: 'Es ist Sommer, vom 23.09.2026 bis 21.12.2026.',
      autumn: 'Es ist Herbst, vom 23.09.2026 bis 21.12.2026.',
      winter: 'Es ist Winter, vom 23.09.2026 bis 21.12.2026.',
    },
    en: {
      spring: 'It is spring, from 09/23/2026 to 12/21/2026.',
      summer: 'It is summer, from 09/23/2026 to 12/21/2026.',
      autumn: 'It is autumn, from 09/23/2026 to 12/21/2026.',
      winter: 'It is winter, from 09/23/2026 to 12/21/2026.',
    },
    nl: {
      spring: 'Het is lente, van 23-09-2026 tot 21-12-2026.',
      summer: 'Het is zomer, van 23-09-2026 tot 21-12-2026.',
      autumn: 'Het is herfst, van 23-09-2026 tot 21-12-2026.',
      winter: 'Het is winter, van 23-09-2026 tot 21-12-2026.',
    },
  };

  test.each(
    (['de', 'en', 'nl'] as const).flatMap((language) =>
      SEASON_ORDER.map((id) => [language, id] as const)
    )
  )('in %s the main sentence for %s is the whole sentence of that season', (language, id) => {
    const data = onMockupDays(makeAutumnWheelData());
    data.current = { ...data.current, id, name: 'ignored HA name' };
    expect(buildSentence(dated(data), hassIn(language)).main).toBe(CURRENT[language][id]);
    expect(buildViewModel(data, makeConfig(), hassIn(language)).label).toBe(CURRENT[language][id]);
  });

  const NEXT: Record<'de' | 'en' | 'nl', Record<SeasonId, string>> = {
    de: {
      spring: 'Danach kommt der Frühling.',
      summer: 'Danach kommt der Sommer.',
      autumn: 'Danach kommt der Herbst.',
      winter: 'Danach kommt der Winter.',
    },
    en: {
      spring: 'Next comes spring.',
      summer: 'Next comes summer.',
      autumn: 'Next comes autumn.',
      winter: 'Next comes winter.',
    },
    nl: {
      spring: 'Daarna komt de lente.',
      summer: 'Daarna komt de zomer.',
      autumn: 'Daarna komt de herfst.',
      winter: 'Daarna komt de winter.',
    },
  };

  test.each(
    (['de', 'en', 'nl'] as const).flatMap((language) =>
      SEASON_ORDER.map((id) => [language, id] as const)
    )
  )('in %s the next sentence for %s uses the full phrase', (language, id) => {
    const data = makeAutumnWheelData();
    data.next = { ...data.next, id, name: 'ignored HA name' };
    expect(buildSentence(dated(data), hassIn(language)).next).toBe(NEXT[language][id]);
  });
});
