<script setup lang="ts">
import { computed } from 'vue';
import type { Comment } from '../../api/comments';
import { type Mark, removeComment, restoreComment, setMark } from '../../api/writing';
import { gb } from '../../origin';
import { after } from '../../queries/changes';
import { account } from '../account';
import Icon from '../Icon.vue';
import ConfirmButton from './ConfirmButton.vue';
import { isMember, useTalk } from './context';
import { useAct } from './useAct';

/** What someone may do with a comment, apart from reading. */
const props = defineProps<{ comment: Comment; address: string; part: string }>();
const emit = defineEmits<{ change: [comment: Comment]; open: [part: 'reply' | 'stamp' | 'edit'] }>();

const { talk } = useTalk();
const own = computed(() => props.comment.by !== null && props.comment.by.id === account.value?.id);
const can = (right: string) => props.comment.can[right] === true;

let next: () => Promise<Comment>;
const { busy, failed, run } = useAct(async () => emit('change', await next()), () => after.comment(talk.model, talk.id));
function act(change: () => Promise<Comment>): void {
  next = change;
  run();
}
const mark = (name: Mark, on: boolean) => act(() => setMark(props.comment, name, on));
</script>

<template>
  <template v-if="!comment.gone">
    <button v-if="can('Post_Edit')" type="button" data-opens="edit" :aria-expanded="part === 'edit'" @click="$emit('open', 'edit')"><Icon name="pencil" />Edit</button>
    <button v-if="can('Post_Pin')" type="button" :disabled="busy" @click="mark('pin', true)"><Icon name="pin" />Pin</button>
    <button v-if="can('Post_Unpin')" type="button" :disabled="busy" @click="mark('pin', false)"><Icon name="pin-off" />Unpin</button>
    <button v-if="can('Post_SetTopAnswer')" type="button" :disabled="busy" @click="mark('answer', true)"><Icon name="circle-check" />Make top answer</button>
    <button v-if="can('Post_UnsetTopAnswer')" type="button" :disabled="busy" @click="mark('answer', false)"><Icon name="circle-x" />Not the top answer</button>
    <button v-if="can('Post_Exemplify')" type="button" :disabled="busy" @click="mark('example', true)"><Icon name="star" />Good example</button>
    <button v-if="can('Post_Unexemplify')" type="button" :disabled="busy" @click="mark('example', false)"><Icon name="star" />Not a good example</button>
    <template v-if="can('Post_Trash')">
      <ConfirmButton v-if="own" sure="Remove this comment?" :disabled="busy" @yes="act(() => removeComment(comment))"><Icon name="trash-2" />Remove</ConfirmButton>
      <a v-else :href="address" title="GameBanana asks which rule it breaks"><Icon name="trash-2" />Remove on GameBanana</a>
    </template>
    <a v-if="isMember && !own" :href="gb(`/support/add?source=${encodeURIComponent(address)}`)"><Icon name="flag" />Report</a>
  </template>
  <template v-else-if="can('Post_Untrash')">
    <button v-if="comment.notice?.rule === null" type="button" :disabled="busy" @click="act(() => restoreComment(comment))"><Icon name="undo-2" />Put back</button>
    <a v-else :href="address"><Icon name="undo-2" />Put back on GameBanana</a>
  </template>
  <p v-if="failed" role="alert" class="bad">{{ failed }}</p>
</template>
