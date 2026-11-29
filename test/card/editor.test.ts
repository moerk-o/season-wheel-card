import '../../src/editor';
import { HomeAssistantMock } from '../helpers';

describe('season-wheel-card-editor element', () => {
  test('accepts config and hass and renders an empty container', async () => {
    const { hass } = new HomeAssistantMock();
    const editor = document.createElement('season-wheel-card-editor');
    editor.setConfig({ type: 'custom:season-wheel-card', entity: 'sensor.season' });
    editor.hass = hass;
    document.body.appendChild(editor);
    await editor.updateComplete;

    const container = editor.shadowRoot?.querySelector('div');
    expect(container).not.toBeNull();
    expect(container?.childElementCount).toBe(0);
  });
});
