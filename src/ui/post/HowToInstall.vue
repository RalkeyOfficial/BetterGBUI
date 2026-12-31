<script setup lang="ts">
import { computed } from 'vue';
import { loadInstall } from '../../api/post';
import { keys } from '../../queries/keys';
import PartFailed from '../browse/PartFailed.vue';
import { useLoad } from '../browse/useLoad';
import { usePost } from './context';
import RichText from './RichText.vue';

const { post } = usePost();
const { data: how, failed, retry } = useLoad((signal) => loadInstall(post.model, post.id, signal), () => [...keys.post(post.model, post.id), 'install']);
const buttons = computed(() => post.files?.some((f) => f.installers.length));
</script>

<template>
  <PartFailed v-if="failed" class="o3" what="How to install this" @retry="retry" />
  <section v-else-if="how && (how.text || how.managers.length)" class="o3">
    <h2>How to install</h2>
    <RichText v-if="how.text" :html="how.text" />
    <p v-if="how.managers.length" class="muted works-with">
      {{ post.game?.name ?? 'This' }} works with <template v-for="(m, i) in how.managers" :key="m.url"><template v-if="i">, </template><a class="link" :href="m.url">{{ m.name }}</a></template>.
      <template v-if="buttons">You need {{ how.managers.length > 1 ? 'one of them' : 'it' }} for the Install buttons.</template>
    </p>
  </section>
</template>
