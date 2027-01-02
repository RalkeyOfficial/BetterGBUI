<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, useTemplateRef, watch } from 'vue';
import { sendPost } from '../../form/send';
import { refusal, unknown } from '../../form/write';
import { gb } from '../../origin';
import { whoNow } from '../../session';
import { account, reloadAccount } from '../account';
import Icon from '../Icon.vue';
import '../posting/posting.css';
import FormFoot from './FormFoot.vue';
import { formHref } from './kinds';
import PartRow from './PartRow.vue';
import { isThere, PARTS, STEPS } from './parts';
import { ACCESS, CHECK, isMain } from './steps';
import UnknownRow from './UnknownRow.vue';
import { useDrops } from './useDrops';
import { type Begin, startForm } from './useForm';

/** The steps of one post. Another post gets another one of these. */
const props = defineProps<{ begin: Begin }>();
const emit = defineEmits<{ /** Something was filled in. */ begun: []; /** For someone else than who began this one. */ again: [] }>();

const form = startForm(props.begin);
const { model, account: me, game, values, copy, step, opening, reopen, open, advice, whyOf, seen, kept, target, go, mayLeave } = form;
useDrops(form.attached);
watch(() => props.begin.game, (now) => Object.assign(game, now));
watch(() => kept.value !== null, (has) => has && emit('begun'));

const original = `${formHref(model, game.id)}&bgbui=original`;
const now = computed(() => STEPS[step.value]!);
const parts = computed(() => now.value.parts.filter((part) => isThere(part, values.value, copy.value)));
const main = computed(() => parts.value.filter((part) => isMain(part, copy.value)));
const rest = computed(() => parts.value.filter((part) => !isMain(part, copy.value)));
const OURS = new Set([ACCESS, ...Object.values(PARTS).flatMap(({ ids }) => ids)]);
/** What we do not know: with a field here, only with one of GameBanana, and filled in but gone from the form. */
const others = computed(() => {
  const form = copy.value;
  if (now.value.title !== 'Settings' || !form) return [];
  const { simple, other } = unknown(form);
  const there = new Set([...simple, ...other].map(({ id }) => id));
  const gone = Object.keys(values.value.plain).filter((id) => !OURS.has(id) && !there.has(id) && refusal(form, values.value, id));
  return [...simple.map((part) => ({ id: part.id, part })), ...other.map((part) => ({ id: part.id, part, original })), ...gone.map((id) => ({ id }))];
});
/** The first part says the same. */
const isNamed = computed(() => parts.value[0] !== undefined && PARTS[parts.value[0]].title === now.value.title);

/** How far each step is. */
const marks = computed(() => STEPS.map(({ parts }, i) => {
  if (i === CHECK) return '';
  const all = parts.filter((part) => isThere(part, values.value, copy.value));
  const hasMain = all.some((part) => isMain(part, copy.value));
  const isOpen = all.some((part) => open.value.includes(part) || advice.value.some((one) => one.part === part));
  if (!isOpen) return hasMain || seen.has(i) ? 'done' : '';
  return hasMain && seen.has(i) ? 'open' : '';
}));
const todo = computed(() => [...open.value.map((part) => ({ part, why: whyOf(part) })), ...advice.value]);

const title = useTemplateRef('title');
const toTitle = () => title.value!.focus();
const list = useTemplateRef('list');
/** On a phone the steps do not all fit. */
async function showStep(): Promise<void> {
  await nextTick();
  const row = list.value;
  const item = row?.querySelector('[aria-current]')?.parentElement;
  if (row && item) row.scrollLeft = item.offsetLeft - row.offsetLeft - (row.clientWidth - item.clientWidth) / 2;
}
watch(step, showStep);
onMounted(showStep);

// Only in the test build, until the button Post is there. Posts what is on screen, and leaves the outcome on the page.
if (import.meta.env.MODE === 'test') {
  const post = async () => {
    const sent = await sendPost({ slug: 'mods', game: game.id, account: me, who: whoNow, values: values.value, done: form.uploaded }, new AbortController().signal);
    document.documentElement.dataset.testSent = JSON.stringify(sent);
  };
  document.addEventListener('bgbui:test-post', post);
  onUnmounted(() => document.removeEventListener('bgbui:test-post', post));
}
</script>

<template>
  <div v-if="!account?.id || opening.is === 'login'" class="upd-note" role="alert">
    <p>You are logged out. What you filled in stays here. Log in in another tab, and go on here after that.</p>
    <a class="btn" target="_blank" :href="gb('/members/account/login')">Log in</a>
    <button type="button" class="btn" @click="reloadAccount().then(() => account?.id === me && reopen())">I am logged in</button>
  </div>
  <div v-else-if="account.id !== me" class="upd-note" role="alert">
    <p>You are logged in with another account now. This post belongs to the account that began it, so log in with that one to go on.</p>
    <button type="button" class="btn" @click="mayLeave() && emit('again')">Start a new post</button>
  </div>
  <div v-else-if="opening.is === 'refused'" class="upd-note" role="alert">
    <p>GameBanana does not let you post here now. It says: {{ opening.said }}</p>
    <a v-if="opening.link" class="btn" target="_blank" rel="noopener" :href="opening.link.href">{{ opening.link.name }}</a>
    <button type="button" class="btn" @click="reopen">Try again</button>
  </div>
  <div v-else-if="opening.is === 'failed'" class="upd-note" role="alert">
    <p>GameBanana's form could not be loaded. You can go on here, but it is needed to post.</p>
    <button type="button" class="btn" @click="reopen">Try again</button>
    <a class="btn" target="_blank" :href="original">Use GameBanana's own form</a>
  </div>
  <div v-else-if="opening.is === 'strange'" class="upd-note" role="alert">
    <p>GameBanana changed its form, so you cannot post from here now. What you filled in stays here.</p>
    <a class="btn" target="_blank" :href="original">Use GameBanana's own form</a>
  </div>

  <ol ref="list" class="add-steps" aria-label="Steps">
    <li v-for="(one, i) in STEPS" :key="one.title">
      <button type="button" :aria-current="i === step ? 'step' : undefined" :title="{ done: 'Complete', open: 'Something is still open here', '': undefined }[marks[i]!]" @click="step = i"><span :class="marks[i] && `is-${marks[i]}`"><Icon v-if="marks[i] === 'done'" name="check" /><template v-else>{{ i + 1 }}</template></span>{{ one.title }}</button>
    </li>
  </ol>

  <div :key="step" class="add-step">
    <h2 ref="title" :class="{ sr: isNamed }" :data-focus="target ? undefined : ''" tabindex="-1">{{ now.title }}</h2>
    <p v-if="now.about" class="muted add-about">{{ now.about }}</p>
    <PartRow v-for="part in main" :key="part" :part="part" :whenGone="toTitle" />
    <template v-if="rest.length || others.length">
      <h3 v-if="main.length" class="upd-optional">Optional</h3>
      <div class="upd-folds">
        <PartRow v-for="part in rest" :key="part" :part="part" :whenGone="toTitle" />
        <UnknownRow v-for="one in others" :key="one.id" v-bind="one" :whenGone="toTitle" />
      </div>
    </template>
    <template v-if="step === CHECK">
      <section v-if="todo.length" class="add-open">
        <h3>{{ open.length ? 'Not ready yet' : 'You can post this, and it can still be better' }}</h3>
        <ul>
          <li v-for="{ part, why } in todo" :key="part"><span><b>{{ PARTS[part].title }}</b><small class="muted">{{ why }}</small></span><button type="button" class="btn" @click="go(part)">Fill in<span class="sr"> {{ PARTS[part].title }}</span></button></li>
        </ul>
      </section>
      <p v-else class="add-complete"><Icon name="circle-check" />Nothing is missing. This is a complete post.</p>
    </template>
  </div>
  <FormFoot />
</template>
