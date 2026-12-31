<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import type { Stamp } from '../../api/comments';
import { loadStamps, saveStamps } from '../../api/writing';
import { after } from '../../queries/changes';
import { keys } from '../../queries/keys';
import { account } from '../account';
import PartFailed from '../browse/PartFailed.vue';
import { useLoad } from '../browse/useLoad';
import Icon from '../Icon.vue';
import { useTalk } from './context';
import StampIcon from './StampIcon.vue';
import { useAct } from './useAct';

const props = defineProps<{ comment: number }>();
const emit = defineEmits<{ placed: [stamps: Stamp[]]; close: [] }>();

const { talk } = useTalk();
const { data: stamps, failed: missing, retry } = useLoad(
  (signal) => loadStamps(props.comment, account.value?.prefs.unlocks ?? [], signal),
  () => [...keys.comments(talk.model, talk.id), 'own stamps', props.comment],
);
const chosen = reactive(new Set<string>());
/** From then on a refresh leaves the choice alone. */
let touched = false;
watch(
  stamps,
  (all) => {
    if (touched || !all) return;
    chosen.clear();
    all.forEach((s) => s.on && chosen.add(s.id));
  },
  { immediate: true },
);

const showLocked = ref(false);
const locked = computed(() => stamps.value?.filter((s) => s.locked).length ?? 0);
const groups = computed(() =>
  (['positive', 'negative', 'neutral'] as const).map((category) => ({ category, stamps: (stamps.value ?? []).filter((s) => s.category === category && (showLocked.value || !s.locked)) })).filter((g) => g.stamps.length),
);
const NAMES = { positive: 'Positive', negative: 'Negative', neutral: 'Neutral' };
function flip(id: string): void {
  touched = true;
  if (!chosen.delete(id)) chosen.add(id);
}

const { busy, failed, run } = useAct(async () => emit('placed', await saveStamps(props.comment, [...chosen])), () => after.comment(talk.model, talk.id));
</script>

<template>
  <div class="stamp-picker">
    <PartFailed v-if="missing" what="The stamps" @retry="retry" />
    <p v-else-if="!stamps" class="muted">Loading…</p>
    <template v-else>
      <div v-for="group in groups" :key="group.category" role="group" :aria-label="NAMES[group.category]">
        <p class="muted">{{ NAMES[group.category] }}</p>
        <p class="stamps">
          <button v-for="stamp in group.stamps" :key="stamp.id" type="button" :class="[stamp.category, { locked: stamp.locked }]" :disabled="stamp.locked" :title="stamp.locked ? 'You unlock this stamp in the Shop, with points.' : undefined" :aria-pressed="stamp.locked ? undefined : chosen.has(stamp.id)" @click="flip(stamp.id)">
            <Icon v-if="stamp.locked" name="lock" /><StampIcon v-else :name="stamp.name" />{{ stamp.name }}
          </button>
        </p>
      </div>
      <p v-if="failed" role="alert" class="bad">{{ failed }}</p>
      <div class="vote-acts">
        <button type="button" class="btn main" :disabled="busy" @click="run">Place stamps</button>
        <button type="button" class="btn" @click="$emit('close')">Cancel</button>
        <button v-if="locked" type="button" class="link" @click="showLocked = !showLocked">{{ showLocked ? 'Hide' : 'Show' }} the {{ locked === 1 ? 'locked stamp' : `${locked} locked stamps` }}</button>
      </div>
    </template>
  </div>
</template>
