<script setup lang="ts">
import { computed, nextTick, onMounted, useTemplateRef, watch } from 'vue';
import { gb } from '../../origin';
import { account, reloadAccount } from '../account';
import Icon from '../Icon.vue';
import ModalBox from '../post/ModalBox.vue';
import '../post/post.css';
import '../posting/posting.css';
import CheckStep from './CheckStep.vue';
import FormFoot from './FormFoot.vue';
import { formHref } from './kinds';
import PartRow from './PartRow.vue';
import { isThere, PARTS, STEPS } from './parts';
import SendNote from './SendNote.vue';
import { CHECK, isMain } from './steps';
import UnknownRow from './UnknownRow.vue';
import { useDrops } from './useDrops';
import { type Begin, startForm } from './useForm';
import { useSending } from './useSending';
import { othersIn } from './useTodo';

/** The steps of one post. Another post gets another one of these. */
const props = defineProps<{ begin: Begin }>();
const emit = defineEmits<{ /** Something was filled in. */ begun: []; /** For someone else than who began this one. */ again: [] }>();

const form = startForm(props.begin);
const { model, account: me, game, values, copy, step, opening, reopen, todo, seen, kept, target, mayLeave, leaving, leaveNow } = form;
const { phase, outcome } = useSending(form);
/** What goes out is what was there at the click, so nothing can be changed meanwhile. */
const isLocked = computed(() => phase.value !== '');
const { drop, paste } = form.attached;
useDrops({ drop: (...given) => isLocked.value || drop(...given), paste: (...given) => isLocked.value || paste(...given) });
watch(() => props.begin.game, (now) => Object.assign(game, now));
watch(() => kept.value !== null, (has) => has && emit('begun'));

const original = `${formHref(model, game.id)}&bgbui=original`;
const now = computed(() => STEPS[step.value]!);
const parts = computed(() => now.value.parts.filter((part) => isThere(part, values.value, copy.value)));
const main = computed(() => parts.value.filter((part) => isMain(part, copy.value)));
const rest = computed(() => parts.value.filter((part) => !isMain(part, copy.value)));
const others = computed(() => (now.value.title === 'Settings' ? othersIn(values.value, copy.value, original) : []));
/** The first part says the same. */
const isNamed = computed(() => parts.value[0] !== undefined && PARTS[parts.value[0]].title === now.value.title);

/** How far each step is. */
const marks = computed(() => STEPS.map(({ parts }, i) => {
  if (i === CHECK) return '';
  if (todo.value.some((one) => one.step === i)) return seen.has(i) ? 'open' : '';
  return seen.has(i) || parts.some((part) => isThere(part, values.value, copy.value) && isMain(part, copy.value)) ? 'done' : '';
}));
/** It says itself who is logged in. */
const isOther = computed(() => outcome.value?.is === 'stopped' && (outcome.value.why === 'login' || outcome.value.why === 'account'));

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
</script>

<template>
  <SendNote :original="original" />
  <template v-if="isOther" />
  <div v-else-if="!account?.id || opening.is === 'login'" class="upd-note" role="alert">
    <p>You are logged out. What you filled in stays here. Log in in another tab, and go on here after that.</p>
    <a class="btn" target="_blank" :href="gb('/members/account/login')">Log in</a>
    <button type="button" class="btn" @click="reloadAccount().then(() => account?.id === me && reopen())">I am logged in</button>
  </div>
  <div v-else-if="account.id !== me" class="upd-note" role="alert">
    <p>You are logged in with another account now. This post belongs to the account that began it, so log in with that one to go on.</p>
    <button type="button" class="btn" @click="mayLeave(() => emit('again')) && emit('again')">Start a new post</button>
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
    <button type="button" class="btn" @click="reopen">Try again</button>
    <a class="btn" target="_blank" :href="original">Use GameBanana's own form</a>
  </div>

  <ol ref="list" class="add-steps" aria-label="Steps" :inert="isLocked || undefined">
    <li v-for="(one, i) in STEPS" :key="one.title">
      <button type="button" :aria-current="i === step ? 'step' : undefined" :title="{ done: 'Complete', open: 'Something is still open here', '': undefined }[marks[i]!]" @click="step = i"><span :class="marks[i] && `is-${marks[i]}`"><Icon v-if="marks[i] === 'done'" name="check" /><template v-else>{{ i + 1 }}</template></span>{{ one.title }}</button>
    </li>
  </ol>

  <div :key="step" class="add-step" :inert="isLocked || undefined">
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
    <CheckStep v-if="step === CHECK" :original="original" />
  </div>
  <FormFoot />
  <div v-if="leaving" class="post">
    <ModalBox title="Leave this page?" @close="leaving = null">
      <p>{{ leaving.why }}</p>
      <div class="add-leave"><button type="button" class="btn main" autofocus @click="leaving = null">Stay here</button><button type="button" class="btn" @click="leaveNow">Leave</button></div>
    </ModalBox>
  </div>
</template>
