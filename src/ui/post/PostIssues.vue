<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { issueList, type Issue } from '../../api/postLists';
import { gb } from '../../origin';
import MoreBelow from '../browse/MoreBelow.vue';
import { useList } from '../browse/useList';
import { readDraft } from '../editor/draft';
import Icon from '../Icon.vue';
import { isMember, kindOf, usePost } from './context';
import IssueForm from './IssueForm.vue';
import IssueItem from './IssueItem.vue';

const { post } = usePost();
const version = ref(0);
const writing = ref(false);
const place = `issue/${post.model}/${post.id}`;
const begun = computed(() => !writing.value && readDraft(place) !== null);
const list = useList(() => String(version.value), () => issueList(post.model, post.id));
const issues = list.items;
watch(list.total, (total) => (post.issues = total));

function added(): void {
  writing.value = false;
  version.value++;
}
const change = (issue: Issue) => (issues.value = issues.value.map((i) => (i.key === issue.key ? issue : i)));
</script>

<template>
  <div class="log-page">
    <p class="muted">Bugs and other problems with this {{ kindOf(post.model) }}. Tell the author as much as you can.</p>
    <p v-if="!isMember" class="add-issue"><a class="link" :href="gb('/members/account/login')">Log in</a> to add an issue.</p>
    <IssueForm v-else-if="writing" :place="place" @added="added" @close="writing = false" />
    <button v-else type="button" class="btn add-issue" @click="writing = true"><Icon name="plus" />{{ begun ? 'Go on with your issue' : 'Add issue' }}</button>
    <ul class="issues"><IssueItem v-for="issue in issues" :key="issue.key" :issue="issue" @change="change" /></ul>
    <p v-if="list.state.value === 'done' && !issues.length" class="nothing">No issues have been reported.</p>
    <MoreBelow :list="list" what="issues" />
  </div>
</template>
