<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { addUpdate, editUpdate, emptyUpdate, filesOf, formOf, loadFileChoices, type UpdateForm, WITH_FILES } from '../../api/logs';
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
import { clashesOf, type Edits, editsOf, newerOf, settled } from './edits';
import FoldRow from './FoldRow.vue';
import PartBox from './PartBox.vue';
import './posting.css';
import { nextVersions, readLines } from './suggest';

const props = defineProps<{
  /** The one to change. Without it, a new one is added. */
  update?: Update;
  /** Puts the changed one in the list. */
  replace?: (update: Update) => void;
}>();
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
/** What is kept of a change. */
interface Kept extends Edits {
  pasted: string;
}
/** The update as it is on GameBanana. Nothing for a new one. */
const there = shallowRef(props.update && formOf(props.update));
/** What each part of the form began from. */
const from = shallowRef(there.value);
const start = (): Filled => ({ ...emptyUpdate(), files: null, ...there.value, auto: null, pasted: '' });
const form = ref(start());

const { data: updates, failed: unlisted } = useFirstPage(() => listKey, () => updateList(post.model, post.id), () => !props.update);
const latest = computed(() => updates.value?.items[0]);
const versions = computed(() => {
  if (props.update || (!updates.value && !unlisted.value)) return [];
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
/** Also those that someone else took out meanwhile. */
const ofUpdate = computed(() => [...new Set([...(from.value?.files ?? []), ...(there.value?.files ?? [])])]);
const names = new Map<number, string>();
function learnNames(): void {
  if (props.update) for (const { id, name } of filesOf(props.update)) names.set(id, name);
}
learnNames();
const files = computed(() => {
  const chosen = form.value.files ?? auto.value;
  // A file can be gone since it was chosen. Those that were in the update stay in it.
  return choices.value ? chosen.filter((id) => ofUpdate.value.includes(id) || choices.value!.some((file) => file.id === id)) : chosen;
});
const shownFiles = computed(() => {
  const here = (choices.value ?? []).map((file) => ({ id: file.id, name: file.name, note: file.archived ? 'archived' : '' }));
  const gone = ofUpdate.value.filter((id) => !here.some((file) => file.id === id));
  return [...here, ...gone.map((id) => ({ id, name: names.get(id) ?? `File ${id}`, note: 'no longer on the post' }))];
});
/** Until this is known, posting could leave out files that belong to it. */
const looking = computed(() => !props.update && withFiles && ((!choices.value && !fileless.value) || (!updates.value && !unlisted.value)));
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
const filled = computed((): UpdateForm => ({ ...form.value, files: files.value }));
const edits = computed((): Edits => (there.value ? editsOf(filled.value, from.value!, there.value) : { now: {}, was: {} }));
/** Whether there is nothing to send. */
const idle = computed(() => (there.value ? !Object.keys(edits.value.now).length && !readLines(form.value.pasted).length : empty.value));
/** What is recommended and not filled in. */
const open = computed(() => [
  ...(version.value ? [] : [{ part: versionPart, name: 'Version', why: 'Without it, people cannot see that there is something newer.' }]),
  ...(told.value ? [] : [{ part: changesPart, name: 'What changed', why: 'Say in one line what is different.' }]),
]);

const ready = ref(false);
/** What was kept when this opened. */
const found = shallowRef<Draft<Filled | Kept> | null>(null);
/** When this went to GameBanana without an answer, or 0. */
let sentAt = 0;
/** What is kept now, and since when. */
let written = '';
let writtenAt = 0;
/** It is on GameBanana, so nothing is kept any more. */
let done = false;
const unkept = ref(false);

async function keep(): Promise<void> {
  if (done) return;
  if (there.value) from.value = settled(filled.value, from.value!, there.value);
  if (there.value && idle.value) {
    // GameBanana has it as it is here, so nothing is on its way.
    sentAt = 0;
    found.value = null;
  }
  const changed = !idle.value;
  const value: Filled | Kept = there.value ? { ...edits.value, pasted: form.value.pasted } : form.value;
  const text = JSON.stringify(value);
  if (text !== written) writtenAt = now();
  written = text;
  // The browser cannot keep what Vue watches, so it gets a copy.
  const draft = changed || sentAt ? { at: sentAt || writtenAt, sent: sentAt > 0, value: JSON.parse(text) } : null;
  unkept.value = !(await keepDraft(me, place, draft)) && changed;
}
watch(form, () => ready.value && keep(), { deep: true, flush: 'sync' });

const body = useTemplateRef('body');
/** The text that the field for it was drawn with. It is only read then, so another one draws it anew. */
const drawn = ref(form.value.text);
/** Takes over what is newer on GameBanana, but never where someone is typing. */
function follow(): void {
  if (!there.value) return;
  const busy = (body.value?.getRootNode() as ShadowRoot | undefined)?.activeElement?.closest<HTMLElement>('[data-part]')?.dataset.part;
  const newer = newerOf(filled.value, from.value!, there.value, busy);
  if (!Object.keys(newer).length) return;
  from.value = { ...from.value!, ...newer };
  form.value = { ...form.value, ...newer };
  drawn.value = newer.text ?? drawn.value;
}
watch(() => props.update, (update) => {
  // What GameBanana made of it is for the list, and not for a dialog that closes.
  if (done || !update) return;
  learnNames();
  there.value = formOf(update);
  follow();
  // What was changed here can be there by now.
  if (ready.value) keep();
}, { flush: 'sync' });
/** What came in while someone was in a part. The focus is only at its next place a moment later. */
const onLeave = () => setTimeout(follow);

function take({ at, sent, value }: Draft<Filled | Kept>): void {
  if (sent) sentAt = at;
  written = JSON.stringify(value);
  writtenAt = at;
  if (!('was' in value)) return void (form.value = { ...form.value, ...value });
  from.value = { ...from.value!, ...value.was };
  form.value = { ...form.value, ...value.now, pasted: value.pasted };
  from.value = settled(filled.value, from.value, there.value!);
}
onMounted(async () => {
  found.value = await readDraftOf<Filled | Kept>(me, place);
  if (found.value) take(found.value);
  // All of it is on GameBanana by now.
  if (found.value && there.value && idle.value) keep();
  ready.value = true;
  await nextTick();
  versionPart.value?.focus();
});
const note = computed(() => {
  const said: string[] = [];
  if (found.value) said.push(found.value.sent ? `This was on its way ${longAgo(found.value.at)}, without an answer.` : `You were writing this ${longAgo(found.value.at)}.`);
  if (found.value?.sent && !there.value) said.push('Look at the updates of this post before you post it again.');
  const clashes = there.value ? clashesOf(edits.value.was, there.value) : [];
  if (clashes.length) said.push(`Also changed on GameBanana since then: ${clashes.join(', ')}. Saving this replaces that.`);
  return said.join(' ');
});
/** Another number draws all parts anew. */
const round = ref(0);
async function startOver(): Promise<void> {
  sentAt = 0;
  failed.value = '';
  asking.value = false;
  found.value = null;
  form.value = start();
  drawn.value = form.value.text;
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
  let changed: Update | null = null;
  try {
    if (props.update) changed = await editUpdate(props.update, { ...there.value!, ...edits.value.now });
    else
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
  done = true;
  await keepDraft(me, place, null);
  if (changed) props.replace?.(changed);
  else change({ updates: post.updates + 1 });
}, () => [keys.post(post.model, post.id)]);

async function send(): Promise<void> {
  asking.value = false;
  lines.value!.finish();
  if (pad.value) form.value.text = pad.value.finish();
  const worked = await run();
  // Without a clear answer, the list tells whether it is there.
  if (worked || sentAt) askAgain([listKey]);
  if (!worked) return;
  say(props.update ? 'The update is changed.' : 'Your update is posted.');
  emit('close');
}
async function ask(): Promise<void> {
  lines.value!.finish();
  if (props.update || !open.value.length) return send();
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
  <ModalBox :title="update ? 'Change this update' : 'Add update'" wide :locked="busy" @close="$emit('close')">
    <div v-if="ready" ref="body" :key="round" :inert="busy" @focusout="onLeave">
      <div v-if="note" class="upd-note">
        <p role="status">{{ note }}</p>
        <ConfirmButton class="btn" sure="Throw this away?" @yes="startOver">Start over</ConfirmButton>
      </div>
      <PartBox ref="versionPart" title="Version" about="Only on this update. The version of the post itself is under Edit." :mark="update ? undefined : version ? 'done' : 'wanted'">
        <div class="upd-chips">
          <input v-model="form.version" type="text" aria-label="Version" data-part="version" maxlength="15" :placeholder="example" />
          <button v-for="one in versions" :key="one.version" type="button" :aria-pressed="one.version === version" @click="form.version = one.version">{{ one.version }}, {{ one.about }}</button>
        </div>
      </PartBox>
      <PartBox ref="changesPart" title="What changed" :about="update ? 'One line for each change.' : 'One line for each change, so people can see whether they want it.'" :mark="update ? undefined : told ? 'done' : 'wanted'">
        <ChangeLines ref="lines" v-model="form.changes" v-model:pasted="form.pasted" />
      </PartBox>
      <PartBox v-if="withFiles && (!choices || shownFiles.length)" title="Files" about="The files that belong to this update.">
        <PartFailed v-if="fileless" what="The files of this post" @retry="retry" />
        <p v-else-if="!choices" class="muted" role="status">Looking for the files…</p>
        <div v-else class="upd-chips" data-part="files">
          <button v-for="file in shownFiles" :key="file.id" type="button" :aria-pressed="files.includes(file.id)" @click="toggle(file.id)"><Icon v-if="files.includes(file.id)" name="check" /><span>{{ file.name }} <small v-if="file.note">{{ file.note }}</small></span></button>
        </div>
      </PartBox>
      <PartBox title="Is this a significant update?" about="Only say yes when there is something to see."><BumpChoice data-part="significant" v-model="form.significant" /></PartBox>
      <h3 class="upd-optional">Optional</h3>
      <div class="upd-folds">
        <FoldRow title="Title" :about="`Without one it is called &quot;Version ${version || example}&quot;.`" :value="title"><input v-model="form.title" type="text" aria-label="Title" data-part="title" /></FoldRow>
        <FoldRow title="Blurb" about="A text below the changes, for a story about the update or what does not fit in a list." :value="plainText(form.text) || (form.text && 'Filled in')">
          <TextPad :key="drawn" ref="pad" v-model="form.text" label="Blurb" :start="drawn" exact data-part="text" />
        </FoldRow>
      </div>
    </div>
    <template #foot>
      <div v-if="asking && open.length" class="upd-ask" role="alert">
        <h3>Before you post</h3>
        <ul>
          <li v-for="one in open" :key="one.name"><button type="button" class="link" @click="goTo(one)">{{ one.name }}</button><span class="muted">{{ one.why }}</span></li>
        </ul>
        <div><button ref="fill" type="button" class="btn main" @click="goTo(open[0]!)">Fill it in</button><button type="button" class="btn" :disabled="looking || idle" @click="send">Post without it</button></div>
      </div>
      <div class="upd-send">
        <p v-if="failed" role="alert" class="bad">{{ failed }}</p>
        <p v-else-if="busy" class="muted" role="status">Your update is on its way…</p>
        <p v-else-if="unkept" class="muted" role="status">This browser keeps nothing for GameBanana, so this is gone when you close it.</p>
        <button type="button" class="btn main" :disabled="busy || looking || idle" @click="ask"><template v-if="update">Save</template><template v-else><Icon name="upload" />{{ version ? `Post version ${version}` : 'Post update' }}</template></button>
      </div>
    </template>
  </ModalBox>
</template>
