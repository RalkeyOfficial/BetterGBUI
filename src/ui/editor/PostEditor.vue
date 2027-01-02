<script setup lang="ts">
import type { QueryKey } from '@tanstack/vue-query';
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue';
import { ApiError } from '../../api/client';
import { type Picture, type Said, uploadPicture } from '../../api/writing';
import { account } from '../account';
import { full } from '../format';
import { isFirst } from '../firstClick';
import Icon from '../Icon.vue';
import ConfirmButton from '../post/ConfirmButton.vue';
import RichText from '../post/RichText.vue';
import { useAct } from '../post/useAct';
import { readDraft, sending, writeDraft } from './draft';
import TextPad from './TextPad.vue';

const props = defineProps<{
  /** Where the draft belongs. */
  place: string;
  label: string;
  send: string;
  /** What is there already, when it is changed. */
  start?: Said;
  /** HTML. What the author asks people to read first. */
  asks?: string;
  asker?: string;
  act: (said: Said) => Promise<void>;
  /** What else shows what is written. */
  changes?: () => QueryKey[];
}>();
const emit = defineEmits<{ close: [] }>();

const mayPicture = account.value?.prefs.unlocks.includes('post_images') ?? false;
const draft = readDraft(props.place);
const start = props.start?.text ?? '';

const pad = useTemplateRef('pad');
const text = ref(draft?.text ?? start);
const pictures = ref<Picture[]>(draft?.pictures ?? props.start?.pictures ?? []);
const uploads = ref(0);
const refused = ref('');
let closed = false;

const changed = computed(() => text.value !== start || pictures.value.map((p) => p.file).join() !== (props.start?.pictures ?? []).map((p) => p.file).join());
const empty = computed(() => !text.value.trim() && !pictures.value.length);

function keep(): void {
  if (!closed) writeDraft(props.place, changed.value ? { text: text.value, pictures: pictures.value } : null);
}
watch(text, keep);
// At once, or the first letters of a quick typist are lost.
onMounted(() => pad.value!.focus());

async function upload(files: File[]): Promise<void> {
  refused.value = '';
  await Promise.all(
    files.map(async (file) => {
      uploads.value++;
      try {
        const picture = await uploadPicture(file);
        pictures.value = [...pictures.value, picture];
        keep();
      } catch (error) {
        refused.value = `${file.name} was not added. ${(error instanceof ApiError && error.reason) || 'Try again in a moment.'}`;
      } finally {
        uploads.value--;
      }
    }),
  );
}
function choose(event: Event): void {
  const input = event.target as HTMLInputElement;
  upload([...(input.files ?? [])]);
  input.value = '';
}
function drop(picture: Picture): void {
  pictures.value = pictures.value.filter((p) => p !== picture);
  keep();
}

const { busy, failed, run } = useAct(async () => {
  const said = { text: pad.value!.finish(), pictures: pictures.value };
  sending.add(props.place);
  try {
    await props.act(said);
    writeDraft(props.place, null);
  } finally {
    sending.delete(props.place);
  }
}, () => props.changes?.() ?? []);
/** Also when an earlier editor for the same text sent it. */
const locked = computed(() => busy.value || sending.has(props.place));
watch(locked, (now) => {
  if (!now && !readDraft(props.place) && !failed.value) close();
});
async function sendIt(): Promise<void> {
  if (await run()) close();
}
function close(): void {
  if (closed) return;
  closed = true;
  writeDraft(props.place, null);
  emit('close');
}
</script>

<template>
  <div class="write">
    <TextPad ref="pad" v-model="text" :label="label" :start="start" :locked="locked" :onPictures="mayPicture ? upload : undefined">
      <div v-if="asks" class="asks"><p class="muted">{{ asker }} asks you to read this first</p><RichText :html="asks" /></div>
    </TextPad>
    <div v-if="mayPicture" class="pictures">
      <span v-for="picture in pictures" :key="picture.file"><img :src="picture.url" alt="Picture to go with this" /><button type="button" aria-label="Remove picture" :disabled="locked" @click="isFirst($event) && drop(picture)"><Icon name="x" /></button></span>
      <label class="btn"><Icon name="image" />Add pictures<input type="file" accept="image/*" multiple :disabled="locked" @change="choose" /></label>
      <small v-if="uploads" role="status">Uploading {{ uploads }}…</small>
    </div>
    <p v-if="refused || failed" role="alert" class="bad">{{ refused || failed }}</p>
    <div class="vote-acts">
      <button type="button" class="btn main" :disabled="locked || uploads > 0 || empty" @click="sendIt">{{ send }}</button>
      <ConfirmButton v-if="changed" class="btn" sure="Throw this text away?" @yes="close">Discard</ConfirmButton>
      <button v-else type="button" class="btn" @click="close">Cancel</button>
      <small v-if="locked" role="status">Your text is on its way…</small>
      <small v-else>{{ full(text.length) }} {{ text.length === 1 ? 'character' : 'characters' }} including markup</small>
    </div>
  </div>
</template>
