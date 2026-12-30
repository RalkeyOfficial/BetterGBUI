<script setup lang="ts">
import { setIssueOpen } from '../../api/acts';
import type { Issue } from '../../api/postLists';
import RichText from './RichText.vue';
import TimeAgo from './TimeAgo.vue';
import { useAct } from './useAct';

const props = defineProps<{ issue: Issue }>();
const emit = defineEmits<{ change: [issue: Issue] }>();

const { busy, failed, run } = useAct(async () => {
  const open = !props.issue.open;
  await setIssueOpen(props.issue.raw, open);
  emit('change', { ...props.issue, open });
});
</script>

<template>
  <li class="issue">
    <RichText :html="issue.text" />
    <span class="state" :class="{ done: !issue.open }">{{ issue.open ? 'Open' : 'Closed' }}</span>
    <small><template v-if="issue.sticky">Pinned, </template><template v-if="issue.by"><a v-if="issue.byUrl" class="plain" :href="issue.byUrl">{{ issue.by }}</a><template v-else>{{ issue.by }}</template>, </template><TimeAgo :at="issue.at" /></small>
    <button v-if="issue.mayEdit" type="button" class="link" :disabled="busy" @click="run">{{ issue.open ? 'Close it' : 'Open it again' }}</button>
    <p v-if="failed" role="alert" class="bad">{{ failed }}</p>
  </li>
</template>
