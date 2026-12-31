<script setup lang="ts">
import { ref } from 'vue';
import { castVote, takeVoteBack } from '../../api/acts';
import type { Vote } from '../../api/post';
import { after } from '../../queries/changes';
import { isMember, usePost } from './context';
import { say } from './toast';
import { useAct } from './useAct';

const props = defineProps<{ vote: Vote }>();
const emit = defineEmits<{ done: [] }>();
const { post } = usePost();

const idea = post.model === 'Idea';
const choice = ref<number | null>(props.vote.mine?.choice ?? null);
const anonymous = ref(props.vote.mine?.anonymous ?? false);

/** Counts the member's own vote again without asking for the whole post. */
function count(mine: Vote['mine']): void {
  const before = props.vote.mine?.choice;
  const choices = props.vote.choices.map((c) => ({ ...c, votes: c.votes - Number(c.value === before) + Number(c.value === mine?.choice) }));
  post.votes += Number(!!mine) - Number(!!props.vote.mine);
  post.vote = { ...props.vote, choices, mine };
}

const votes = (me: number) => after.vote(post.model, post.id, me);
const place = useAct(async () => {
  await castVote(post.model, post.id, choice.value!, anonymous.value, !!props.vote.mine);
  count({ choice: choice.value!, anonymous: anonymous.value });
  say(idea ? 'Your rating is saved.' : 'Your vote is saved.');
  emit('done');
}, votes);
const undo = useAct(async () => {
  await takeVoteBack(post.model, post.id);
  count(null);
  choice.value = null;
}, votes);
const busy = () => place.busy.value || undo.busy.value;
</script>

<template>
  <form @submit.prevent="place.run">
    <label v-for="c in vote.choices" :key="c.value" class="vote-choice"><input v-model="choice" type="radio" name="vote" :value="c.value" /><span>{{ c.name }}</span></label>
    <label v-if="isMember" class="vote-choice"><input v-model="anonymous" type="checkbox" /><span>Anonymously</span></label>
    <p v-if="place.failed.value || undo.failed.value" role="alert" class="bad">{{ place.failed.value || undo.failed.value }}</p>
    <div class="vote-acts">
      <button type="submit" class="btn main" :disabled="busy() || (isMember && choice === null)">{{ !isMember ? `Log in to ${idea ? 'rate' : 'vote'}` : vote.mine ? 'Change it' : idea ? 'Rate' : 'Vote' }}</button>
      <button v-if="vote.mine" type="button" class="btn" :disabled="busy()" @click="undo.run">Take it back</button>
    </div>
  </form>
</template>
