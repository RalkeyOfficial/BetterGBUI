<script setup lang="ts">
import { computed, nextTick, reactive, ref, useTemplateRef } from 'vue';
import { amount, inMiddle } from '../../format';
import { isFirst } from '../../firstClick';
import Icon from '../../Icon.vue';
import { useForm } from '../useForm';
import DropZone from './DropZone.vue';
import FileState from './FileState.vue';
import MoveButtons from './MoveButtons.vue';
import { useAttached } from './useAttached';

/** The pictures of the post, large enough to put them in order. */
const { values, copy, attached } = useForm();
const { stateOf, urlOf, sortPictures, isSorted } = attached;
const { move, row, takeOut, toRow, isGoing, isStuck } = useAttached('picture');
const pictures = computed(() => values.value.pictures);

const about = computed(() => {
  const { least = 2, slots = 50 } = copy.value?.pictures ?? {};
  return `They stay in the order of their names. ${least ? `At least ${least}, at` : 'At'} most ${slots}. Too large or WebP is fine, they are converted for you.`;
});
const done = computed(() => pictures.value.filter(({ id }) => stateOf(id).at === 'done').length);

/** Those the browser cannot show, such as a broken one. */
const unseen = reactive(new Set<string>());
const isSeen = (id: string) => urlOf(id) !== '' && !unseen.has(urlOf(id));

const large = ref('');
const shown = computed(() => pictures.value.find(({ id }) => id === large.value));
const dialog = useTemplateRef('dialog');
async function enlarge(id: string): Promise<void> {
  large.value = id;
  await nextTick();
  dialog.value?.showModal();
}
</script>

<template>
  <DropZone ref="zone" kind="picture" title="Drop your pictures here, paste them, or click to choose" :about="about" />
  <template v-if="pictures.length">
    <div class="add-pics-head">
      <span>{{ amount(pictures.length, 'picture') }}{{ done < pictures.length ? `, ${done} uploaded` : '' }}.<template v-if="pictures.length > 1"><span class="add-by-mouse"> Drag them into the order you want.</span><span class="add-by-hand"> Put them in order with the arrows.</span></template></span>
      <button v-if="pictures.length > 1" type="button" class="link" @click="sortPictures">{{ isSorted ? 'Back to your own order' : 'Sort by name' }}</button>
    </div>
    <ol ref="list" class="add-pics">
      <li v-for="(one, i) in pictures" :key="one.id" v-bind="row(one.id)" class="add-pic" tabindex="-1" :data-start="isStuck(one.id) || undefined" :aria-label="one.name">
        <div class="add-pic-view">
          <img v-if="isSeen(one.id)" :src="urlOf(one.id)" alt="" draggable="false" decoding="async" loading="lazy" @error="unseen.add(urlOf(one.id))" />
          <Icon v-else name="image" />
          <span class="add-nr">{{ i + 1 }}</span>
          <span v-if="i === 0" class="add-first">Shown in lists</span>
          <span v-if="isGoing(one.id)" class="add-progress" :class="{ going: stateOf(one.id).at !== 'waiting' }" role="progressbar" :aria-label="`Uploading ${one.name}`"><i /></span>
        </div>
        <p class="add-pic-name" :title="one.name">{{ inMiddle(one.name) }}</p>
        <p v-if="one.note" class="add-pic-note">{{ one.note }}</p>
        <FileState kind="picture" :id="one.id" :name="one.name" @acted="toRow(i)" />
        <input v-model="one.caption" type="text" maxlength="100" placeholder="Caption (optional)" :aria-label="`Caption of ${one.name}`" />
        <div class="add-pic-does">
          <MoveButtons beside :name="one.name" :at="i" :count="pictures.length" @move="move(one.id, $event)" />
          <button v-if="isSeen(one.id)" type="button" class="add-act" :aria-label="`See ${one.name} large`" title="See it large" @click="enlarge(one.id)"><Icon name="maximize-2" /></button>
          <button type="button" class="add-act add-out" :aria-label="`Remove ${one.name}`" title="Remove" @click="isFirst($event) && takeOut(one.id, i)"><Icon name="trash-2" /></button>
        </div>
      </li>
    </ol>
  </template>
  <dialog v-if="shown" ref="dialog" class="add-large" :aria-label="shown.name" @close="large = ''" @click="dialog?.close()">
    <img :src="urlOf(shown.id)" alt="" draggable="false" />
    <div><p>{{ shown.name }}</p><button type="button" class="add-act" aria-label="Close"><Icon name="x" /></button></div>
  </dialog>
</template>
