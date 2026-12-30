<script setup lang="ts">
import { computed } from 'vue';
import { sectionOf } from '../../nav/sections';
import { gb } from '../../origin';
import Icon from '../Icon.vue';
import MenuButton from '../MenuButton.vue';
import { usePost } from './context';
import { say } from './toast';

const { post } = usePost();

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

async function copy() {
  try {
    await navigator.clipboard.writeText(post.url);
    say('The link is copied.');
  } catch {
    say(`This browser did not allow copying. The link is ${post.url}`);
  }
}
</script>

<template>
  <div class="acts">
    <button v-if="post.files?.length" type="button" class="btn main jump" data-jump="files"><Icon name="download" />Files</button>
    <MenuButton label="More" icon="ellipsis" icon-only fixed>
      <button type="button" @click="copy"><Icon name="link" />Copy link</button>
      <a v-for="share in shares" :key="share.to" :href="share.href" target="_blank" rel="noopener"><Icon name="share-2" />Share on {{ share.to }}</a>
      <hr />
      <template v-if="post.own">
        <a :href="gb(`/${slug}/edit/${post.id}`)"><Icon name="pencil" />Edit</a>
        <a :href="gb(`/${slug}/admin/permits/${post.id}`)"><Icon name="settings" />Manage</a>
      </template>
      <a v-if="post.embeds" :href="gb(`/${slug}/embeddables/${post.id}`)"><Icon name="code" />Embed</a>
      <a v-if="!post.own" :href="gb(`/support/add?s=${post.model}.${post.id}`)"><Icon name="flag" />Report</a>
    </MenuButton>
  </div>
</template>
