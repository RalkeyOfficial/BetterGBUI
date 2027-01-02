<script setup lang="ts">
import { computed, nextTick, useTemplateRef } from 'vue';
import { type EarlierNeed, earlierNeeds, findNeeds } from '../../../form/suggest';
import type { Need, NeedKind } from '../../../form/values';
import { keys } from '../../../queries/keys';
import { useLoad } from '../../browse/useLoad';
import { isFirst } from '../../firstClick';
import Icon from '../../Icon.vue';
import { hasLink, inWords, KINDS, kindOf, NEEDS, newNeed, wordsOf } from '../needs';
import { useForm } from '../useForm';
import { useOrder } from '../useOrder';
import MoveButtons from './MoveButtons.vue';
import SegPick from './SegPick.vue';
import SuggestInput from './SuggestInput.vue';
import { useDrag } from './useDrag';
import { useLinks } from './useLinks';

/** What people need besides the game. */
const { values, account } = useForm();
const ANSWERS = [
  { value: 'yes', title: 'Yes, it needs something', about: 'A mod loader, another mod, a setting' },
  { value: 'no', title: 'No, only the game', about: 'It works in a game without any mods' },
];
const needs = computed(() => values.value.requirements);
const order = useOrder(needs);
const row = useDrag(order);
const { link, isIn, idOf, wrong } = useLinks<Need>();
/** What is still open: a name, or a link that is none or not there. */
const isOpen = (one: Need, part: 'name' | 'link') => (part === 'name') === !one.name.trim() && (part === 'name' || wrong(one) !== '' || (!one.url.trim() && hasLink(one)));
const nameOf = ({ name, kind }: Need) => name.trim() || NEEDS[kind].title;
const same = (word: string): [string, string] => [word, word];

const { data: known } = useLoad(() => earlierNeeds(account), () => [...keys.member(account), 'earlier needs', 'of a form'], () => values.value.needs === 'yes');
const MOST = 8;
const earlier = computed(() => (known.value ?? []).filter((one) => !needs.value.some(({ name }) => name.trim().toLowerCase() === one.name.toLowerCase())).slice(0, MOST));
/** Those that are downloaded. */
const offers = computed(() => earlier.value.filter((one) => kindOf(one) === 'mod').map((one) => ({ ...one, about: 'From your earlier posts' })));

const list = useTemplateRef('list');
const picks = useTemplateRef('picks');
const chips = useTemplateRef('chips');
async function add(kind: NeedKind): Promise<void> {
  needs.value.push(newNeed(kind));
  await nextTick();
  list.value!.querySelector<HTMLElement>(':scope > li:last-child input')!.focus();
}
/** The focus goes to what comes in its place. */
function nextIn(box: HTMLElement | null, selector: string, at: number): void {
  const all = box?.querySelectorAll<HTMLElement>(selector);
  (all?.[Math.min(at, all.length - 1)] ?? picks.value!.querySelector('button')!).focus();
}
async function addEarlier(one: EarlierNeed, at: number): Promise<void> {
  const { name, url, level, state } = one;
  needs.value.push(newNeed(kindOf(one), { name, url, given: url !== '', ...(level && { level }), ...(state && { state }) }));
  await nextTick();
  nextIn(chips.value, 'button', at);
}
async function takeOut(at: number): Promise<void> {
  needs.value.splice(at, 1);
  await nextTick();
  nextIn(list.value, '.add-out', at);
}
/** A link that came with another suggestion goes away with it, and one that was typed stays. */
function choose(one: Need, { url, level, state }: { url: string } & Partial<EarlierNeed>): void {
  if (url || one.given) one.url = url;
  one.given = url !== '';
  if (level) one.level = level;
  if (state) one.state = state;
}
const at = (event: Event) => (event.target as HTMLSelectElement).selectedIndex;
</script>

<template>
  <div class="upd-cards" role="radiogroup" aria-label="Does it need anything besides the game?">
    <label v-for="one in ANSWERS" :key="one.value"><input v-model="values.needs" type="radio" name="needs" :value="one.value" :aria-label="one.title" /><span><b>{{ one.title }}</b><small>{{ one.about }}</small></span></label>
  </div>
  <template v-if="values.needs === 'yes'">
    <ul v-if="needs.length" ref="list" class="add-needs">
      <li v-for="(one, i) in needs" :key="one.id" v-bind="row(one.id)" :aria-label="nameOf(one)">
        <div class="add-need-top">
          <Icon :name="NEEDS[one.kind].icon" />
          <SuggestInput v-if="one.kind === 'mod'" v-model="one.name" label="Name" :placeholder="`${NEEDS.mod.title}, such as ${NEEDS.mod.example}`" of="requirements" :find="findNeeds" :known="offers" :data-start="isOpen(one, 'name') || undefined" @choose="choose(one, $event)" />
          <input v-else v-model="one.name" type="text" aria-label="Name" :placeholder="`${NEEDS[one.kind].title}, such as ${NEEDS[one.kind].example}`" :data-start="isOpen(one, 'name') || undefined" />
          <input v-if="one.kind !== 'setting' || one.url || isIn(one)" v-bind="link(one)" aria-label="Link" :placeholder="hasLink(one) ? 'Link to get it' : 'Link (optional)'" :data-start="isOpen(one, 'link') || undefined" @input="one.given = false" />
          <span class="add-need-does">
            <MoveButtons v-if="needs.length > 1" :name="nameOf(one)" :at="i" :count="needs.length" @move="order.by(one.id, $event)" />
            <button type="button" class="add-act add-out" :aria-label="`Remove ${nameOf(one)}`" title="Remove" @click="isFirst($event) && takeOut(i)"><Icon name="x" /></button>
          </span>
        </div>
        <p v-if="wrong(one)" :id="idOf(one)" role="alert" class="bad add-stray">{{ wrong(one) }}</p>
        <div class="add-need-is">
          <span>is <SegPick v-model="one.level" label="How much it is needed" :options="['Required', 'Recommended'].map(same)" /></span>
          <span v-if="wordsOf(one)">to be <SegPick v-model="one.state" label="What it has to be" :options="wordsOf(one)!.map(same)" /></span>
          <label v-if="NEEDS[one.kind].words.length > 1" class="add-need-words">Other words <select :value="wordsOf(one)!.join(' / ')" @change="one.state = inWords(one, at($event))"><option v-for="pair in NEEDS[one.kind].words" :key="pair[0]">{{ pair.join(' / ') }}</option></select></label>
        </div>
      </li>
    </ul>
    <p class="muted add-more-of">{{ needs.length ? 'Add another' : 'What does it need?' }}</p>
    <div ref="picks" class="add-picks">
      <button v-for="kind in KINDS" :key="kind" type="button" @click="add(kind)"><b><Icon name="plus" />{{ NEEDS[kind].title }}</b><small>{{ NEEDS[kind].about }}</small></button>
    </div>
    <div v-if="earlier.length" ref="chips" class="upd-chips add-earlier">
      <span class="muted">From your earlier posts:</span>
      <button v-for="(one, i) in earlier" :key="one.name" type="button" @click="addEarlier(one, i)"><Icon name="plus" />{{ one.name }}</button>
    </div>
  </template>
</template>
