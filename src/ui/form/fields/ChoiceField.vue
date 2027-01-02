<script setup lang="ts">
import { computed, useId } from 'vue';
import { KNOWN_CHOICES } from '../parts';
import { useHelp } from './useHelp';
import { usePlain } from './usePlain';

/** One of a few answers, each with what it does. */
const props = defineProps<{ id: string; label: string }>();

type Abouts = Record<string, string>;
const onOff = (on: string, off: string): Abouts => ({ true: on, false: off });
/** What the answers do that we know. */
const ABOUTS: Record<string, Abouts> = {
  PaidContent: { free: 'All of it is free.', freemium: 'Free here, with a paid version somewhere else.', paid: 'Only sold somewhere else.' },
  CommentsMode: {
    open: 'Anyone can comment.',
    buddies: 'Only you and your buddies.',
    creator: 'Only you, the people you credited, and the studio of a studio mod.',
    locked: 'Nobody new. What is there stays visible.',
    hidden: 'Nobody, and the comments that are there are hidden too.',
  },
  IssuesToggle: onOff('People can report problems on a tab of their own, and you can close them.', 'No Issues tab. Problems end up in the comments.'),
  DonateToggle: onOff('People see your donation methods. Without any, they get a PayPal button that uses the email address of your account.', 'No donate button.'),
  DonateRipeToggle: onOff("People can give you Ripe, GameBanana's paid membership. The button is only there while you do not have it.", 'No button.'),
  TableOfContentsToggle: onOff('The headings in your text become a list of links above it.', 'Just your text.'),
};
const known = computed(() => KNOWN_CHOICES[props.id]);
const { field, value } = usePlain(() => props.id, () => known.value?.first ?? '');
const help = useHelp();
/** The choices of GameBanana's form, once that is there. */
const answers = computed(() => (field.value?.options ?? known.value?.choices ?? []).map(([one, title]) => ({ one, title, about: ABOUTS[props.id]?.[one] })));
const name = useId();
</script>

<template>
  <div class="add-choices" role="radiogroup" v-bind="help" :aria-label="label">
    <label v-for="{ one, title, about } in answers" :key="one"><input v-model="value" type="radio" :name="name" :value="one" :aria-describedby="about ? `${name}-${one}` : undefined" :aria-label="title" /><span><b>{{ title }}</b><small v-if="about" :id="`${name}-${one}`">{{ about }}</small></span></label>
  </div>
</template>
