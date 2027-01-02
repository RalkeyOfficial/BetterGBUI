import { computed, type ComputedRef, type WritableComputedRef } from 'vue';
import type { FormField } from '../../../form/copy';
import { useForm } from '../useForm';

/** The value of a part with one field that is kept by GameBanana's id for it, such as a setting. */
export function usePlain(id: () => string, first: () => string = () => ''): { field: ComputedRef<FormField | null>; value: WritableComputedRef<string> } {
  const { values, copy } = useForm();
  const field = computed(() => copy.value?.parts.find((one) => one.id === id())?.fields[0] ?? null);
  // What stands in the form is not a choice of the user, so that is not kept.
  const value = computed({ get: () => values.value.plain[id()] ?? field.value?.value ?? first(), set: (to) => (values.value.plain[id()] = to) });
  return { field, value };
}
