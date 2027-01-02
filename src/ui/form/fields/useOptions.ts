import { useForm } from '../useForm';

/** What GameBanana's form offers in a part, by what comes after the name of the part. Null until the form is there. */
export function useOptions(id: string): (ending: string) => [value: string, label: string][] | null {
  const { copy } = useForm();
  return (ending) => {
    const part = copy.value?.parts.find((one) => one.id === id);
    return part?.fields.find(({ name }) => name === part.name + ending)?.options ?? null;
  };
}
