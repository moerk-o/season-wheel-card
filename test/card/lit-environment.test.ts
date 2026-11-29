import { LitElement, html, type TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';

// Guards the Jest setup: Lit is ESM only and must be transformed for jsdom.
@customElement('lit-environment-probe')
class LitEnvironmentProbe extends LitElement {
  @property({ type: String }) label = 'initial';

  protected render(): TemplateResult {
    return html`<span class="label">${this.label}</span>`;
  }
}

describe('Lit in jsdom', () => {
  afterEach(() => {
    document.body.querySelectorAll('lit-environment-probe').forEach((elem) => elem.remove());
  });

  test('a decorated Lit element renders into its shadow root and re-renders on property change', async () => {
    const probe = document.createElement('lit-environment-probe') as LitEnvironmentProbe;
    document.body.appendChild(probe);
    await probe.updateComplete;
    expect(probe.shadowRoot?.querySelector('.label')?.textContent).toBe('initial');

    probe.label = 'changed';
    await probe.updateComplete;
    expect(probe.shadowRoot?.querySelector('.label')?.textContent).toBe('changed');
  });
});
