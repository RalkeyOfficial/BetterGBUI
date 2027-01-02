<script setup lang="ts">
import { computed, onMounted, useTemplateRef } from 'vue';
import { readPeople } from '../../../form/credits';
import type { Person } from '../../../form/values';
import ConfirmButton from '../../post/ConfirmButton.vue';

/** A pasted list of people, with how it is understood before it goes in. */
defineProps<{ /** The heading it goes below. */ name: string }>();
const text = defineModel<string>({ required: true });
const emit = defineEmits<{ add: [people: Person[]]; close: [] }>();

const people = computed(() => readPeople(text.value));
const input = useTemplateRef('input');
// Not when it is there again after going to another step.
onMounted(() => !text.value && input.value!.focus());
</script>

<template>
  <div class="upd-paste" role="group" :aria-label="`Paste a list${name && ` under ${name}`}`">
    <textarea ref="input" v-model="text" rows="4" spellcheck="false" aria-label="One per line: name, what they made or did, link" placeholder="Igor Pavlov, 7-Zip, https://www.7-zip.org&#10;HoYoverse, Character art" />
    <p class="muted">One per line: name, what they made or did, link.</p>
    <div v-if="people.length" class="add-seen">
      <p class="muted">This is how it goes in. You can change it here, or after you added it.</p>
      <ul>
        <li v-for="(one, i) in people" :key="i"><b>{{ one.name }}</b><span>{{ one.role }}</span><small class="muted">{{ one.url }}</small></li>
      </ul>
    </div>
    <div class="add-seen-does">
      <button type="button" class="btn" :disabled="!people.length" @click="emit('add', people)">Add them</button>
      <ConfirmButton v-if="text.trim()" class="link" sure="Throw this list away?" @yes="emit('close')">Close</ConfirmButton>
      <button v-else type="button" class="link" @click="emit('close')">Close</button>
    </div>
  </div>
</template>
