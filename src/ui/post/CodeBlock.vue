<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue';
import type { Post } from '../../api/post';
import { gb } from '../../origin';
import { full, size } from '../format';
import Icon from '../Icon.vue';
import CodeText from './CodeText.vue';
import { usePost } from './context';
import { copy } from './toast';

const props = defineProps<{ script: NonNullable<Post['script']> }>();
const { post } = usePost();

/** How many lines fit before the rest has to be opened. */
const FIT = 26;
const lines = computed(() => props.script.code.split('\n').length);
const all = ref(false);
const large = ref(false);
const dialog = useTemplateRef('dialog');

function download(): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([props.script.code], { type: 'application/octet-stream' }));
  a.download = `${post.name.replace(/[\\/:*?"<>|]/g, '_')}.${props.script.language || 'txt'}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

async function fill(): Promise<void> {
  large.value = true;
  await nextTick();
  dialog.value?.showModal();
}
</script>

<template>
  <section class="o2">
    <div class="code-head">
      <h2>Code</h2>
      <span class="muted">{{ [script.language, `${full(lines)} ${lines === 1 ? 'line' : 'lines'}`, script.size && size(script.size)].filter(Boolean).join(', ') }}</span>
      <span class="code-acts">
        <button type="button" class="btn" @click="copy(script.code, 'The script is copied.')"><Icon name="copy" />Copy</button>
        <button type="button" class="btn" @click="download"><Icon name="download" />Download</button>
        <a class="btn" :href="gb(`/scripts/raw/${post.id}`)" target="_blank" rel="noopener">Raw</a>
        <button type="button" class="btn" aria-label="Full screen" title="Full screen" @click="fill"><Icon name="maximize" /></button>
      </span>
    </div>
    <CodeText :class="{ shut: !all && lines > FIT }" :code="script.code" :lines="lines" />
    <button v-if="lines > FIT" type="button" class="more-btn" :aria-expanded="all" @click="all = !all"><Icon :name="all ? 'minus' : 'chevron-down'" />{{ all ? 'Make it smaller again' : `Show all ${full(lines)} lines` }}</button>
    <dialog v-if="large" ref="dialog" :aria-label="post.name" @close="large = false">
      <div class="full-code">
        <div class="code-head"><h2>{{ post.name }}</h2><button type="button" class="btn" @click="copy(script.code, 'The script is copied.')"><Icon name="copy" />Copy</button></div>
        <CodeText :code="script.code" :lines="lines" />
      </div>
      <button type="button" class="shut" aria-label="Close" @click="dialog?.close()"><Icon name="x" /></button>
    </dialog>
  </section>
</template>
