<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue';
import { others } from '../../../form/credits';
import { hasName, LICENSES, licenseOf, licenseText, shortText } from '../../../form/licenses';
import type { Right } from '../../../form/values';
import { halfLicense } from '../../../form/write';
import { keys } from '../../../queries/keys';
import { useLoad } from '../../browse/useLoad';
import TextPad from '../../editor/TextPad.vue';
import Icon from '../../Icon.vue';
import RichText from '../../post/RichText.vue';
import { useForm } from '../useForm';
import SegPick from './SegPick.vue';
import { useOptions } from './useOptions';

/** What others may do with it: a license with its text, and the short answers that follow from it. */
const { values, account, self } = useForm();
const now = computed(() => values.value.license);
const license = computed(() => licenseOf(now.value.id));
const isOwn = computed(() => now.value.id === 'own');

const NAMES: Record<Right, string> = { yes: 'Yes', no: 'No', ask: 'Ask me', only_if_same: 'If they allow the same' };
/** The questions of the checklist, in its order. */
const RIGHTS: [what: string, answers: Right[]][] = [
  ['Share it on other sites', ['yes', 'no', 'ask']],
  ['Change it and share that on GameBanana', ['yes', 'no', 'ask', 'only_if_same']],
  ['Change it and share that on another site', ['yes', 'no', 'ask', 'only_if_same']],
  ['Use parts of it in a mod on GameBanana', ['yes', 'no', 'ask', 'only_if_same']],
  ['Use parts of it in a mod on another site', ['yes', 'no', 'ask', 'only_if_same']],
  ['Use it to make money', ['yes', 'no', 'ask']],
  ['Use it in adult content', ['yes', 'no', 'ask']],
];
const optionsOf = useOptions('LicenseChecklist');
const rows = computed(() => RIGHTS.map(([what, answers], i) => {
  const says = license.value?.rights[i];
  const answer = now.value.rights[i] || says || '';
  const options = optionsOf(`[_aOptions][${i + 1}]`)?.map(([value, label]): [string, string] => [value, NAMES[value as Right] ?? label]) ?? answers.map((one): [string, string] => [one, NAMES[one]]);
  return { what, answer, options, says: says && says !== answer ? NAMES[says] : '' };
}));
const differing = computed(() => rows.value.filter(({ says }) => says).length);
const hasSame = computed(() => rows.value.some(({ options }) => options.some(([value]) => value === 'only_if_same')));
const isOpen = computed(() => isOwn.value && rows.value.some(({ answer }) => !answer));

const rightsOf = (id: string) => RIGHTS.map((_, i): Right | '' => licenseOf(id)?.rights[i] ?? '');
function choose(event: Event): void {
  const id = (event.target as HTMLSelectElement).value;
  const { rights, ownRights } = now.value;
  if (isOwn.value) now.value.ownRights = rights;
  Object.assign(now.value, { id, rights: (id === 'own' && ownRights) || rightsOf(id) });
  if (id) fillName();
}
/** Without a name the text is from nobody. */
function fillName(): void {
  if (!now.value.name.trim()) now.value.name = self.me().name;
}
/** Something in the license itself is not filled in. */
const isBare = computed(() => halfLicense(values.value) !== '');
const title = useTemplateRef('title');
async function putBack(): Promise<void> {
  now.value.rights = rightsOf(now.value.id);
  await nextTick();
  title.value!.focus();
}

const isLong = computed(() => license.value?.text === null);
const year = new Date().getFullYear();
const long = useLoad(() => licenseText(now.value.id, '', year), () => keys.kept('license', now.value.id), () => isLong.value);
const text = computed(() => shortText(now.value.id, now.value.name, year) ?? long.data.value);
const isRead = ref(false);
const isNameless = computed(() => hasName(now.value.id) && !now.value.name.trim() && self.failed.value);

const theirs = computed(() => {
  const all = others(values.value, account);
  return all.length ? `${all.slice(0, 2).join(' and ')}${all.length > 2 ? ` and ${all.length - 2} more` : ''} in your credits ${all.length > 1 ? 'have' : 'has'} their own rules` : '';
});
</script>

<template>
  <select class="add-license" :data-start="!isBare || undefined" aria-label="License" :value="now.id" @change="choose">
    <option value="">Choose a license</option>
    <optgroup v-for="[group, licenses] in LICENSES" :key="group" :label="group">
      <option v-for="one in licenses" :key="one.id" :value="one.id">{{ one.name }}</option>
    </optgroup>
  </select>
  <p v-if="license" class="add-license-about">{{ license.about }}</p>
  <p v-if="theirs" class="add-note-line"><Icon name="info" /><span>Your license is only about what you made. {{ theirs }}, and those can decide which license you may choose.</span></p>
  <template v-if="license">
    <label v-if="hasName(license.id)" class="add-license-name">Name in the license<input v-model="now.name" type="text" autocomplete="off" :data-start="isBare || undefined" @blur="fillName" /></label>
    <p v-if="isNameless" role="alert" class="bad">Your name could not be loaded, so type it yourself.</p>
    <TextPad v-if="isOwn" v-model="now.own" class="add-license-own" label="Text of your license" start="" exact :data-start="isBare || undefined" />
    <p v-else-if="isLong && long.failed.value" role="alert" class="bad add-license-text">The text of {{ license.name }} could not be loaded. Without it you cannot post with this license. <button type="button" class="link" @click="long.retry">Try again</button></p>
    <details v-else class="add-license-text" @toggle="isRead = ($event.target as HTMLDetailsElement).open">
      <summary>The text that goes on your post{{ isLong ? ' (complete)' : '' }}</summary>
      <div v-if="isRead" tabindex="0" role="region" :aria-label="`The text of ${license.name}`"><RichText v-if="text" :html="text" /><p v-else class="muted">Loading…</p></div>
    </details>
    <h4 ref="title" class="add-sub" tabindex="-1">License Checklist</h4>
    <p class="upd-about">The same in short answers on your post, for people who do not read licenses.{{ isOwn ? '' : ` Filled in for ${license.name}.` }}</p>
    <p class="muted add-may">Others may:</p>
    <ul class="add-asks add-rights">
      <li v-for="({ what, answer, options, says }, i) in rows" :key="what" :class="{ 'add-differs': says }">
        <span>{{ what }}<small v-if="says">{{ license.name }} says: {{ says }}</small></span>
        <SegPick :modelValue="answer" :label="what" :options="options" @update:modelValue="now.rights[i] = $event as Right" />
      </li>
    </ul>
    <p v-if="hasSame" class="muted add-note-line"><Icon name="info" /><span>“{{ NAMES.only_if_same }}” means that they have to give others the same permission with their version.</span></p>
    <p v-if="isOpen" class="muted add-note-line"><Icon name="info" /><span>Where you choose nothing, your post says "Ask", and "No" to making money with it.</span></p>
    <p v-if="differing" role="status" class="add-note-line add-differs"><Icon name="triangle-alert" /><span>{{ differing === 1 ? 'One answer differs' : `${differing} answers differ` }} from {{ license.name }}. People will not know which one counts. <button type="button" class="link" @click="putBack">Put back what the license says</button></span></p>
  </template>
</template>
