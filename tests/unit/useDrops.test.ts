import { afterEach, expect, test, vi } from 'vitest';
import { effectScope } from 'vue';
import { useDrops } from '../../src/ui/form/useDrops';

const scope = effectScope();
afterEach(() => scope.stop());

test('a folder is named as one, also when the browser gives no file for it', () => {
  const drop = vi.fn();
  scope.run(() => useDrops({ drop, paste: vi.fn() }));
  const mod = new File(['x'], 'mod.zip');
  const item = (name: string, isDirectory: boolean, file: File | null) => ({ kind: 'file', getAsFile: () => file, webkitGetAsEntry: () => ({ name, isDirectory }) });
  const event = new Event('drop', { cancelable: true });
  // Firefox gives nothing for a folder, and Chrome something that looks like a file.
  const items = [item('Textures', true, null), item('Sounds', true, new File([''], 'Sounds')), item('mod.zip', false, mod), { kind: 'string', getAsFile: () => null }];
  Object.assign(event, { dataTransfer: { types: ['Files'], items } });
  document.dispatchEvent(event);
  expect(drop.mock.calls).toEqual([[[mod], ['Textures', 'Sounds']]]);
  expect(event.defaultPrevented).toBe(true);
});
