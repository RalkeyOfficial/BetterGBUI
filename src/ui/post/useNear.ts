import { onBeforeUnmount, onMounted, type Ref, shallowRef } from 'vue';

/** Whether an element has come near the window, so what is far below is only asked for when someone goes there. */
export function useNear(element: Ref<HTMLElement | null>): Ref<boolean> {
  const near = shallowRef(false);
  let observer: IntersectionObserver | undefined;
  onMounted(() => {
    observer = new IntersectionObserver(
      (seen) => {
        if (!seen.some((s) => s.isIntersecting)) return;
        near.value = true;
        observer?.disconnect();
      },
      { rootMargin: '600px' },
    );
    if (element.value) observer.observe(element.value);
  });
  onBeforeUnmount(() => observer?.disconnect());
  return near;
}
