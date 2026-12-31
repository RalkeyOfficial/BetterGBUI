<script setup lang="ts">
import { follow } from '../../api/acts';
import { after } from '../../queries/changes';
import { short } from '../format';
import Icon from '../Icon.vue';
import { useAct } from './useAct';

type Now = { subscription: number | null; subscribers: number };
const props = defineProps<{ /** Not an event, because those are lost when the answer comes after leaving the page. */ done: (now: Now) => void; model: string; id: number; subscription: number | null; subscribers: number; /** Only words, where there is little room. */ plain?: boolean; /** Where the number already stands elsewhere. */ uncounted?: boolean }>();
const emit = defineEmits<{ failed: [why: string] }>();

const { busy, failed, run } = useAct(async () => {
  const now = await follow(props.model, props.id, props.subscription);
  props.done({ subscription: now.subscription, subscribers: now.subscribers ?? props.subscribers });
}, (me) => after.follow(props.model, props.id, me));

async function toggle(): Promise<void> {
  await run();
  emit('failed', failed.value);
}
</script>

<template>
  <button type="button" class="btn" :class="{ on: subscription }" :aria-pressed="!!subscription" :disabled="busy" @click="toggle">
    <Icon v-if="!plain" name="bell" />{{ subscription ? 'Subscribed' : 'Subscribe' }}<span v-if="!uncounted" class="n">{{ short(subscribers) }}</span>
  </button>
</template>
