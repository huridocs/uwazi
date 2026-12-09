/**
 * @jest-environment jsdom
 */
import { copyThemeScopeStyle } from '../copyThemeScopeStyle.js';

const themedHost = () => {
  const host = document.createElement('div');
  host.className = 'tw-content dark';
  host.setAttribute('data-theme-mode', 'dark');
  host.style.setProperty('--color-theme-bg-primary', '#111111');
  return host;
};

const nestedInner = (host: HTMLElement) => {
  const nested = document.createElement('div');
  nested.className = 'tw-content tw-content--chrome';
  const inner = document.createElement('span');
  nested.appendChild(inner);
  host.appendChild(nested);
  document.body.appendChild(host);
  return inner;
};

describe('copyThemeScopeStyle', () => {
  it('copies custom properties from the closest themed .tw-content', () => {
    const host = themedHost();
    const inner = nestedInner(host);
    const copied = copyThemeScopeStyle(inner);
    expect(copied['--color-theme-bg-primary']).toBe('#111111');
    expect(copied.colorScheme).toBe('dark');
    host.remove();
  });

  it('returns empty when document has no theme scope', () => {
    expect(copyThemeScopeStyle()).toEqual({});
  });
});
