import { onScopeDispose, ref } from 'vue';
import type { Order } from '../useOrder';

/** Lets the mouse put rows in order. `row(id)` goes on each of them with `v-bind`. */
export function useDrag(order: Order) {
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
  }
  onScopeDispose(end);

  return (id: string) => ({
    draggable: true,
    class: { 'add-dragged': dragged.value === id },
    /** With a field inside something that can be dragged, the mouse would drag it and not choose letters. */
    onPointerdown(event: PointerEvent) {
      (event.currentTarget as HTMLElement).draggable = !(event.target as Element).closest('input, textarea, select');
    },
    onDragstart(event: DragEvent) {
      // Firefox only drags what has something in it. With this type no field takes it as text.
      event.dataTransfer!.setData('application/x-bgbui', id);
      event.dataTransfer!.effectAllowed = 'move';
      dragged.value = id;
      isDropped = false;
      order.start(id);
      document.addEventListener('dragover', stay);
      document.addEventListener('drop', drop, true);
    },
    onDragover: () => void (dragged.value && order.over(id)),
    onDragend: end,
  });
}
