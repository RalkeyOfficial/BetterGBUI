<script setup lang="ts">
import { computed } from 'vue';
import type { PostFile } from '../../../form/values';
import { size } from '../../format';
import { isFirst } from '../../firstClick';
import Icon from '../../Icon.vue';
import { useForm } from '../useForm';
import DropZone from './DropZone.vue';
import FileState from './FileState.vue';
import MoveButtons from './MoveButtons.vue';
import { useAttached } from './useAttached';

/** What people download. */
const { values, copy, attached } = useForm();
const { stateOf } = attached;
const { move, row, takeOut, toRow, isGoing, isStuck } = useAttached('file');
const files = computed(() => values.value.files);
/** Which one it is, when that is not said and nothing else is in the way. */
const isOpen = ({ about }: PostFile) => files.value.length > 1 && !about.trim() && !attached.stuck('file');

const about = computed(() => {
  const { formats = ['zip', 'rar', '7z', 'bnp', 'json'], bytes = 1.6e9 } = copy.value?.files ?? {};
  return `${formats.slice(0, -1).join(', ')}${formats.length > 1 ? ' or ' : ''}${formats.at(-1)}, up to ${size(bytes)} each`;
});
/** How much of it is there, from 0 to 100. */
function part(id: string): number {
  const now = stateOf(id);
  return now.at === 'busy' ? Math.floor(now.part * 100) : 0;
}
</script>

<template>
  <DropZone ref="zone" kind="file" title="Drop your files here, or click to choose" :about="about" />
  <ol v-if="files.length" ref="list" class="add-files">
    <li v-for="(one, i) in files" :key="one.id" v-bind="row(one.id)" tabindex="-1" :data-start="isStuck(one.id) || undefined" :aria-label="one.name">
      <div class="add-file-top">
        <Icon name="file" />
        <b :title="one.name">{{ one.name }}</b>
        <small>{{ stateOf(one.id).at === 'busy' ? `${part(one.id)}% of ${size(one.size)}` : size(one.size) }}</small>
        <span v-if="i === 0" class="add-main">Main download</span>
        <span class="add-file-does">
          <MoveButtons v-if="files.length > 1" :name="one.name" :at="i" :count="files.length" @move="move(one.id, $event)" />
          <button type="button" class="add-act add-out" :aria-label="`Remove ${one.name}`" title="Remove" @click="isFirst($event) && takeOut(one.id, i)"><Icon name="trash-2" /></button>
        </span>
      </div>
      <span v-if="isGoing(one.id)" class="add-progress" role="progressbar" :aria-label="`Uploading ${one.name}`" :aria-valuenow="part(one.id)"><i :style="{ width: `${part(one.id)}%` }" /></span>
      <FileState kind="file" :id="one.id" :name="one.name" @acted="toRow(i)" />
      <div class="add-file-in">
        <input v-model="one.about" type="text" maxlength="100" :placeholder="files.length > 1 ? 'For example: without the hat' : 'What is in it? (optional)'" :aria-label="`Description of ${one.name}`" :data-start="isOpen(one) || undefined" />
        <input v-model="one.version" type="text" maxlength="100" placeholder="Version" :aria-label="`Version of ${one.name}`" />
      </div>
    </li>
  </ol>
</template>
