<script setup lang="ts">
import { computed } from 'vue';
import { viewHref } from '../../mode';
import { sectionOf } from '../../nav/sections';
import Crumbs from '../browse/Crumbs.vue';
import MadeTitle from '../browse/MadeTitle.vue';
import { amount, full, longAgo, short } from '../format';
import Icon from '../Icon.vue';
import { usePost, WITHOUT_LIKES } from './context';
import MemberName from './MemberName.vue';
import PostActions from './PostActions.vue';
import TimeAgo from './TimeAgo.vue';

/** With a gate below it, the summary stays hidden along with the rest. */
defineProps<{ gated: boolean }>();
const { post } = usePost();

const crumbs = computed(() => {
  const { game, model, categories } = post;
  return [
    ...(game ? [{ name: game.name, href: viewHref({ name: 'game', id: game.id, tab: 'Mod' }) }] : []),
    { name: sectionOf(model).name, href: viewHref(game ? { name: 'game', id: game.id, tab: model } : { name: 'section', model }) },
    ...categories.filter((c) => c.url).map((c) => ({ name: c.name, href: c.url })),
    { name: post.name, href: post.url },
  ];
});
const state = computed(() => (/^unknown$/i.test(post.state) ? '' : post.state.charAt(0).toUpperCase() + post.state.slice(1)));
const featured = computed(() => {
  const [first, ...rest] = post.featured;
  return first && { text: first.name + (rest.length ? ` and ${rest.length} more` : ''), all: post.featured.map((f) => (f.at ? `${f.name}, ${longAgo(f.at)}` : f.name)).join('\n') };
});
const comments = computed(() => post.commentsMode !== 'hidden');
</script>

<template>
  <Crumbs :steps="crumbs" />
  <header class="post-head">
    <div>
      <MadeTitle as="h1" :name="post.name" :look="post.look" data-focus tabindex="-1" />
      <p v-if="post.about && !gated" class="lead">{{ post.about }}</p>
      <p class="post-line">
        <span v-if="post.by" class="by-line">by <component :is="post.by.url ? 'a' : 'span'" :href="post.by.url || undefined"><MemberName :who="post.by" /></component></span>
        <span v-if="post.version">Version {{ post.version }}</span>
        <span v-if="post.added">Added <TimeAgo :at="post.added" /></span>
        <span v-if="post.updated && post.updated !== post.added">Updated <TimeAgo :at="post.updated" /></span>
        <span v-if="state" class="state">{{ state }}</span>
        <span v-if="post.difficulty" class="state">{{ post.difficulty }}</span>
      </p>
      <p class="counts">
        <span v-if="post.files" :title="full(post.downloads)"><Icon name="download" />{{ short(post.downloads) }} {{ post.downloads === 1 ? 'download' : 'downloads' }}</span>
        <span :title="full(post.views)"><Icon name="eye" />{{ short(post.views) }} {{ post.views === 1 ? 'view' : 'views' }}</span>
        <button v-if="comments" type="button" data-jump="comments"><Icon name="message-square" />{{ short(post.comments) }} {{ post.comments === 1 ? 'comment' : 'comments' }}</button>
        <template v-if="post.own">
          <span v-if="!WITHOUT_LIKES.includes(post.model)"><Icon name="heart" />{{ short(post.likes) }} {{ post.likes === 1 ? 'like' : 'likes' }}</span>
          <span><Icon name="bell" />{{ short(post.subscribers) }} {{ post.subscribers === 1 ? 'subscriber' : 'subscribers' }}</span>
        </template>
        <span v-if="post.votes"><Icon name="check" />{{ amount(post.votes, 'vote') }}</span>
        <span v-if="featured" class="star" :title="featured.all"><Icon name="star" />{{ featured.text }}</span>
      </p>
    </div>
    <PostActions />
  </header>
</template>
