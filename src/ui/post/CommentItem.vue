<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue';
import { type Comment, type Stamp, translateComment } from '../../api/comments';
import { addReply, editComment, type Said } from '../../api/writing';
import { gb } from '../../origin';
import { after } from '../../queries/changes';
import { account } from '../account';
import PostEditor from '../editor/PostEditor.vue';
import Icon from '../Icon.vue';
import type { IconName } from '../icons';
import CommentActs from './CommentActs.vue';
import CommentReplies from './CommentReplies.vue';
import CommentStamps from './CommentStamps.vue';
import { authorWord, isMember, useTalk } from './context';
import MemberFace from './MemberFace.vue';
import MemberName from './MemberName.vue';
import RichText from './RichText.vue';
import StampPicker from './StampPicker.vue';
import TimeAgo from './TimeAgo.vue';
import { copy, say } from './toast';

const props = defineProps<{ comment: Comment }>();
const emit = defineEmits<{ change: [comment: Comment] }>();
const { talk, change } = useTalk();

const changes = () => after.comment(talk.model, talk.id);
const MARKS: Record<string, [IconName, string]> = { staff: ['pin', 'Pinned by GameBanana'], pinned: ['pin', 'Pinned'], answer: ['circle-check', 'Top answer'], example: ['star', 'Good example'] };
const writerWord = computed(() => (talk.model === 'Member' && account.value?.id === talk.id ? 'You' : authorWord(talk.model)));
const mark = computed(() => MARKS[props.comment.mark]);
const address = computed(() => gb(`/posts/${props.comment.key}`));

const open = ref(false);
/** Once opened they stay, so opening them again does not start over. */
const opened = ref(false);
function toggle(): void {
  open.value = !open.value;
  opened.value = true;
}

const part = ref<'' | 'reply' | 'stamp' | 'edit'>('');
const flip = (to: 'reply' | 'stamp' | 'edit') => (part.value = part.value === to ? '' : to);
const does = useTemplateRef('does');
/** Back to the button that opened it. */
function shut(): void {
  const was = part.value;
  part.value = '';
  nextTick(() => does.value?.querySelector<HTMLElement>(`[data-opens="${was}"]`)?.focus({ preventScroll: true }));
}
const mayWrite = computed(() => isMember.value && talk.commentsMode === 'open');

const start = computed(() => ({
  text: props.comment.text,
  pictures: ((props.comment.raw as any)._aPreviewContent?.screenshots ?? []).map((raw: any, i: number) => ({ file: raw._sFile, url: props.comment.pictures[i]?.small ?? '', raw })),
}));
async function edit(said: Said): Promise<void> {
  emit('change', await editComment(props.comment, said));
  translation.value = '';
  translated.value = false;
}

/** Replies of this visit, which the list does not have when it was there already. */
const fresh = ref<Comment[]>([]);
async function reply(said: Said): Promise<void> {
  const made = await addReply(props.comment.key, said);
  if (made) fresh.value = [made, ...fresh.value];
  change({ comments: talk.comments + 1 });
  emit('change', { ...props.comment, replies: props.comment.replies + 1 });
  open.value = opened.value = true;
}

function placed(stamps: Stamp[]): void {
  part.value = '';
  emit('change', { ...props.comment, stamps, raw: { ...props.comment.raw, _aStamps: undefined } });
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
          <span v-for="label in comment.labels" :key="label" class="role">{{ label === 'Submitter' ? writerWord : label }}</span>
          <span v-if="mark" class="role"><Icon :name="mark[0]" />{{ mark[1] }}</span>
          <small v-if="!comment.gone"><TimeAgo :at="comment.at" /><template v-if="comment.edited">, edited</template></small>
        </p>
        <PostEditor v-if="part === 'edit'" :place="`edit/${comment.key}`" label="Edit this comment" send="Save" :start="start" :act="edit" :changes="changes" @close="shut" />
        <RichText v-else-if="comment.text" :html="translated ? translation : comment.text" />
        <p v-if="comment.pictures.length && part !== 'edit'" class="comment-shots">
          <a v-for="shot in comment.pictures" :key="shot.full" :href="shot.full" target="_blank" rel="noopener"><img :src="shot.small" alt="Picture with this comment" loading="lazy" /></a>
        </p>
        <CommentStamps v-if="comment.stamps.length" :comment="comment" />
        <template v-if="comment.by && !comment.gone">
          <img v-if="comment.by.signature" class="signature" :src="comment.by.signature" alt="" :title="comment.by.title" loading="lazy" />
          <p v-else-if="comment.by.title" class="mantra">{{ comment.by.title }}</p>
        </template>
        <div ref="does" class="does">
          <button v-if="comment.replies" type="button" class="open" :aria-expanded="open" @click="toggle"><Icon :name="open ? 'minus' : 'message-square'" />{{ open ? 'Hide replies' : `${comment.replies} ${comment.replies === 1 ? 'reply' : 'replies'}` }}</button>
          <template v-if="!comment.gone">
            <button v-if="mayWrite && comment.can.Post_Reply" type="button" data-opens="reply" :aria-expanded="part === 'reply'" @click="flip('reply')"><Icon name="reply" />Reply</button>
            <button v-if="mayWrite && comment.can.Post_Stamp" type="button" data-opens="stamp" :aria-expanded="part === 'stamp'" @click="flip('stamp')"><Icon name="stamp" />Stamp</button>
            <button v-if="foreign" type="button" :disabled="translating" @click="translate"><Icon name="languages" />{{ account!.prefs.translate[translated ? 1 : 0] }}</button>
            <button type="button" @click="copy(address, 'Link copied.')"><Icon name="link" />Copy link</button>
          </template>
          <CommentActs :comment="comment" :address="address" :part="part" @change="$emit('change', $event)" @open="flip" />
        </div>
        <StampPicker v-if="part === 'stamp'" :comment="comment.key" @placed="placed" @close="shut" />
        <PostEditor v-if="part === 'reply'" :place="`reply/${comment.key}`" :label="`Reply to ${comment.by?.name ?? 'this comment'}`" send="Reply" :act="reply" :changes="changes" @close="shut" />
      </div>
    </div>
    <CommentReplies v-if="opened" v-show="open" :to="comment.key" :fresh="fresh" />
  </li>
</template>
