import { computed, type InjectionKey, onScopeDispose, type Ref, ref, shallowRef, watch } from 'vue';
import { account, refreshAccount } from '../ui/account';
import type { Colors } from './colors';
import { type Dress, familiesOf, toDress } from './dress';
import { type FontSource, fontSources, loadFonts } from './fonts';
import { type Measured, measureStyle } from './measure';
import type { Kind } from './skeleton';

/** What titles and texts by others stand on, when that is not our own background. */
export const GROUND: InjectionKey<Readonly<Ref<string | undefined>>> = Symbol('ground');

/** The look on screen, for everything below our bar. */
export const worn = shallowRef<Dress | null>(null);

export interface Styled {
  kind: Kind;
  id: number;
  /** The address of the style, or nothing. Null when we could not find out. */
  style: string | null;
  colors: Colors;
  /** GameBanana's own style files, which it builds on. */
  css: () => Promise<string[]>;
}
/** `plain` is a style that changes nothing we take over. */
export type StyleState = 'none' | 'unknown' | 'loading' | 'on' | 'off' | 'failed' | 'plain';

interface Kept {
  measured: Measured;
  fonts: FontSource[];
}

const KEPT = 'bgbui:style:';
const CHOICE = 'bgbui:style-choice';

function read<T>(key: string): T | null {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // It is read again next time then.
  }
}

/** What was kept may come from an older version of the extension. */
function dressOf(measured: Measured): Dress | null | undefined {
  try {
    return toDress(measured);
  } catch {
    return undefined;
  }
}

/** A studio can have the same number as a member. */
const nameOf = ({ kind, id }: Styled): string => `${kind}/${id}`;
const bare = ({ style, colors }: Styled): boolean => style === '' && Object.keys(colors).length === 0;
/** GameBanana only lets visitors turn off the style files, not the simple colours. */
export const startsOn = (style: string | null, allowed: boolean): boolean => allowed || style === '';

async function copyOf({ css, kind, style, colors }: Styled): Promise<Measured | null> {
  const base = await css().catch(() => []);
  return base.length ? measureStyle(base, kind, style ?? '', colors) : null;
}

/** Puts the style of a member, studio or club on the page for as long as the caller is on screen. */
export function useStyle(owner: Readonly<Ref<Styled | null>>) {
  const choices = ref(read<Record<string, boolean>>(CHOICE) ?? {});
  const asked = ref(account.value !== null);
  if (!asked.value) refreshAccount().catch(() => {}).finally(() => (asked.value = true));
  /** Undefined until we know what the visitor wants. */
  const on = computed(() => {
    if (!owner.value) return;
    return choices.value[nameOf(owner.value)] ?? (asked.value ? startsOn(owner.value.style, account.value?.prefs.memberStyles !== false) : undefined);
  });
  const found = shallowRef<Dress | null | 'failed' | undefined>();
  const tries = ref(0);

  watch(
    [owner, on, tries] as const,
    async ([now, wanted], _before, onCleanup) => {
      let current = true;
      let removeFonts = () => {};
      onCleanup(() => {
        current = false;
        removeFonts();
      });
      found.value = undefined;
      if (!now || now.style === null || bare(now) || !wanted) return;
      const key = KEPT + [now.kind, now.style, ...Object.entries(now.colors).flat()].join(' ');
      const kept = read<Kept>(key);
      let dress = kept?.measured && dressOf(kept.measured);
      if (dress !== undefined && dress !== null) removeFonts = loadFonts(kept!.fonts ?? []);
      if (dress !== undefined) return void (found.value = dress);

      const measured = await copyOf(now);
      if (!current) return;
      dress = measured ? dressOf(measured) : undefined;
      found.value = dress === undefined ? 'failed' : dress;
      if (!measured || dress === undefined) return;
      const families = [measured.h1, measured.h2].flatMap((values) => familiesOf(values.fontFamily ?? ''));
      const fonts = dress && now.style ? await fontSources(now.style, families) : [];
      write(key, { measured, fonts } satisfies Kept);
      if (current) removeFonts = loadFonts(fonts);
    },
    { immediate: true },
  );

  const dress = computed(() => (found.value && found.value !== 'failed' ? found.value : null));
  const state = computed((): StyleState => {
    if (!owner.value || bare(owner.value) || on.value === undefined) return 'none';
    if (owner.value.style === null) return on.value ? 'unknown' : 'none';
    if (!on.value) return 'off';
    if (found.value === undefined) return 'loading';
    if (found.value === 'failed') return 'failed';
    return found.value ? 'on' : 'plain';
  });
  watch(dress, (now) => (worn.value = now), { immediate: true, flush: 'sync' });
  onScopeDispose(() => (worn.value = null));

  function setOn(wanted: boolean): void {
    if (!owner.value) return;
    choices.value = { ...choices.value, [nameOf(owner.value)]: wanted };
    write(CHOICE, choices.value);
  }
  return { state, dress, setOn, retry: () => void tries.value++ };
}
