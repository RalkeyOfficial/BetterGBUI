import { computed, type InjectionKey, onScopeDispose, type Ref, ref, shallowRef, watch } from 'vue';
import { account, refreshAccount } from '../ui/account';
import { type Dress, familiesOf, toDress } from './dress';
import { type FontSource, fontSources, loadFonts } from './fonts';
import { type Measured, measureStyle } from './measure';

/** What titles and texts by others stand on, when that is not our own background. */
export const GROUND: InjectionKey<Readonly<Ref<string | undefined>>> = Symbol('ground');

/** The look on screen, for everything below our bar. */
export const worn = shallowRef<Dress | null>(null);

export interface Styled {
  id: number;
  /** The address of the style, or nothing. Null when we could not find out. */
  style: string | null;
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

async function copyOf({ css, style }: Styled): Promise<Measured | null> {
  const base = await css().catch(() => []);
  return base.length && style ? measureStyle(base, style) : null;
}

/** Puts the style of a member on the page for as long as the caller is on screen. */
export function useStyle(member: Readonly<Ref<Styled | null>>) {
  const choices = ref(read<Record<number, boolean>>(CHOICE) ?? {});
  const asked = ref(account.value !== null);
  if (!asked.value) refreshAccount().catch(() => {}).finally(() => (asked.value = true));
  /** Undefined until we know what the visitor wants. */
  const on = computed(() => {
    if (!member.value) return;
    return choices.value[member.value.id] ?? (asked.value ? account.value?.prefs.memberStyles !== false : undefined);
  });
  const found = shallowRef<Dress | null | 'failed' | undefined>();
  const tries = ref(0);

  watch(
    [member, on, tries] as const,
    async ([now, wanted], _before, onCleanup) => {
      let current = true;
      let removeFonts = () => {};
      onCleanup(() => {
        current = false;
        removeFonts();
      });
      found.value = undefined;
      if (!now?.style || !wanted) return;
      const key = KEPT + now.style;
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
      const fonts = dress ? await fontSources(now.style, families) : [];
      write(key, { measured, fonts } satisfies Kept);
      if (current) removeFonts = loadFonts(fonts);
    },
    { immediate: true },
  );

  const dress = computed(() => (found.value && found.value !== 'failed' ? found.value : null));
  const state = computed((): StyleState => {
    if (!member.value || member.value.style === '' || on.value === undefined) return 'none';
    if (member.value.style === null) return on.value ? 'unknown' : 'none';
    if (!on.value) return 'off';
    if (found.value === undefined) return 'loading';
    if (found.value === 'failed') return 'failed';
    return found.value ? 'on' : 'plain';
  });
  watch(dress, (now) => (worn.value = now), { immediate: true, flush: 'sync' });
  onScopeDispose(() => (worn.value = null));

  function setOn(wanted: boolean): void {
    if (!member.value) return;
    choices.value = { ...choices.value, [member.value.id]: wanted };
    write(CHOICE, choices.value);
  }
  return { state, dress, setOn, retry: () => void tries.value++ };
}
