<script setup lang="ts">
import { computed, ref } from 'vue';
import { issueList } from '../../api/postLists';
import { gb } from '../../origin';
import { keys } from '../../queries/keys';
import MoreBelow from '../browse/MoreBelow.vue';
import { useFirstPage, useList } from '../browse/useList';
import { readDraft } from '../editor/draft';
import Icon from '../Icon.vue';
import { isMember, kindOf, usePost } from './context';
import IssueForm from './IssueForm.vue';
import IssueItem from './IssueItem.vue';

const { post } = usePost();
const writing = ref(false);
const place = `issue/${post.model}/${post.id}`;
const begun = computed(() => !writing.value && readDraft(place) !== null);
const key = () => [...keys.post(post.model, post.id), 'issues'];
const source = () => issueList(post.model, post.id);
const list = useList(key, source);
const { data: first } = useFirstPage(key, source);
const issues = list.items;

function added(): void {
  writing.value = false;
  list.reload();
}
</script>

<template>
  <p v-if="first?.off" class="nothing">Issues are turned off for this {{ kindOf(post.model) }}.</p>
  <div v-else class="log-page">
    <p class="muted">Bugs and other problems with this {{ kindOf(post.model) }}. Tell the author as much as you can.</p>
    <p v-if="!isMember" class="add-issue"><a class="link" :href="gb('/members/account/login')">Log in</a> to add an issue.</p>
    <IssueForm v-else-if="writing" :place="place" @added="added" @close="writing = false" />
    <button v-else type="button" class="btn add-issue" @click="writing = true"><Icon name="plus" />{{ begun ? 'Go on with your issue' : 'Add issue' }}</button>
    <ul class="issues"><IssueItem v-for="issue in issues" :key="issue.key" :issue="issue" @change="list.change" /></ul>
    <p v-if="list.state.value === 'done' && !issues.length" class="nothing">No issues have been reported.</p>
    <MoreBelow :list="list" what="issues" />
  </div>
</template>
