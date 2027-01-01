<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { addUpdate, emptyUpdate, formOf, loadFileChoices, type UpdateForm, WITH_FILES } from '../../api/logs';
import { type Update, updateList } from '../../api/postLists';
import { type Draft, keepDraft, readDraftOf } from '../../drafts';
import { plainText } from '../../nav/html';
import { askAgain } from '../../queries/changes';
import { keys } from '../../queries/keys';
import { account } from '../account';
import PartFailed from '../browse/PartFailed.vue';
import { useFirstPage } from '../browse/useList';
import { useLoad } from '../browse/useLoad';
import TextPad from '../editor/TextPad.vue';
import { longAgo, now } from '../format';
import Icon from '../Icon.vue';
import ConfirmButton from '../post/ConfirmButton.vue';
import { usePost } from '../post/context';
import ModalBox from '../post/ModalBox.vue';
import { say } from '../post/toast';
import { refused, useAct } from '../post/useAct';
import BumpChoice from './BumpChoice.vue';
import ChangeLines from './ChangeLines.vue';
import FoldRow from './FoldRow.vue';
import PartBox from './PartBox.vue';
import './posting.css';
import { nextVersions, readLines } from './suggest';

const props = defineProps<{ update?: Update }>();
const emit = defineEmits<{ close: [] }>();
const { post, change } = usePost();
const me = account.value!.id!;
const place = props.update ? `Update/${props.update.key}` : `${post.model}/${post.id}/Update`;
const listKey = [...keys.post(post.model, post.id), 'updates'];

interface Filled extends Omit<UpdateForm, 'files'> {
  /** Null as long as nobody changed them. */
  files: number[] | null;
  /** The files that went along by themselves the last time it was sent. */
  auto: number[] | null;
  /** A list of changes that was not added yet. */
  pasted: string;
}
const start = (): Filled => ({ ...emptyUpdate(), files: null, ...(props.update && formOf(props.update)), auto: null, pasted: '' });
const before = start();
const form = ref(start());

const { data: updates, failed: unlisted } = useFirstPage(() => listKey, () => updateList(post.model, post.id));
const latest = computed(() => updates.value?.items[0]);
const versions = computed(() => {
  if (!updates.value && !unlisted.value) return [];
  const last = latest.value?.version ?? '';
  const next = nextVersions(last || post.version).filter((v) => v.version !== post.version);
  return post.version && post.version !== last ? [{ version: post.version, about: 'on your post now' }, ...next] : next;
});
const example = computed(() => versions.value.find((v) => v.about === 'something new')?.version ?? (post.version || '1.3'));

const withFiles = WITH_FILES.includes(post.model);
const { data: choices, failed: fileless, retry } = useLoad((signal) => loadFileChoices(post.model, post.id, signal), () => [...keys.post(post.model, post.id), 'choices'], () => withFiles, true);
/** Those that came after the latest update most likely belong to this one. */
const added = computed(() => (latest.value ? (choices.value ?? []).filter((file) => file.added > latest.value!.at).map((file) => file.id) : []));
const auto = computed(() => form.value.auto ?? added.value);
const files = computed(() => {
  const chosen = form.value.files ?? auto.value;
  // A file can be gone since it was chosen.
  return props.update || !choices.value ? chosen : chosen.filter((id) => choices.value!.some((file) => file.id === id));
});
/** Until this is known, posting could leave out files that belong to it. */
const looking = computed(() => withFiles && ((!choices.value && !fileless.value) || (!updates.value && !unlisted.value)));
function toggle(id: number): void {
  form.value.files = files.value.includes(id) ? files.value.filter((one) => one !== id) : [...files.value, id];
}

const versionPart = useTemplateRef('versionPart');
const changesPart = useTemplateRef('changesPart');
const version = computed(() => form.value.version.trim());
const title = computed(() => form.value.title.trim());
const told = computed(() => form.value.changes.some((line) => line.text.trim()));
const otherFiles = computed(() => form.value.files !== null && (files.value.length !== auto.value.length || files.value.some((id) => !auto.value.includes(id))));
const empty = computed(() => !version.value && !told.value && !title.value && !form.value.text && !otherFiles.value && !readLines(form.value.pasted).length);
/** What is recommended and not filled in. */
const open = computed(() => [
  ...(version.value ? [] : [{ part: versionPart, name: 'Version', why: 'Without it, people cannot see that there is something newer.' }]),
  ...(told.value ? [] : [{ part: changesPart, name: 'What changed', why: 'Say in one line what is different.' }]),
]);

const ready = ref(false);
/** What was kept when this opened. */
const found = shallowRef<Draft<Filled> | null>(null);
/** When this went to GameBanana without an answer, or 0. */
let sentAt = 0;
const unkept = ref(false);

async function keep(): Promise<void> {
  const changed = props.update ? JSON.stringify(form.value) !== JSON.stringify(before) : !empty.value;
  // The browser cannot keep what Vue watches, so it gets a copy.
  const draft = changed || sentAt ? { at: sentAt || now(), sent: sentAt > 0, value: JSON.parse(JSON.stringify(form.value)) } : null;
  unkept.value = !(await keepDraft(me, place, draft)) && changed;
}
watch(form, () => ready.value && keep(), { deep: true, flush: 'sync' });
onMounted(async () => {
  found.value = await readDraftOf<Filled>(me, place);
  if (found.value) form.value = { ...form.value, ...found.value.value };
  if (found.value?.sent) sentAt = found.value.at;
  ready.value = true;
  await nextTick();
  versionPart.value?.focus();
});
/** Another number draws all parts anew. */
const round = ref(0);
async function startOver(): Promise<void> {
  sentAt = 0;
  failed.value = '';
  asking.value = false;
  found.value = null;
  form.value = start();
  round.value++;
  await nextTick();
  versionPart.value!.focus();
}

const lines = useTemplateRef('lines');
const pad = useTemplateRef('pad');
const fill = useTemplateRef('fill');
const asking = ref(false);
watch(() => open.value.length, (left) => !left && (asking.value = false));

const { busy, failed, run } = useAct(async () => {
  const earlier = { sentAt, auto: form.value.auto };
  sentAt = now();
  // If the list is asked again, it no longer changes which files belong to this.
  form.value.auto = auto.value;
  await keep();
  try {
    await addUpdate(post.model, post.id, {
      ...form.value,
      version: version.value,
      title: title.value,
      changes: form.value.changes.map(({ kind, text }) => ({ kind, text: text.trim() })),
      files: files.value,
    });
  } catch (error) {
    if (refused(error)) {
      // It says nothing about an earlier try without an answer.
      sentAt = earlier.sentAt;
      form.value.auto = earlier.auto;
      await keep();
    }
    throw error;
  }
  sentAt = 0;
  await keepDraft(me, place, null);
  change({ updates: post.updates + 1 });
}, () => [keys.post(post.model, post.id)]);

async function send(): Promise<void> {
  asking.value = false;
  lines.value!.finish();
  if (pad.value) form.value.text = pad.value.finish();
  const worked = await run();
  // Without a clear answer, the list tells whether it is there.
  if (worked || sentAt) askAgain([listKey]);
  if (!worked) return;
  say('Your update is posted.');
  emit('close');
}
async function ask(): Promise<void> {
  lines.value!.finish();
  if (!open.value.length) return send();
  asking.value = true;
  await nextTick();
  fill.value!.focus();
}
function goTo({ part }: (typeof open.value)[number]): void {
  asking.value = false;
  part.value!.focus();
}
</script>

<template>
  <ModalBox title="Add update" wide :locked="busy" @close="$emit('close')">
    <div v-if="ready" :key="round" :inert="busy">
      <div v-if="found" class="upd-note">
        <p role="status">{{ found.sent ? `This was on its way ${longAgo(found.at)}, without an answer. Look at the updates of this post before you post it again.` : `You were writing this ${longAgo(found.at)}.` }}</p>
        <ConfirmButton class="btn" sure="Throw this away?" @yes="startOver">Start over</ConfirmButton>
      </div>
      <PartBox ref="versionPart" title="Version" about="Only on this update. The version of the post itself is under Edit." :mark="version ? 'done' : 'wanted'">
        <div class="upd-chips">
          <input v-model="form.version" type="text" aria-label="Version" maxlength="15" :placeholder="example" />
          <button v-for="one in versions" :key="one.version" type="button" :aria-pressed="one.version === version" @click="form.version = one.version">{{ one.version }}, {{ one.about }}</button>
        </div>
      </PartBox>
      <PartBox ref="changesPart" title="What changed" about="One line for each change, so people can see whether they want it." :mark="told ? 'done' : 'wanted'">
        <ChangeLines ref="lines" v-model="form.changes" v-model:pasted="form.pasted" />
      </PartBox>
      <PartBox v-if="withFiles && (!choices || choices.length)" title="Files" about="The files that belong to this update.">
        <PartFailed v-if="fileless" what="The files of this post" @retry="retry" />
        <p v-else-if="!choices" class="muted" role="status">Looking for the files…</p>
        <div v-else class="upd-chips">
          <button v-for="file in choices" :key="file.id" type="button" :aria-pressed="files.includes(file.id)" @click="toggle(file.id)"><Icon v-if="files.includes(file.id)" name="check" /><span>{{ file.name }}<small v-if="file.archived">archived</small></span></button>
        </div>
      </PartBox>
      <PartBox title="Is this a significant update?" about="Only say yes when there is something to see."><BumpChoice v-model="form.significant" /></PartBox>
      <h3 class="upd-optional">Optional</h3>
      <div class="upd-folds">
        <FoldRow title="Title" :about="`Without one it is called &quot;Version ${version || example}&quot;.`" :value="title"><input v-model="form.title" type="text" aria-label="Title" /></FoldRow>
        <FoldRow title="Blurb" about="A text below the changes, for a story about the update or what does not fit in a list." :value="plainText(form.text) || (form.text && 'Filled in')">
          <TextPad ref="pad" v-model="form.text" label="Blurb" :start="before.text" exact />
        </FoldRow>
      </div>
    </div>
    <template #foot>
      <div v-if="asking && open.length" class="upd-ask" role="alert">
        <h3>Before you post</h3>
        <ul>
          <li v-for="one in open" :key="one.name"><button type="button" class="link" @click="goTo(one)">{{ one.name }}</button><span class="muted">{{ one.why }}</span></li>
        </ul>
        <div><button ref="fill" type="button" class="btn main" @click="goTo(open[0]!)">Fill it in</button><button type="button" class="btn" :disabled="looking || empty" @click="send">Post without it</button></div>
      </div>
      <div class="upd-send">
        <p v-if="failed" role="alert" class="bad">{{ failed }}</p>
        <p v-else-if="busy" class="muted" role="status">Your update is on its way…</p>
        <p v-else-if="unkept" class="muted" role="status">This browser keeps nothing for GameBanana, so this is gone when you close it.</p>
        <button type="button" class="btn main" :disabled="busy || looking || empty" @click="ask"><Icon name="upload" />{{ version ? `Post version ${version}` : 'Post update' }}</button>
      </div>
    </template>
  </ModalBox>
</template>
