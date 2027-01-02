<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';
import { BY_OTHERS, forgetMe, HEADS, isMe, newHeading, newPerson, others, setWho, whoElse } from '../../../form/credits';
import { findMembers } from '../../../form/suggest';
import type { Heading, Person, PostValues } from '../../../form/values';
import { hasPerson } from '../../../form/write';
import { gb } from '../../../origin';
import { isFirst } from '../../firstClick';
import Icon from '../../Icon.vue';
import ConfirmButton from '../../post/ConfirmButton.vue';
import { useForm } from '../useForm';
import { type Order, useOrder } from '../useOrder';
import CardPick from './CardPick.vue';
import MoveButtons from './MoveButtons.vue';
import PasteList from './PasteList.vue';
import SuggestInput from './SuggestInput.vue';
import { useDrag } from './useDrag';
import { useLinks } from './useLinks';

/** Who made it, and everyone else in the credits, below headings. */
const { values, account, self } = useForm();
const WHO = [
  { value: 'me' as const, title: 'I made it', about: 'Only me' },
  { value: 'us' as const, title: 'I made it with others', about: 'You fill in who' },
  { value: 'them' as const, title: 'Someone else made it', about: 'You post it for them' },
];
const OTHERS = [
  { value: 'no' as const, title: 'No, all of it is ours or from this game', about: 'Nothing else to credit' },
  { value: 'yes' as const, title: 'Yes', about: 'Credit it under Included Work or Original Authors' },
];
const [ROLE, MY_ROLE] = ['What they made or did', 'What you made or did'];
const GRIP = '.add-grip';

const credits = computed(() => values.value.credits);
const everyone = computed(() => credits.value.flatMap(({ people }) => people));
const isMine = (one: Person) => isMe(one, account);
const mine = computed(() => everyone.value.filter(isMine));
const isLeftOut = computed(() => ['me', 'us'].includes(values.value.who) && !mine.value.length);
const isNameless = computed(() => mine.value.some(({ name }) => !name) && self.failed.value);

const heads = useOrder(credits);
const people = useOrder(() => credits.value.map(({ id, people }) => ({ id, items: people })));
const headRow = useDrag(heads, GRIP);
const personRow = useDrag(people, GRIP);
const { link, idOf, wrong } = useLinks<Person>();

const aboutOf = (name: string) => HEADS.find(([head]) => head === name.trim())?.[1] ?? '';
const free = computed(() => HEADS.filter(([head]) => !credits.value.some(({ name }) => name.trim() === head)));
const offers = computed(() => free.value.map(([name, about]) => ({ name, about })));
const nothing = async () => [];
const members = async (text: string, signal: AbortSignal) => (await findMembers(text, signal)).map((one) => ({ ...one, about: 'Member of GameBanana' }));
const nameOf = ({ me, name }: Person) => (me ? 'yourself' : name.trim() || 'this line');
const headOf = ({ name }: Heading) => name.trim() || 'this heading';
const under = ({ name }: Heading) => `under ${name.trim() || 'a heading without a name'}`;
const canMove = (one: Heading) => credits.value.length > 1 || one.people.length > 1;

/** What is still open, in the order of how much it is needed: a field of a row or heading by its id, or the question about others. */
const open = computed((): string => {
  const filled = everyone.value.filter(hasPerson);
  const nameless = filled.find((one) => !one.name.trim() && !isMine(one));
  if (nameless) return `name ${nameless.id}`;
  const heading = credits.value.find(({ name, people }) => !name.trim() && people.some(hasPerson));
  if (heading) return `heading ${heading.id}`;
  const list = credits.value.find(({ pasted }) => pasted?.trim());
  if (list) return `pasted ${list.id}`;
  if (!values.value.who) return '';
  const isAsked = !others(values.value, account).length;
  const lacks = !filled.length || (values.value.others === 'yes' && !whoElse(values.value, account).credited);
  const empty = lacks && everyone.value.findLast((one) => !hasPerson(one));
  if (empty) return `name ${empty.id}`;
  const stray = filled.find((one) => !one.member && wrong(one));
  if (stray) return `link ${stray.id}`;
  if (isAsked && (!values.value.others || lacks)) return 'others';
  const bare = filled.find((one) => !one.role.trim() && !isMine(one));
  return bare ? `role ${bare.id}` : '';
});
const startAt = (part: string, id: string) => open.value === `${part} ${id}` || undefined;

const box = useTemplateRef('box');
/** The first of these that is there gets the focus. */
async function focusOn(...selectors: string[]): Promise<void> {
  await nextTick();
  for (const selector of selectors) {
    const found = box.value!.querySelector<HTMLElement>(`${selector}:not(:disabled)`);
    if (found) return found.focus();
  }
}
const rowOf = (id: string) => `[data-id="${id}"]`;
const ADD = '.add-picks button';

const answer = (who: PostValues['who']) => who && setWho(values.value, who, self.me());
/** Saying "only me" again with others there is a choice, so this only follows when someone comes in. */
watch(() => whoElse(values.value, account).made, (has) => {
  if (has && values.value.who === 'me') values.value.who = 'us';
});
/** The arrow keys go through the answers, so only a click takes someone away from them. */
const isClick = ref(false);
function sayOthers(answer: PostValues['others']): void {
  values.value.others = answer;
  if (answer !== 'yes') return;
  if (whoElse(values.value, account).credited) return;
  const found = credits.value.find(({ name }) => BY_OTHERS.includes(name.trim()));
  if (found?.people.some((one) => !isMine(one))) return;
  const one = newPerson();
  if (found) found.people.push(one);
  else credits.value.push(newHeading('Included Work', [one]));
  if (isClick.value) void focusOn(`${rowOf(one.id)} input`);
}

function addHeading(name: string): void {
  const one = newHeading(name);
  credits.value.push(one);
  void focusOn(name ? `${rowOf(one.people[0]!.id)} input` : `${rowOf(one.id)} input`);
}
function removeHeading(at: number): void {
  credits.value.splice(at, 1);
  const next = credits.value[Math.min(at, credits.value.length - 1)];
  void focusOn(...(next ? [`${rowOf(next.id)} .add-head-out`] : []), ADD);
}
/** What goes with a heading that has something in it, or nothing. */
function lossOf({ people, pasted }: Heading): string {
  const count = people.filter(hasPerson).length;
  return [count && `${count} ${count === 1 ? 'name' : 'names'}`, pasted?.trim() && 'the pasted list'].filter(Boolean).join(' and ');
}

function addPerson(to: Heading): void {
  const one = newPerson();
  to.people.push(one);
  void focusOn(`${rowOf(one.id)} input`);
}
function removePerson(from: Heading, at: number): void {
  from.people.splice(at, 1);
  const next = from.people[Math.min(at, from.people.length - 1)];
  void focusOn(...(next ? [`${rowOf(next.id)} .add-out`] : []), `${rowOf(from.id)} .add-adds button`);
}
/** Another name is another person, so that is no member until one is chosen. */
function rename(one: Person, name: string): void {
  one.name = name;
  one.member = 0;
}
function choose(one: Person, { id }: { id: number }): void {
  one.member = id;
  if (id === account) forgetMe(values.value);
}
function addPasted(to: Heading, found: Person[]): void {
  to.people = [...to.people.filter(hasPerson), ...found];
  delete to.pasted;
  void focusOn(`${rowOf(found[0]!.id)} input`);
}
function closePaste(one: Heading): void {
  delete one.pasted;
  void focusOn(`${rowOf(one.id)} .add-adds button`);
}
/** A field of one line would make one name of a whole list. */
function onPaste(event: ClipboardEvent, to: Heading): void {
  const text = event.clipboardData?.getData('text/plain') ?? '';
  if (!/\S\s*[\r\n]\s*\S/.test(text) || (event.target as Element).matches('textarea')) return;
  event.preventDefault();
  to.pasted = [to.pasted?.trimEnd(), text.trim()].filter(Boolean).join('\n');
  void focusOn(`${rowOf(to.id)} .upd-paste textarea`);
}

/** In another list it is a new element, so the focus has to go there. */
function byButton(id: string, step: number): void {
  people.by(id, step);
  const button = (at: number) => `${rowOf(id)} .add-act:nth-of-type(${at})`;
  void focusOn(...(step < 0 ? [button(1), button(2)] : [button(2), button(1)]));
}
function byKey(order: Order, id: string, event: KeyboardEvent): void {
  const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
  if (!step) return;
  event.preventDefault();
  order.by(id, step);
  void focusOn(`${rowOf(id)} ${GRIP}`);
}
</script>

<template>
  <CardPick class="add-three" :modelValue="values.who" label="Who made it?" :options="WHO" @update:modelValue="answer" />
  <div v-if="values.who" ref="box">
    <p v-if="isNameless" role="alert" class="bad add-said add-credits-note">Your own name could not be loaded, and it is needed for the credits. <button type="button" class="link" @click="self.retry">Try again</button></p>
    <div v-if="credits.length" class="add-heads">
      <section v-for="(one, i) in credits" :key="one.id" v-bind="headRow(one.id)" :data-id="one.id" :aria-label="headOf(one)" @dragover="!one.people.length && people.over(one.id)" @paste="onPaste($event, one)">
        <div class="add-head-top">
          <button v-if="credits.length > 1" type="button" class="add-grip" :aria-label="`Move ${headOf(one)} with the arrow keys, now ${i + 1} of ${credits.length}`" title="Drag to move" @keydown="byKey(heads, one.id, $event)"><Icon name="grip-vertical" /></button>
          <SuggestInput v-model="one.name" class="add-head-name" label="Name of this heading" placeholder="Name of this heading" of="headings" :find="nothing" :known="offers" :data-start="startAt('heading', one.id)" />
          <span class="muted add-head-about">{{ aboutOf(one.name) }}</span>
          <span class="add-head-does">
            <MoveButtons v-if="credits.length > 1" :name="headOf(one)" :at="i" :count="credits.length" @move="heads.by(one.id, $event)" />
            <ConfirmButton v-if="lossOf(one)" class="add-act add-head-out" title="Remove this heading" :sure="`Remove with ${lossOf(one)}`" @yes="removeHeading(i)"><Icon name="trash-2" /><span class="sr">Remove {{ headOf(one) }}</span></ConfirmButton>
            <button v-else type="button" class="add-act add-head-out" title="Remove this heading" @click="isFirst($event) && removeHeading(i)"><Icon name="trash-2" /><span class="sr">Remove {{ headOf(one) }}</span></button>
          </span>
        </div>
        <ul v-if="one.people.length" class="add-crew">
          <li v-for="(person, at) in one.people" :key="person.id" v-bind="personRow(person.id)" :data-id="person.id" :aria-label="nameOf(person)">
            <button type="button" class="add-grip" :aria-label="`Move ${nameOf(person)} with the arrow keys, now ${at + 1} of ${one.people.length} ${under(one)}`" title="Drag to move" @keydown="byKey(people, person.id, $event)"><Icon name="grip-vertical" /></button>
            <b v-if="person.me" class="add-you">You</b>
            <SuggestInput v-else class="add-person-name" :modelValue="person.name" label="Name" placeholder="Name" of="members" :find="members" :data-start="startAt('name', person.id)" @update:modelValue="rename(person, $event)" @choose="choose(person, $event)" />
            <input v-model="person.role" type="text" class="add-person-role" :aria-label="person.me ? MY_ROLE : ROLE" :placeholder="person.me ? MY_ROLE : ROLE" :data-start="startAt('role', person.id)" />
            <a v-if="person.member" class="add-profile" target="_blank" :href="gb(`/members/${person.member}`)"><Icon name="user" />Links to {{ isMine(person) ? 'your' : 'their' }} profile</a>
            <input v-else class="add-person-link" v-bind="link(person)" aria-label="Link" placeholder="Link (optional)" :data-start="startAt('link', person.id)" />
            <span class="add-person-does">
              <MoveButtons v-if="canMove(one)" :name="nameOf(person)" :at="at" :count="one.people.length" :place="under(one)" :before="i > 0" :after="i < credits.length - 1" @move="byButton(person.id, $event)" />
              <button v-if="!person.me || mine.length > 1" type="button" class="add-act add-out" :aria-label="`Remove ${nameOf(person)}`" title="Remove" @click="isFirst($event) && removePerson(one, at)"><Icon name="x" /></button>
            </span>
            <p v-if="!person.member && wrong(person)" :id="idOf(person)" role="alert" class="bad add-stray">{{ wrong(person) }}</p>
          </li>
        </ul>
        <div class="add-adds">
          <button type="button" class="btn add-more" @click="addPerson(one)"><Icon name="plus" />Add<span class="sr"> someone {{ under(one) }}</span></button>
          <button v-if="one.pasted === undefined" type="button" class="link" @click="one.pasted = ''">Paste a list<span class="sr"> {{ under(one) }}</span></button>
        </div>
        <PasteList v-if="one.pasted !== undefined" :data-start="startAt('pasted', one.id)" v-model="one.pasted" :name="one.name.trim()" @add="addPasted(one, $event)" @close="closePaste(one)" />
      </section>
    </div>
    <p v-if="isLeftOut" role="status" class="add-tip"><Icon name="lightbulb" /><span>You made it, but you are not in the credits. <button type="button" class="link" @click="answer(values.who)">Add yourself</button></span></p>
    <p class="muted add-more-of">Add another heading</p>
    <div class="add-picks">
      <button v-for="[head, about] in free" :key="head" type="button" @click="addHeading(head)"><b><Icon name="plus" />{{ head }}</b><small>{{ about }}</small></button>
      <button type="button" @click="addHeading('')"><b><Icon name="plus" />Your own</b><small>Any name you want</small></button>
    </div>
    <template v-if="!others(values, account).length">
      <h4 class="add-sub">Is anything in it made by someone else?</h4>
      <p class="upd-about">Models, textures, sounds, code or programs. Also when they are free to use.</p>
      <CardPick :modelValue="values.others" label="Is anything in it made by someone else?" :options="OTHERS" :data-start="open === 'others' || undefined" @pointerdown="isClick = true" @keydown="isClick = false" @update:modelValue="sayOthers" />
    </template>
  </div>
</template>
