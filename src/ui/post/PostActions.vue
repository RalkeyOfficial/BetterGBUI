<script setup lang="ts">
import { computed, ref } from 'vue';
import { setLike } from '../../api/acts';
import { sectionOf } from '../../nav/sections';
import { gb } from '../../origin';
import { short } from '../format';
import Icon from '../Icon.vue';
import MenuButton from '../MenuButton.vue';
import CollectMenu from './CollectMenu.vue';
import { isMember, may, usePost } from './context';
import FollowButton from './FollowButton.vue';
import OwnershipForm from './OwnershipForm.vue';
import { copy } from './toast';
import { useAct } from './useAct';

const { post, rights } = usePost();

/** These have votes or scores instead. */
const WITHOUT_LIKES = ['Poll', 'Idea', 'Review'];
const refused = ref('');
const claiming = ref(false);
const like = useAct(async () => {
  const liked = !post.liked;
  post.likes = (await setLike(post.model, post.id, liked)) ?? post.likes + (liked ? 1 : -1);
  post.liked = liked;
});

async function toggleLike(): Promise<void> {
  await like.run();
  refused.value = like.failed.value;
}

const slug = computed(() => sectionOf(post.model).slug);
const shares = computed(() => {
  const url = encodeURIComponent(post.url);
  const name = encodeURIComponent(post.name);
  return [
    { to: 'Reddit', href: `https://reddit.com/submit?url=${url}&title=${name}` },
    { to: 'X', href: `https://twitter.com/intent/tweet?text=${name}%20${url}%20via%20%40Gamebanana` },
    { to: 'Facebook', href: `https://facebook.com/sharer/sharer.php?t=${name}&u=${url}` },
    { to: 'Tumblr', href: `https://tumblr.com/widgets/share/tool?&url=${url}&title=${name}` },
  ];
});
</script>

<template>
  <div class="acts">
    <button v-if="post.files?.length" type="button" class="btn main jump" data-jump="files"><Icon name="download" />Files</button>
    <button v-if="!post.own && !WITHOUT_LIKES.includes(post.model) && may(rights, post.liked ? 'Like_Trash' : 'Like_Add')" type="button" class="btn" :class="{ on: post.liked }" :aria-pressed="post.liked" :disabled="like.busy.value" @click="toggleLike">
      <Icon name="heart" class="full" />{{ post.liked ? 'Liked' : 'Like' }}<span class="n">{{ short(post.likes) }}</span>
    </button>
    <FollowButton v-if="!post.own" :model="post.model" :id="post.id" :subscription="post.subscription" :subscribers="post.subscribers" @change="Object.assign(post, $event)" @failed="refused = $event" />
    <CollectMenu />
    <MenuButton label="More" icon="ellipsis" icon-only fixed>
      <button type="button" @click="copy(post.url, 'The link is copied.')"><Icon name="link" />Copy link</button>
      <a v-for="share in shares" :key="share.to" :href="share.href" target="_blank" rel="noopener"><Icon name="share-2" />Share on {{ share.to }}</a>
      <hr />
      <template v-if="post.own">
        <a :href="gb(`/${slug}/edit/${post.id}`)"><Icon name="pencil" />Edit</a>
        <a :href="gb(`/${slug}/admin/permits/${post.id}`)"><Icon name="settings" />Manage</a>
      </template>
      <a v-if="post.embeds" :href="gb(`/${slug}/embeddables/${post.id}`)"><Icon name="code" />Embed</a>
      <button v-if="isMember && !post.own" type="button" @click="claiming = true"><Icon name="user-plus" />Request ownership</button>
      <a v-if="!post.own" :href="gb(`/support/add?s=${post.model}.${post.id}`)"><Icon name="flag" />Report</a>
    </MenuButton>
    <p v-if="refused" role="alert" class="bad">{{ refused }}</p>
    <OwnershipForm v-if="claiming" @close="claiming = false" />
  </div>
</template>
