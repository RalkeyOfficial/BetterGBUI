<script setup lang="ts">
import { computed, ref } from 'vue';
import { type Comment, translateComment } from '../../api/comments';
import { gb } from '../../origin';
import { account } from '../account';
import Icon from '../Icon.vue';
import type { IconName } from '../icons';
import CommentReplies from './CommentReplies.vue';
import CommentStamps from './CommentStamps.vue';
import { authorWord, isMember, usePost } from './context';
import MemberFace from './MemberFace.vue';
import MemberName from './MemberName.vue';
import RichText from './RichText.vue';
import TimeAgo from './TimeAgo.vue';
import { copy, say } from './toast';

const props = defineProps<{ comment: Comment }>();
const { post } = usePost();

const MARKS: Record<string, [IconName, string]> = { staff: ['pin', 'Pinned by GameBanana'], pinned: ['pin', 'Pinned'], answer: ['circle-check', 'Top answer'], example: ['star', 'Good example'] };
const mark = computed(() => MARKS[props.comment.mark]);
const address = computed(() => gb(`/posts/${props.comment.key}`));

const open = ref(false);
/** Once opened they stay, so opening them again does not start over. */
const opened = ref(false);
function toggle(): void {
  open.value = !open.value;
  opened.value = true;
}

const language = computed(() => account.value?.prefs.language ?? '');
const foreign = computed(() => language.value && props.comment.language && language.value !== props.comment.language);
const translation = ref('');
const translated = ref(false);
const translating = ref(false);
async function translate(): Promise<void> {
  if (translation.value || translated.value) {
    translated.value = !translated.value;
    return;
  }
  translating.value = true;
  try {
    translation.value = await translateComment(props.comment.key, language.value);
    translated.value = translation.value !== '';
  } catch {
    say('This comment could not be translated.');
  } finally {
    translating.value = false;
  }
}
</script>

<template>
  <li>
    <div class="comment" :class="{ gone: comment.gone }">
      <MemberFace v-if="comment.by" :who="comment.by" />
      <span v-else />
      <div>
        <p v-if="comment.gone" class="muted">
          This comment was removed<template v-if="comment.notice?.by"> by <a class="plain" :href="comment.notice.by.url">{{ comment.notice.by.name }}</a></template><template v-if="comment.notice?.rule">, for breaking <a class="link" :href="gb(`/rules#${comment.notice.rule.id}`)">rule {{ comment.notice.rule.code }}</a></template>. <small><TimeAgo :at="comment.at" /></small>
        </p>
        <RichText v-if="comment.notice?.why" :html="comment.notice.why" />
        <p v-if="comment.by || !comment.gone" class="writer">
          <a v-if="comment.by" :href="comment.by.url"><MemberName :who="comment.by" /></a>
          <b v-else>Someone</b>
          <span v-for="label in comment.labels" :key="label" class="role">{{ label === 'Submitter' ? authorWord(post.model) : label }}</span>
          <span v-if="mark" class="role"><Icon :name="mark[0]" />{{ mark[1] }}</span>
          <small v-if="!comment.gone"><TimeAgo :at="comment.at" /><template v-if="comment.edited">, edited</template></small>
        </p>
        <RichText v-if="comment.text" :html="translated ? translation : comment.text" />
        <p v-if="comment.pictures.length" class="shots">
          <a v-for="shot in comment.pictures" :key="shot.full" :href="shot.full" target="_blank" rel="noopener"><img :src="shot.small" alt="Picture with this comment" loading="lazy" /></a>
        </p>
        <CommentStamps v-if="comment.stamps.length" :comment="comment" />
        <template v-if="comment.by && !comment.gone">
          <img v-if="comment.by.signature" class="signature" :src="comment.by.signature" alt="" :title="comment.by.title" loading="lazy" />
          <p v-else-if="comment.by.title" class="mantra">{{ comment.by.title }}</p>
        </template>
        <div class="does">
          <button v-if="comment.replies" type="button" class="open" :aria-expanded="open" @click="toggle"><Icon :name="open ? 'minus' : 'message-square'" />{{ open ? 'Hide replies' : `${comment.replies} ${comment.replies === 1 ? 'reply' : 'replies'}` }}</button>
          <template v-if="!comment.gone">
            <button v-if="foreign" type="button" :disabled="translating" @click="translate"><Icon name="languages" />{{ account!.prefs.translate[translated ? 1 : 0] }}</button>
            <button type="button" @click="copy(address, 'Link copied.')"><Icon name="link" />Copy link</button>
            <a v-if="isMember && comment.by?.id !== account?.id" :href="gb(`/support/add?source=${encodeURIComponent(address)}`)"><Icon name="flag" />Report</a>
          </template>
        </div>
      </div>
    </div>
    <CommentReplies v-if="opened" v-show="open" :to="comment.key" />
  </li>
</template>
