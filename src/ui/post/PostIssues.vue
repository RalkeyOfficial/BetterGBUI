<script setup lang="ts">
import { issueList } from '../../api/postLists';
import MoreBelow from '../browse/MoreBelow.vue';
import { useList } from '../browse/useList';
import { kindOf, usePost } from './context';
import IssueItem from './IssueItem.vue';

const { post } = usePost();
const list = useList(() => post.key, () => issueList(post.model, post.id));
const issues = list.items;
</script>

<template>
  <div class="narrow">
    <p class="muted">Bugs and other problems with this {{ kindOf(post.model) }}. Tell the author as much as you can.</p>
    <ul class="issues"><IssueItem v-for="issue in issues" :key="issue.key" :issue="issue" /></ul>
    <p v-if="list.state.value === 'done' && !issues.length" class="nothing">No issues have been reported.</p>
    <MoreBelow :list="list" what="issues" />
  </div>
</template>
