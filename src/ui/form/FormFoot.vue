<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch } from 'vue';
import Icon from '../Icon.vue';
import { PARTS, STEPS } from './parts';
import { CHECK } from './steps';
import { useForm } from './useForm';

/** The bar at the bottom: what is still needed, and the way through the steps. */
const { step, skipped, open, advice, whyOf, tried, asking, kept, go } = useForm();

const MOST = 3;
/** What is open in this step: first what GameBanana needs, then what makes it better. */
const here = computed(() => {
  const { parts } = STEPS[step.value]!;
  return [
    ...open.value.filter((part) => parts.includes(part)).map((part) => ({ part, why: whyOf(part), must: true })),
    ...advice.value.filter(({ part }) => parts.includes(part) && !skipped.value.includes(part)).map(({ part, why }) => ({ part, why, must: false })),
  ];
});
const soft = computed(() => here.value.filter(({ must }) => !must).map(({ part }) => part));
watch(() => here.value.length, (left) => !left && (asking.value = false));

const fill = useTemplateRef('fill');
const nextButton = useTemplateRef('nextButton');
async function next(): Promise<void> {
  tried.add(step.value);
  if (asking.value || !here.value.length) return void step.value++;
  asking.value = true;
  await nextTick();
  fill.value?.focus();
}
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
  <footer class="add-foot">
    <div v-if="asking && here.length" class="upd-ask" role="alert" @keydown.escape="close">
      <h3>Before you go on</h3>
      <ul>
        <li v-for="{ part, why, must } in here" :key="part"><button type="button" class="link" @click="go(part)">{{ PARTS[part].title }}</button><span :class="{ muted: !must }">{{ why }}</span></li>
      </ul>
      <div><button ref="fill" type="button" class="btn main" @click="go(here[0]!.part)">Fill it in</button><button type="button" class="btn" @click="leaveOut">{{ soft.length === here.length ? 'Leave it out' : 'Go on, I will do it later' }}</button></div>
    </div>
    <div class="add-bar">
      <p v-if="open.length" class="add-needed"><span class="muted">Still needed: </span><template v-for="(part, i) in open.slice(0, MOST)" :key="part">{{ i ? ', ' : '' }}<button type="button" class="link" @click="go(part)">{{ PARTS[part].need ?? PARTS[part].title }}</button></template><span v-if="open.length > MOST" class="muted"> and {{ open.length - MOST }} more</span></p>
      <p v-else class="add-needed"><Icon name="circle-check" />Everything that is needed is there</p>
      <small v-if="kept !== null" role="status" :class="kept ? 'add-kept muted' : 'add-unkept'">{{ kept ? 'Kept on this computer' : 'This browser keeps nothing for GameBanana, so this is gone when you close it.' }}</small>
      <button v-if="step > 0" type="button" class="btn" @click="step--"><Icon name="chevron-left" />Back</button>
      <button v-if="step < CHECK" ref="nextButton" type="button" class="btn main" @click="next">Next: {{ STEPS[step + 1]!.title }}<Icon name="chevron-right" /></button>
    </div>
  </footer>
</template>
