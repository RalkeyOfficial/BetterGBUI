<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue';
import { viewHref } from '../../mode';
import { amount } from '../format';
import Icon from '../Icon.vue';
import AccessField from './AccessField.vue';
import { STEPS } from './parts';
import { CHECK, stepOf } from './steps';
import { useForm } from './useForm';
import { useSend } from './useSending';

/** The bar at the bottom: what is still needed, and the way through the steps. */
const { account: me, step, skipped, todo, tried, asking, kept, go, attached, copy, opening, sentAt } = useForm();
const { phase, outcome, post, cancel } = useSend();
const stops = computed(() => todo.value.filter(({ must }) => must));

const MOST = 3;
/** What is open in this step: first what GameBanana needs, then what makes it better. */
const here = computed(() => todo.value.filter((one) => one.step === step.value && (one.must || !skipped.value.includes(one.id))));
const soft = computed(() => here.value.filter(({ must }) => !must).map(({ id }) => id));
watch(() => here.value.length, (left) => !left && (asking.value = false));

const WENT = { picture: { part: 'pics', one: 'picture' }, file: { part: 'files', one: 'file' } } as const;
/** What was just dropped or pasted. Only someone who cannot see it has to hear that it came in the step on screen. */
const went = computed(() => attached.went.value.map(({ kind, count, refused }) => {
  const { part, one } = WENT[kind];
  return { part, title: STEPS[stepOf(part)]!.title, isHere: stepOf(part) === step.value, added: count ? amount(count, one) : '', refused };
}));
/** Another number draws it anew, because the same words once more are not read out. */
const round = ref(0);
watch(attached.went, () => round.value++);
const elsewhere = computed(() => went.value.filter(({ isHere }) => !isHere));
watch(step, () => (attached.went.value = []));

const foot = useTemplateRef('foot');
/** The page scrolls as if it ends above the bar, which is higher with a message in it. */
const clear = () => (document.documentElement.style.scrollPaddingBottom = `${foot.value!.offsetHeight}px`);
const watcher = new ResizeObserver(clear);
onMounted(() => {
  clear();
  watcher.observe(foot.value!);
});
onBeforeUnmount(() => {
  watcher.disconnect();
  document.documentElement.style.scrollPaddingBottom = '';
});

const fill = useTemplateRef('fill');
const nextButton = useTemplateRef('nextButton');
async function next(): Promise<void> {
  tried.add(step.value);
  if (asking.value || !here.value.length) return void step.value++;
  asking.value = true;
  await nextTick();
  fill.value?.focus();
}
const WAITS = { uploads: 'Waiting for your uploads. Your post goes out after that.', looking: 'Looking whether it is there already.', sending: 'Waiting for GameBanana. Keep this page open.' };
const mine = viewHref({ name: 'member', id: me, tab: 'submissions', part: '' });
/** Without GameBanana's form it says nowhere who can see the post. */
const noForm = computed(() => (copy.value ? '' : opening.value.is === 'loading' ? "Waiting for GameBanana's form." : "It can only be posted with GameBanana's form."));
const isHeld = computed(() => phase.value !== '' || (!stops.value.length && noForm.value !== ''));
function leaveOut(): void {
  skipped.value = [...skipped.value, ...soft.value];
  step.value++;
}
function close(): void {
  asking.value = false;
  nextButton.value?.focus();
}
</script>

<template>
  <footer ref="foot" class="add-foot">
    <div role="status">
      <p v-for="{ part, added } in went.filter(({ isHere, added }) => isHere && added)" :key="`${round} ${part}`" class="sr">{{ added }} added</p>
      <div v-if="elsewhere.length" class="add-went">
        <ul>
          <li v-for="{ part, title, added, refused } in elsewhere" :key="`${round} ${part}`"><template v-if="added">{{ added }} went to <button type="button" class="link" @click="go(part)">{{ title }}</button>. </template><span class="bad">{{ refused.join(' ') }}</span></li>
        </ul>
        <button type="button" class="add-act" aria-label="Close this message" title="Close" @click="attached.went.value = []"><Icon name="x" /></button>
      </div>
    </div>
    <div v-if="asking && here.length" class="upd-ask" role="alert" @keydown.escape="close">
      <h3>Before you go on</h3>
      <ul>
        <li v-for="{ id, title, why, must } in here" :key="id"><button type="button" class="link" @click="go(id)">{{ title }}</button><span :class="{ muted: !must }">{{ why }}</span></li>
      </ul>
      <div><button ref="fill" type="button" class="btn main" @click="go(here[0]!.id)">{{ here[0]!.act }}</button><button type="button" class="btn" @click="leaveOut">{{ soft.length === here.length ? 'Leave it out' : 'Go on, I will do it later' }}</button></div>
    </div>
    <div v-if="outcome?.is === 'missing' && stops.length" class="add-went add-lacks" role="alert">
      <p>{{ sentAt ? 'Nothing was sent this time.' : 'It is not posted yet.' }} It still needs <template v-for="({ id, need }, i) in stops" :key="id">{{ i === 0 ? '' : i === stops.length - 1 ? ' and ' : ', ' }}<button type="button" class="link" @click="go(id)">{{ need }}</button></template>.<template v-if="sentAt">{{ ' ' }}You sent it before without an answer, so that one may be posted. Look at <a class="link" target="_blank" :href="mine">your submissions</a>.</template></p>
      <button type="button" class="add-act" aria-label="Close this message" title="Close" @click="outcome = null"><Icon name="x" /></button>
    </div>
    <div class="add-bar">
      <p v-if="phase" class="add-needed add-waits"><Icon name="clock" />{{ WAITS[phase] }}{{ ' ' }}<button v-if="phase === 'uploads'" type="button" class="link" @click="cancel">Stop waiting</button></p>
      <p v-else-if="stops.length" class="add-needed"><span class="muted">Still needed: </span><template v-for="({ id, need }, i) in stops.slice(0, MOST)" :key="id">{{ i ? ', ' : '' }}<button type="button" class="link" @click="go(id)">{{ need }}</button></template><span v-if="stops.length > MOST" class="muted"> and {{ stops.length - MOST }} more</span></p>
      <p v-else-if="step === CHECK && noForm" class="add-needed add-waits" role="status"><Icon name="clock" />{{ noForm }}</p>
      <p v-else class="add-needed"><Icon name="circle-check" />Everything that is needed is there</p>
      <span class="sr" role="status">{{ phase && WAITS[phase] }}</span>
      <small v-if="kept !== null" role="status" :class="kept ? 'add-kept muted' : 'add-unkept'">{{ kept ? 'Kept on this computer' : 'This browser keeps nothing for GameBanana, so this is gone when you close it.' }}</small>
      <AccessField v-if="step === CHECK" :inert="phase !== '' || undefined" />
      <button v-if="step > 0" type="button" class="btn" :disabled="phase !== ''" @click="step--"><Icon name="chevron-left" />Back</button>
      <button v-if="step < CHECK" ref="nextButton" type="button" class="btn main" @click="next">Next: {{ STEPS[step + 1]!.title }}<Icon name="chevron-right" /></button>
      <button v-else type="button" class="btn main add-post" :aria-disabled="isHeld || undefined" :aria-busy="phase !== '' || undefined" @click="post"><Icon name="upload" />Post</button>
    </div>
  </footer>
</template>
