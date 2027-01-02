import { computed, nextTick, onBeforeUnmount, useTemplateRef } from 'vue';
import type { Kind } from '../useFiles';
import { useForm } from '../useForm';
import { useOrder } from '../useOrder';
import { useDrag } from './useDrag';

/** What the lists of pictures and of files share. Needs the refs `zone` and `list`, and `add-out` on the buttons that take one out. */
export function useAttached<K extends Kind>(kind: K) {
  const { values, attached } = useForm();
  const items = computed(() => (kind === 'picture' ? values.value.pictures : values.value.files));
  const order = useOrder<{ id: string }>(items);

  const zone = useTemplateRef<{ focus(): void }>('zone');
  const list = useTemplateRef<HTMLElement>('list');
  /** The focus goes to what comes in its place. */
  async function takeOut(id: string, at: number): Promise<void> {
    attached.remove(id);
    await nextTick();
    const buttons = list.value?.querySelectorAll<HTMLElement>('.add-out');
    (buttons?.[Math.min(at, buttons.length - 1)] ?? zone.value)?.focus();
  }
  async function toRow(at: number): Promise<void> {
    await nextTick();
    (list.value?.children[at] as HTMLElement | undefined)?.focus();
  }
  const isGoing = (id: string) => ['preparing', 'waiting', 'busy'].includes(attached.stateOf(id).at);
  /** Cannot be posted as it is. */
  const isStuck = (id: string) => ['missing', 'refused', 'failed'].includes(attached.stateOf(id).at);
  // What was refused is old news after this.
  onBeforeUnmount(() => (attached.refused[kind] = []));
  return { move: order.by, row: useDrag(order), takeOut, toRow, isGoing, isStuck };
}
