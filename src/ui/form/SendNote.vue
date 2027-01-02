<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch } from 'vue';
import { loadProfile } from '../../api/profile';
import { viewHref } from '../../mode';
import { sectionOf } from '../../nav/sections';
import { gb } from '../../origin';
import { keys } from '../../queries/keys';
import { account, reloadAccount } from '../account';
import { useLoad } from '../browse/useLoad';
import { ACCESS, isOurs, PRIVATE } from './steps';
import { useForm } from './useForm';
import { nameOfPart } from './useTodo';
import { type Outcome, partBehind, useSend } from './useSending';

/** What came of Post, above the form. What is still missing stands in the bar. */
defineProps<{ /** GameBanana's own form. */ original: string }>();
const { account: me, model, values, copy, said, went, go } = useForm();
const { outcome, phase, post, postAnyway, lookAgain, isThis, isAnother } = useSend();

const now = computed(() => (outcome.value && outcome.value.is !== 'missing' ? (outcome.value as Exclude<Outcome, { is: 'missing' }>) : null));
const mine = computed(() => viewHref({ name: 'member', id: me, tab: 'submissions', part: '' }));
const isPrivate = computed(() => went.value?.isPrivate || values.value.plain[ACCESS] === PRIVATE);
/** What GameBanana said, as long as that part was not changed. */
const messages = computed(() => (now.value?.is === 'refused' ? now.value.parts.filter((id) => id in said.value).map((id) => ({ id, part: partBehind(id), title: nameOfPart(id, copy.value), said: said.value[id] })) : []));

const isOther = computed(() => now.value?.is === 'stopped' && (now.value.why === 'login' || now.value.why === 'account'));
const loadName = (id: () => number, wanted: () => boolean) => useLoad((signal) => loadProfile(id(), signal), () => [...keys.member(id()), 'profile'], wanted);
const maker = loadName(() => me, () => isOther.value);
const visitor = loadName(() => account.value?.id ?? 0, () => isOther.value && !!account.value?.id && account.value.id !== me);
const begunBy = computed(() => (maker.data.value ? `${maker.data.value.name} began this post` : 'Another account began this post'));
const loggedIn = computed(() => (account.value?.id ? `${visitor.data.value?.name ?? 'someone else'} is logged in now` : 'nobody is logged in now'));
// The right account is back.
watch(() => account.value?.id, (id) => id === me && isOther.value && (outcome.value = null));
watch(() => now.value?.is === 'refused' && !messages.value.length && !now.value.rest.length, (is) => is && (outcome.value = null));

const box = useTemplateRef('box');
watch(now, async (is) => {
  if (!is) return;
  await nextTick();
  box.value?.scrollIntoView({ block: 'center' });
  // The first part that was refused has it already.
  if (is.is !== 'refused' || !is.parts.some((id) => isOurs(partBehind(id)))) box.value?.focus({ preventScroll: true });
}, { flush: 'post' });
</script>

<template>
  <div v-if="now" ref="box" class="upd-note add-sent" role="alert" tabindex="-1">
    <template v-if="now.is === 'refused'">
      <div>
        <p>It is not posted. GameBanana says:</p>
        <ul>
          <li v-for="one in messages" :key="one.id"><button v-if="one.part !== ACCESS" type="button" class="link" @click="go(one.part)">{{ one.title }}</button><b v-else>{{ one.title }}</b>: {{ one.said }}</li>
          <li v-for="(line, i) in now.rest" :key="i">{{ line }}</li>
        </ul>
      </div>
    </template>
    <template v-else-if="isOther">
      <p>Nothing was posted. {{ begunBy }}, and {{ loggedIn }}. Log in {{ maker.data.value ? `as ${maker.data.value.name}` : 'with that account' }} in another tab, and post it here after that. What you filled in stays here.</p>
      <a class="btn" target="_blank" :href="gb('/members/account/login')">Log in</a>
      <button type="button" class="btn" @click="reloadAccount()">I am logged in</button>
    </template>
    <template v-else-if="now.is === 'stopped'">
      <p>Nothing was sent.{{ now.why === 'strange' ? ' GameBanana changed its form, so you cannot post from here now.' : now.said && ` ${now.said}` }} What you filled in stays here. GameBanana's own form takes nothing of it along.</p>
      <a class="btn" target="_blank" :href="original">Use GameBanana's own form</a>
    </template>
    <p v-else-if="now.is === 'unready'">Nothing was sent. {{ now.said }}</p>
    <template v-else-if="now.is === 'found'">
      <p>{{ now.isBefore ? `Nothing was sent now. You already have a ${sectionOf(model).one.toLowerCase()} with this title, from after the first time you sent this one.` : `GameBanana gave no answer, but there is a ${sectionOf(model).one.toLowerCase()} of yours with this title. Is this the one?` }} <a class="link" target="_blank" :href="viewHref({ name: 'post', model, id: now.id, tab: 'overview' })">See that post</a></p>
      <button type="button" class="btn" :disabled="phase !== ''" @click="isThis(now.id)">{{ now.isBefore ? 'That is this post, open it' : 'Yes, open it' }}</button>
      <button type="button" class="btn" :disabled="phase !== ''" @click="isAnother(now.id)">{{ now.isBefore ? 'Post another one' : 'No, that is another one' }}</button>
    </template>
    <template v-else-if="now.is === 'unclear'">
      <p>GameBanana gave no answer, so it may be posted.<template v-if="now.said">{{ ' ' }}It says: {{ now.said }}</template> It is not among your submissions yet. Look there before you try again, because you could post it twice.<template v-if="isPrivate">{{ ' ' }}GameBanana may leave posts that only you can see out of that list.</template></p>
      <a class="btn" target="_blank" :href="mine">Your submissions</a>
      <button type="button" class="btn" @click="post">Try again</button>
    </template>
    <template v-else-if="now.is === 'unseen'">
      <p>This went to GameBanana before, so it may be posted.<template v-if="now.said">{{ ' ' }}It said: {{ now.said }}</template> Your submissions could not be loaded just now, so we do not know. When you post it anyway, it can be there twice.<template v-if="isPrivate">{{ ' ' }}GameBanana may leave posts that only you can see out of that list.</template></p>
      <a class="btn" target="_blank" :href="mine">Your submissions</a>
      <button type="button" class="btn" @click="lookAgain">Look again</button>
      <button type="button" class="btn" @click="postAnyway">Post it anyway</button>
    </template>
    <template v-else-if="now.is === 'unkept'">
      <p>Nothing was sent. This browser could not note down that it goes out now. If something goes wrong after that, your unfinished post here does not know that it may be posted.</p>
      <button type="button" class="btn" @click="postAnyway">Post it anyway</button>
    </template>
    <template v-else-if="now.is === 'elsewhere'">
      <p>Nothing was sent. This unfinished post was changed, posted or removed in another tab. Look at your submissions before you post it again.</p>
      <a class="btn" target="_blank" :href="mine">Your submissions</a>
      <button type="button" class="btn" @click="postAnyway">Post it anyway</button>
    </template>
  </div>
</template>
