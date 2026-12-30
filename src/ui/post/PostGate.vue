<script setup lang="ts">
import { computed } from 'vue';
import type { Gate } from '../../api/post';
import { viewHref } from '../../mode';
import { gb } from '../../origin';
import { openOriginal } from '../account';
import { isMember, kindOf, usePost } from './context';
import HoldNotice from './HoldNotice.vue';

const props = defineProps<{ gate: Exclude<Gate, null> }>();
defineEmits<{ show: [] }>();
const { post } = usePost();

const kind = computed(() => kindOf(post.model));
const title = computed(
  () =>
    ({
      trashed: `This ${kind.value} was removed`,
      withheld: `This ${kind.value} is withheld`,
      private: `This ${kind.value} is private`,
      hidden: 'For adults only',
      warned: 'Sensitive content',
    })[props.gate],
);
const settings = viewHref({ name: 'settings', section: 'privacy' });
</script>

<template>
  <section class="gate">
    <h2>{{ title }}</h2>
    <p v-if="gate === 'trashed'">{{ post.trashed?.reason || 'GameBanana keeps no more than its name.' }}</p>
    <template v-else-if="gate === 'withheld'">
      <HoldNotice />
      <p class="muted">Moderators can still open it on <button type="button" class="link" @click="openOriginal">GameBanana's own page</button>.</p>
    </template>
    <p v-else-if="gate === 'private'">Only its author can open it. GameBanana gives no more than its name.</p>
    <template v-else>
      <ul v-if="post.ratings.length" class="labels"><li v-for="rating in post.ratings" :key="rating" class="label-chip">{{ rating }}</li></ul>
      <p v-if="gate === 'warned'">{{ isMember ? `Your settings hide this ${kind} at first.` : `This ${kind} is hidden at first for visitors who are not logged in.` }}</p>
      <p v-else-if="isMember">Your settings hide this {{ kind }}. You can change that, if GameBanana knows you are old enough.</p>
      <p v-else>Log in to see this {{ kind }}. GameBanana needs your account to check your age.</p>
      <div class="gate-acts">
        <button v-if="gate === 'warned'" type="button" class="btn main" @click="$emit('show')">Show it</button>
        <a v-if="isMember" class="btn" :class="{ main: gate === 'hidden' }" :href="settings">Change what is hidden</a>
        <template v-else>
          <a class="btn" :class="{ main: gate === 'hidden' }" :href="gb('/members/account/login')">Log in</a>
          <a v-if="gate === 'hidden'" class="btn" :href="gb('/members/account/signup')">Sign up</a>
        </template>
      </div>
    </template>
  </section>
</template>
