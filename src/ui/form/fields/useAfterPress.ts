import { onScopeDispose } from 'vue';

/** Does something after the press of the mouse or finger that is going on, so that what is being clicked stays in its place. */
export function useAfterPress(act: () => void): () => void {
  let isDown = false;
  let isWaiting = false;
  function run(): void {
    if (isWaiting) act();
    isWaiting = false;
  }
  // The click itself comes right after the press ends.
  const soon = () => void setTimeout(() => isDown || run());
  const press = () => (isDown = true);
  const release = () => {
    isDown = false;
    soon();
  };
  const ENDS = ['pointerup', 'pointercancel'];
  window.addEventListener('pointerdown', press, true);
  for (const type of ENDS) window.addEventListener(type, release, true);
  onScopeDispose(() => {
    window.removeEventListener('pointerdown', press, true);
    for (const type of ENDS) window.removeEventListener(type, release, true);
    run();
  });
  return () => {
    isWaiting = true;
    if (!isDown) soon();
  };
}
