<script setup lang="ts">
import { computed, nextTick, onMounted, useId, useTemplateRef, watch } from 'vue';
import { gb } from '../../origin';
import Icon from '../Icon.vue';
import ConfirmButton from '../post/ConfirmButton.vue';
import FoldRow from '../posting/FoldRow.vue';
import PartBox from '../posting/PartBox.vue';
import { FIELDS } from './fields';
import { provideHelp } from './fields/useHelp';
import { isRequired, type PartKey, PARTS, withoutGone } from './parts';
import { isMain, stepOf } from './steps';
import { useForm } from './useForm';

/** One part of the post, with its field and everything there is to say about it. */
const props = defineProps<{
  part: PartKey;
  /** When it is taken out, and with that also gone from the page. That is too late for an event. */
  whenGone: () => void;
  /** On its own in a box, so never as one line. */
  boxed?: boolean;
}>();
const form = useForm();
const { values, copy, said, open, advice, whyOf, todo, tried, unfolded, target, game, shown } = form;

const info = PARTS[props.part];
const field = FIELDS[props.part];
const isOpen = computed(() => props.boxed || isMain(props.part, copy.value));
const must = computed(() => isRequired(props.part, copy.value));
const isMissing = computed(() => open.value.includes(props.part));
const better = computed(() => advice.value.find(({ part }) => part === props.part)?.why ?? '');
const isFilled = computed(() => info.filled(values.value, copy.value));
/** Something else is open here, such as what GameBanana said. */
const isOpenStill = computed(() => todo.value.some(({ id }) => id === props.part));
const messages = computed(() => info.ids.map((id) => said.value[id]).filter(Boolean));
/** What is required only shows that, and its check as soon as it is there. The advice stands below the field. */
const mark = computed(() => (isMissing.value ? 'needed' : must.value ? (messages.value.length ? undefined : 'done') : better.value ? 'wanted' : isOpenStill.value || (props.boxed && !isFilled.value) ? undefined : 'done'));

/** These say something about what is being typed. The others only matter to who goes on without them. */
const LIVE: PartKey[] = ['title', 'body', 'install', 'reqs'];
const tip = computed(() => (props.part === 'license' || tried.has(stepOf(props.part)) || (LIVE.includes(props.part) && isFilled.value) ? better.value : ''));

const left = computed(() => (isMissing.value ? withoutGone(props.part, values.value, copy.value) : values.value));
/** GameBanana has no place for what is filled in here. */
const isGone = computed(() => left.value !== values.value);
/** What is filled in halfway only stops who goes on with it. */
const why = computed(() => (isGone.value || (isMissing.value && isFilled.value && tried.has(stepOf(props.part))) ? whyOf(props.part) : ''));

const id = useId();
/** The ids of what stands here about the field. */
const described = computed(() => [...messages.value.map((_, i) => `${id}-said-${i}`), why.value && `${id}-why`, tip.value && `${id}-tip`].filter(Boolean).join(' '));
provideHelp(computed(() => (field?.several ? {} : { 'aria-describedby': described.value || undefined, 'aria-required': must.value ? 'true' : undefined })));

const box = useTemplateRef('box');
async function takeOut(): Promise<void> {
  values.value = left.value;
  await nextTick();
  if (box.value) box.value.focus();
  else props.whenGone();
}

const MORE: Partial<Record<PartKey, [name: string, path: string]>> = {
  category: ['Is the right one missing?', `/modcats/add?gameid=${game.id}`],
  port: ['Games you may port from', '/wikis/755'],
  paid: ['The rules for paid mods', '/wikis/2374'],
};
const more = MORE[props.part];
const unfold = computed({ get: () => unfolded.has(props.part), set: (to) => void (to ? unfolded.add(props.part) : unfolded.delete(props.part)) });

const meet = () => target.value?.part === props.part && box.value?.focus();
onMounted(meet);
watch(target, meet, { flush: 'post' });
</script>

<template>
  <component :is="isOpen ? PartBox : FoldRow" ref="box" v-bind="isOpen ? { title: info.title, mark } : { title: info.title, value: shown(part), quiet: !isFilled, hint: part === 'media' ? 'Recommended' : '', open: unfold, 'onUpdate:open': (to: boolean) => (unfold = to) }">
    <template #about>{{ info.about }}<template v-if="more">{{ ' ' }}<a class="link" target="_blank" :href="gb(more[1])">{{ more[0] }}</a></template></template>
    <p v-for="(message, i) in messages" :id="`${id}-said-${i}`" :key="message" role="alert" class="bad add-said">{{ message }}</p>
    <div v-if="why" role="alert" class="bad add-said">
      <span :id="`${id}-why`">{{ why }}</span>
      <ConfirmButton v-if="isGone" class="link" sure="Really take it out?" @yes="takeOut">Take it out</ConfirmButton>
    </div>
    <p v-if="!field" class="muted">This part is not here yet.</p>
    <div v-else-if="field.several" role="group" :aria-label="info.title" :aria-describedby="[must && `${id}-must`, described].filter(Boolean).join(' ') || undefined">
      <span v-if="must" :id="`${id}-must`" hidden>Required</span>
      <component :is="field.is" v-bind="field.props" />
    </div>
    <component :is="field.is" v-else v-bind="field.props" />
    <p v-if="tip" :id="`${id}-tip`" class="add-tip"><Icon name="lightbulb" />{{ tip }}</p>
  </component>
</template>
