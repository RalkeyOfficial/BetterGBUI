<script setup lang="ts">
import { computed, useId } from 'vue';
import { usePlain } from './usePlain';

/** One of a few answers, each with what it does. */
const props = defineProps<{ id: string; label: string }>();

type Answer = [value: string, label: string, about: string];
const onOff = (on: string, off: string): Answer[] => [['true', 'Enabled', on], ['false', 'Disabled', off]];
/** What we know of the settings. Their choices come from GameBanana's form once that is there. */
const KNOWN: Record<string, { first: string; answers: Answer[] }> = {
  PaidContent: { first: 'free', answers: [['free', 'Free', 'All of it is free.'], ['freemium', 'Freemium', 'Free here, with a paid version somewhere else.'], ['paid', 'Paid', 'Only sold somewhere else.']] },
  CommentsMode: {
    first: 'open',
    answers: [
      ['open', 'Open', 'Anyone can comment.'],
      ['buddies', 'Buddies', 'Only you and your buddies.'],
      ['creator', 'Authors', 'Only you, the people you credited, and the studio of a studio mod.'],
      ['locked', 'Locked', 'Nobody new. What is there stays visible.'],
      ['hidden', 'Hidden', 'Nobody, and the comments that are there are hidden too.'],
    ],
  },
  IssuesToggle: { first: 'true', answers: onOff('People can report problems on a tab of their own, and you can close them.', 'No Issues tab. Problems end up in the comments.') },
  DonateToggle: { first: 'false', answers: onOff('People see your donation methods. Without any, they get a PayPal button that uses the email address of your account.', 'No donate button.') },
  DonateRipeToggle: { first: 'true', answers: onOff("People can give you Ripe, GameBanana's paid membership. The button is only there while you do not have it.", 'No button.') },
  TableOfContentsToggle: { first: 'false', answers: onOff('The headings in your text become a list of links above it.', 'Just your text.') },
};
const known = computed(() => KNOWN[props.id]);
const { field, value } = usePlain(() => props.id, () => known.value?.first ?? '');
const answers = computed((): Answer[] => {
  const ours = known.value?.answers ?? [];
  return field.value?.options.map(([one, label]): Answer => [one, label, ours.find(([value]) => value === one)?.[2] ?? '']) ?? ours;
});
const name = useId();
</script>

<template>
  <div class="add-choices" role="radiogroup" :aria-label="label">
    <label v-for="[one, title, about] in answers" :key="one"><input v-model="value" type="radio" :name="name" :value="one" :aria-describedby="about ? `${name}-${one}` : undefined" :aria-label="title" /><span><b>{{ title }}</b><small v-if="about" :id="`${name}-${one}`">{{ about }}</small></span></label>
  </div>
</template>
