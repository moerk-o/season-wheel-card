import { cardStyles } from '../../src/styles';

describe('cardStyles', () => {
  test('host and ha-card are block elements without forced dimensions', () => {
    const text = cardStyles.cssText;
    expect(text).toMatch(/:host\s*{\s*display: block;\s*}/);
    expect(text).toMatch(/ha-card\s*{\s*display: block;\s*}/);
    expect(text).not.toMatch(/height|!important/);
  });
});
