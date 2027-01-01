<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { addUpdate, editUpdate, emptyUpdate, filesOf, formOf, loadFileChoices, type UpdateForm, WITH_FILES, WITH_VERSION } from '../../api/logs';
import { nameOf, type Update, updateList } from '../../api/postLists';
import { type Draft, keepDraft, readDraftOf } from '../../drafts';
import { plainText } from '../../nav/html';
import { askAgain, askFirst } from '../../queries/changes';
import { keys } from '../../queries/keys';
import { account } from '../account';
import PartFailed from '../browse/PartFailed.vue';
import { type List, useFirstPage } from '../browse/useList';
import { useLoad } from '../browse/useLoad';
import TextPad from '../editor/TextPad.vue';
import { longAgo, now } from '../format';
import Icon from '../Icon.vue';
import ConfirmButton from '../post/ConfirmButton.vue';
import { editPage, usePost } from '../post/context';
import ModalBox from '../post/ModalBox.vue';
import { say } from '../post/toast';
import { refused, useAct } from '../post/useAct';
import BumpChoice from './BumpChoice.vue';
import ChangeLines from './ChangeLines.vue';
import { clashesOf, type Edits, editsOf, type Part } from './edits';
import FileChips from './FileChips.vue';
import FoldRow from './FoldRow.vue';
import PartBox from './PartBox.vue';
import './posting.css';
import { readLines, versionsFor } from './suggest';

const props = defineProps<{
  /** The one to change. Without it, a new one is added. */
  update?: Update;
  /** The list it is in. */
  list?: List<Update>;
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
  unclear: Part[];
  pasted: string;
}
/** The update as it was when the form began. What others change after that only counts when it is sent. */
const base = shallowRef(props.update);
const there = computed(() => base.value && formOf(base.value));
const newest = () => props.list?.items.value.find(({ key }) => key === props.update!.key) ?? base.value;
const start = (): Filled => ({ ...emptyUpdate(), files: null, ...there.value, auto: null, pasted: '' });
const form = ref(start());

const { data: updates, failed: unlisted } = useFirstPage(() => listKey, () => updateList(post.model, post.id), () => !props.update);
const latest = computed(() => updates.value?.items[0]);
const versions = computed(() => (props.update || (!updates.value && !unlisted.value) ? [] : versionsFor(post.version, latest.value?.version ?? '')));
const example = computed(() => versions.value.find((v) => v.about === 'something new')?.version ?? (post.version || '1.3'));

const withFiles = WITH_FILES.includes(post.model);
/** A question or a blog hardly has versions, so there it is only possible. */
const wantsVersion = withFiles || WITH_VERSION.includes(post.model);
const { data: choices, failed: fileless, retry } = useLoad((signal) => loadFileChoices(post.model, post.id, signal), () => [...keys.post(post.model, post.id), 'choices'], () => withFiles, true);
/** Those that came after the latest update most likely belong to this one, unless someone put them away already. */
const added = computed(() => (latest.value ? (choices.value ?? []).filter((file) => !file.archived && file.added > latest.value!.at).map((file) => file.id) : []));
const auto = computed(() => form.value.auto ?? added.value);
/** What someone else took out of the update while it was in a draft. */
const takenOut = shallowRef<number[]>([]);
const ofUpdate = computed(() => (base.value ? filesOf(base.value, takenOut.value) : []));
const files = computed({
  get: () => {
    const chosen = form.value.files ?? auto.value;
    // A file can be gone since it was chosen. Those that were in the update stay in it.
    return choices.value ? chosen.filter((id) => ofUpdate.value.some((file) => file.id === id) || choices.value!.some((file) => file.id === id)) : chosen;
  },
  set: (chosen) => (form.value.files = chosen),
});
const shownFiles = computed(() => {
  const here = (choices.value ?? []).map((file) => ({ ...file, note: file.archived ? 'archived' : '' }));
  const gone = ofUpdate.value.filter((file) => !here.some(({ id }) => id === file.id));
  return [...here, ...gone.map((file) => ({ ...file, archived: false, note: 'no longer on the post' }))];
});
/** Until this is known, posting could leave out files that belong to it. */
const looking = computed(() => !props.update && withFiles && ((!choices.value && !fileless.value) || (!updates.value && !unlisted.value)));

const versionPart = useTemplateRef('versionPart');
const changesPart = useTemplateRef('changesPart');
const lines = useTemplateRef('lines');
const version = computed(() => form.value.version.trim());
const title = computed(() => form.value.title.trim());
const told = computed(() => form.value.changes.some((line) => line.text.trim()));
const otherFiles = computed(() => form.value.files !== null && (files.value.length !== auto.value.length || files.value.some((id) => !auto.value.includes(id))));
const empty = computed(() => !version.value && !told.value && !title.value && !form.value.text && !otherFiles.value && !readLines(form.value.pasted).length);
/** What the changed parts were when that began. */
const was = shallowRef<Edits['was']>({});
/** Parts that went out without an answer. GameBanana can have them, so putting one back is a change too. */
const unclear = shallowRef<Part[]>([]);
const edits = computed((): Edits => (there.value ? editsOf({ ...form.value, files: files.value }, there.value, was.value, unclear.value) : { now: {}, was: {} }));
/** Whether there is nothing to send. */
const idle = computed(() => (there.value ? !Object.keys(edits.value.now).length && !readLines(form.value.pasted).length : empty.value));
/** What is recommended and not filled in. */
const open = computed(() => [
  ...(version.value || !wantsVersion ? [] : [{ name: 'Version', why: 'Without it, people cannot see that there is something newer.', go: () => versionPart.value!.focus() }]),
  ...(told.value ? [] : [{ name: 'What changed', why: 'Say in one line what is different.', go: () => (changesPart.value!.focus(), lines.value!.begin()) }]),
]);

const ready = ref(false);
/** What was kept when this opened. */
const found = shallowRef<Draft<Filled | Kept> | null>(null);
/** When this went to GameBanana without an answer, or 0. */
let sentAt = 0;
const unkept = ref(false);
/** Whether the browser has what was typed last. */
let stored = Promise.resolve(false);

function keep(): Promise<boolean> {
  was.value = edits.value.was;
  if (there.value && idle.value) {
    // GameBanana has it as it is here, so nothing is on its way.
    sentAt = 0;
    found.value = null;
  }
  const changed = !idle.value;
  const value: Filled | Kept = there.value ? { ...edits.value, unclear: unclear.value, pasted: form.value.pasted } : form.value;
  // The browser cannot keep what Vue watches, so it gets a copy.
  const draft = changed || sentAt ? { at: sentAt || now(), sent: sentAt > 0, value: JSON.parse(JSON.stringify(value)) } : null;
  stored = keepDraft(me, place, draft).then((worked) => {
    unkept.value = !worked && changed;
    return worked && changed;
  });
  return stored;
}
watch(form, () => ready.value && keep(), { deep: true, flush: 'sync' });
/** Puts the newest that is known in the form. */
function begin(): void {
  base.value = newest();
  takenOut.value = [];
  was.value = {};
  unclear.value = [];
  form.value = start();
}
/** `answered` tells whether GameBanana just said how the update is. */
function take({ at, sent, value }: Draft<Filled | Kept>, answered: boolean): void {
  if (sent) sentAt = at;
  if (!('was' in value)) return void (form.value = { ...form.value, ...value });
  takenOut.value = (value.was.files ?? []).filter((id) => value.now.files!.includes(id));
  form.value = { ...form.value, ...value.now, pasted: value.pasted };
  was.value = value.was;
  unclear.value = value.unclear.filter((part) => !answered || part in edits.value.now);
  was.value = edits.value.was;
}
onMounted(async () => {
  let answered = false;
  if (props.list) {
    answered = await askFirst(listKey);
    begin();
  }
  found.value = await readDraftOf<Filled | Kept>(me, place);
  if (found.value) {
    take(found.value, answered);
    stored = Promise.resolve(!idle.value);
  }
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
  begin();
  round.value++;
  await nextTick();
  versionPart.value!.focus();
}

const pad = useTemplateRef('pad');
const fill = useTemplateRef('fill');
const sendButton = useTemplateRef('sendButton');
const asking = ref(false);
watch(() => open.value.length, (left) => !left && (asking.value = false));

const { busy, failed, run } = useAct(async () => {
  const earlier = { sentAt, unclear: unclear.value, auto: form.value.auto };
  sentAt = now();
  unclear.value = Object.keys(edits.value.now) as Part[];
  // If the list is asked again, it no longer changes which files belong to this.
  form.value.auto = auto.value;
  await keep();
  let changed: Update | null = null;
  try {
    if (props.update) changed = await editUpdate(newest()!, { ...formOf(newest()!), ...edits.value.now });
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
      unclear.value = earlier.unclear;
      form.value.auto = earlier.auto;
      await keep();
    }
    throw error;
  }
  sentAt = 0;
  await keepDraft(me, place, null);
  if (changed) props.list?.change(changed);
  else change({ updates: post.updates + 1 });
}, () => [keys.post(post.model, post.id)]);

async function send(): Promise<void> {
  asking.value = false;
  lines.value!.finish();
  if (pad.value) form.value.text = pad.value.finish();
  const worked = await run();
  // Without a clear answer, the post tells whether it is there.
  if (worked || sentAt) askAgain([worked ? listKey : keys.post(post.model, post.id)]);
  if (!worked) {
    await nextTick();
    return sendButton.value?.focus();
  }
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
function goTo({ go }: (typeof open.value)[number]): void {
  asking.value = false;
  go();
}
async function leave(): Promise<void> {
  emit('close');
  if (await stored) say(props.update ? 'Your changes are kept here until you save them.' : 'Your update is kept here until you post it.');
}
</script>

<template>
  <ModalBox :title="update ? 'Change this update' : 'Add update'" wide :locked="busy" @close="leave">
    <p v-if="update && !ready" class="muted" role="status">Looking for newer changes…</p>
    <div v-if="ready" :key="round" :inert="busy">
      <div v-if="note" class="upd-note">
        <p role="status">{{ note }}</p>
        <ConfirmButton class="btn" sure="Throw this away?" @yes="startOver">Start over</ConfirmButton>
      </div>
      <PartBox ref="versionPart" title="Version" :about="WITH_VERSION.includes(post.model) ? 'Only on this update. The version of the post itself is under Edit.' : ''" :mark="update || !wantsVersion ? undefined : version ? 'done' : 'wanted'">
        <div class="upd-chips">
          <input v-model="form.version" type="text" aria-label="Version" maxlength="15" :placeholder="example" />
          <button v-for="one in versions" :key="one.version" type="button" :aria-pressed="one.version === version" @click="form.version = one.version">{{ one.version }}, {{ one.about }}</button>
        </div>
      </PartBox>
      <PartBox ref="changesPart" title="What changed" :about="update ? 'One line for each change.' : 'One line for each change, so people can see whether they want it.'" :mark="update ? undefined : told ? 'done' : 'wanted'">
        <ChangeLines ref="lines" v-model="form.changes" v-model:pasted="form.pasted" />
      </PartBox>
      <PartBox v-if="withFiles && (!choices || shownFiles.length)" title="Files" about="The files that belong to this update.">
        <!-- Who can add an update has the button Edit too. -->
        <template v-if="!update" #about>Choose the files that belong to this update. Is there a new one? Add it to your post first, under <a class="link" :href="editPage(post)">Edit</a>.</template>
        <PartFailed v-if="fileless" what="The files of this post" @retry="retry" />
        <p v-else-if="!choices" class="muted" role="status">Looking for the files…</p>
        <FileChips v-else v-model="files" :files="shownFiles" />
      </PartBox>
      <PartBox title="Is this a significant update?" about="Only say yes when there is something to see."><BumpChoice v-model="form.significant" /></PartBox>
      <h3 class="upd-optional">Optional</h3>
      <div class="upd-folds">
        <FoldRow title="Title" :about="`Without one it is called &quot;${nameOf({ name: '', version })}&quot;.`" :value="title"><input v-model="form.title" type="text" aria-label="Title" /></FoldRow>
        <FoldRow title="Blurb" about="A text below the changes, for a story about the update or what does not fit in a list." :value="plainText(form.text) || (form.text && 'Filled in')">
          <TextPad ref="pad" v-model="form.text" label="Blurb" :start="there?.text ?? ''" exact />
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
        <p v-else-if="ready && idle" class="muted">{{ update ? 'Nothing is changed yet.' : 'Nothing is filled in yet.' }}</p>
        <button ref="sendButton" type="button" class="btn main" :disabled="busy || looking || idle" @click="ask"><template v-if="update">Save</template><template v-else><Icon name="upload" />Post update</template></button>
      </div>
    </template>
  </ModalBox>
</template>
