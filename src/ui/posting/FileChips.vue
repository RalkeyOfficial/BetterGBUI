<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue';
import Icon from '../Icon.vue';

const props = defineProps<{ files: { id: number; name: string; archived: boolean; /** What is special about it. */ note: string }[] }>();
/** Their numbers. */
const chosen = defineModel<number[]>({ required: true });

const open = ref(false);
/** What was chosen when the fold last opened or closed stands before it, so nothing moves away under the cursor. */
const before = shallowRef(chosen.value);
const folded = computed(() => props.files.filter((file) => file.archived && !before.value.includes(file.id)));
const groups = computed(() => [props.files.filter((file) => !folded.value.includes(file)), folded.value.filter((file) => open.value || chosen.value.includes(file.id))]);

function flip(): void {
  open.value = !open.value;
  before.value = chosen.value;
}
function toggle(id: number): void {
  chosen.value = chosen.value.includes(id) ? chosen.value.filter((one) => one !== id) : [...chosen.value, id];
}
</script>

<template>
  <div class="upd-chips">
    <template v-for="(group, i) in groups" :key="i">
      <button v-if="i && folded.length" type="button" class="link" :aria-expanded="open" @click="flip">Archived files ({{ folded.length }})</button>
      <button v-for="file in group" :key="file.id" type="button" :aria-pressed="chosen.includes(file.id)" @click="toggle(file.id)"><Icon v-if="chosen.includes(file.id)" name="check" /><span>{{ file.name }} <small v-if="file.note">{{ file.note }}</small></span></button>
    </template>
  </div>
</template>
