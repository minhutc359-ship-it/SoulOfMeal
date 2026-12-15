import type { VillageService } from './service.ts';

export type Snapshot = ReturnType<VillageService['snapshot']>;
export type Run = (task: () => Promise<{ ok: boolean; message: string }>, effect?: 'plant' | 'water' | 'harvest') => Promise<boolean>;
export type Place='garden'|'kitchen'|'fishing'|'restaurant'|'bag'|'tower';
export type Panel = { go: (place:Place, focus?:string)=>void; focus:string; remember:(focus:string)=>void;
  chime:(sound:'water'|'cut'|'tap'|'catch'|'plant')=>void; host: HTMLElement; service: VillageService; snapshot: Snapshot; run: Run; signal: AbortSignal };

export function node<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, text = '', className = '') {
  const rendered = document.createElement(tag);
  if (text) rendered.textContent = text;
  if (className) rendered.className = className;
  parent.append(rendered);
  return rendered;
}

export function button(parent: HTMLElement, label: string, action: () => void, disabled = false, secondary = false) {
  const result = node(parent, 'button', label, secondary ? 'secondary' : '');
  result.type = 'button';
  result.disabled = disabled;
  result.onclick = action;
  return result;
}

export function selector(parent: HTMLElement, label: string, options: [string, string][]) {
  const container = node(parent, 'label', label, 'village-label');
  const field = node(container, 'select');
  for (const [value, text] of options) field.add(new Option(text, value));
  return field;
}
export function checkbox(parent: HTMLElement, label: string) {
  const container = node(parent, 'label', '', 'village-check');
  const input = node(container, 'input');
  input.type = 'checkbox';
  container.append(document.createTextNode(label));
  return input;
}
export const seconds = (ms: number) => `${Math.max(0, Math.ceil(ms / 1000))} giây`;
export const newid = () => crypto.randomUUID();
export const seed = () => crypto.getRandomValues(new Uint32Array(1))[0]!;
