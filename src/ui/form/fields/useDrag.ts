import { onScopeDispose, ref } from 'vue';
import type { Order } from '../useOrder';

/** Lets the mouse put rows in order. `row(id)` goes on each of them with `v-bind`. With the selector of a `grip` they only move by that, so that rows can stand inside each other. */
export function useDrag(order: Order, grip = '') {
  const dragged = ref('');
  // Without this the browser shows it flying back to where it came from.
  const stay = (event: DragEvent) => event.preventDefault();
  /** Without a drop it was stopped, such as with Esc. */
  let isDropped = false;
  const drop = (event: DragEvent) => {
    stay(event);
    isDropped = true;
  };
  function end(): void {
    dragged.value = '';
    order.end(!isDropped);
    document.removeEventListener('dragover', stay);
    document.removeEventListener('drop', drop, true);
    document.removeEventListener('pointermove', end);
  }
  onScopeDispose(end);

  return (id: string) => ({
    draggable: true,
    class: { 'add-dragged': dragged.value === id },
    /** With a field inside something that can be dragged, the mouse would drag it and not choose letters. */
    onPointerdown(event: PointerEvent) {
      const row = event.currentTarget as HTMLElement;
      const target = event.target as Element;
      row.draggable = grip ? target.closest(grip)?.closest('[draggable]') === row : !target.closest('input, textarea, select');
    },
    onDragstart(event: DragEvent) {
      if (grip && event.target !== event.currentTarget) return;
      // Firefox only drags what has something in it. With this type no field takes it as text.
      event.dataTransfer!.setData('application/x-bgbui', id);
      event.dataTransfer!.effectAllowed = 'move';
      dragged.value = id;
      isDropped = false;
      order.start(id);
      document.addEventListener('dragover', stay);
      document.addEventListener('drop', drop, true);
      // A row that went to another list is a new element, so nobody hears that its dragging ended. While something is dragged, the mouse itself is silent.
      document.addEventListener('pointermove', end);
    },
    // Chromium takes what is let go right after a row came under the mouse only when this one is stopped too. It does not leave our shadow root.
    onDragenter: (event: DragEvent) => dragged.value && stay(event),
    onDragover: () => void (dragged.value && order.over(id)),
    onDragend: end,
  });
}
