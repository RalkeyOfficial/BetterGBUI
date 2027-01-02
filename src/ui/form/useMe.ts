import { type Ref, watch } from 'vue';
import { loadProfile } from '../../api/profile';
import type { PostValues } from '../../form/values';
import { keys } from '../../queries/keys';
import { useLoad } from '../browse/useLoad';

/** The name of who posts, which goes in the credits and in the text of a license. */
export interface Me {
  id: number;
  /** Empty until it is loaded. */
  name: string;
}

/** Looks the name up once it is `wanted`, and fills it in where it was missing. */
export function useMe(id: number, values: Ref<PostValues>, wanted: () => boolean): { me: () => Me; failed: Readonly<Ref<boolean>>; retry(): void } {
  const { data, failed, retry } = useLoad((signal) => loadProfile(id, signal), () => [...keys.member(id), 'profile'], wanted);
  const me = () => ({ id, name: data.value?.name ?? '' });
  watch(() => me().name, (name) => {
    if (!name) return;
    for (const one of values.value.credits.flatMap(({ people }) => people)) if (one.me && one.name !== name) one.name = name;
    const { license } = values.value;
    if (license.id && !license.name.trim()) license.name = name;
  }, { immediate: true });
  return { me, failed, retry };
}
