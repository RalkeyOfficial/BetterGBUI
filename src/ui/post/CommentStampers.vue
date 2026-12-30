<script setup lang="ts">
import { loadStampers } from '../../api/comments';
import PartFailed from '../browse/PartFailed.vue';
import { useLoad } from '../browse/useLoad';
import { safeHtml } from '../safeHtml';

const props = defineProps<{ id: number }>();
const { data: stamps, failed, retry } = useLoad(() => loadStampers(props.id));
</script>

<template>
  <PartFailed v-if="failed" what="Who placed these stamps" @retry="retry" />
  <p v-else-if="!stamps" class="muted">Loading…</p>
  <dl v-else class="stampers">
    <template v-for="stamp in stamps" :key="stamp.name">
      <dt :class="stamp.category">{{ stamp.name }}</dt>
      <dd><span v-for="(person, i) in stamp.people" :key="i" v-html="safeHtml(person)" /></dd>
    </template>
  </dl>
</template>
