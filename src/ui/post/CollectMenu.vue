<script setup lang="ts">
import { ref, shallowRef } from 'vue';
import { addCollection, collect, loadCollections, type OwnCollection } from '../../api/acts';
import { viewHref } from '../../mode';
import { after } from '../../queries/changes';
import { keys } from '../../queries/keys';
import Icon from '../Icon.vue';
import MenuButton from '../MenuButton.vue';
import { isMember, usePost } from './context';
import { useAct } from './useAct';

const { post } = usePost();

const all = shallowRef<OwnCollection[] | null>(null);
const broken = ref(false);
const adding = ref(false);
const name = ref('');
const hidden = ref(false);
const password = ref('');
let chosen: OwnCollection;

async function load(): Promise<void> {
  if (all.value) return;
  broken.value = false;
  await loadCollections(post.model, post.id).then(
    (found) => (all.value = found),
    () => (broken.value = true),
  );
}

const put = useAct(async () => {
  const { id, has } = chosen;
  await collect(post.model, post.id, id, !has);
  all.value = all.value!.map((c) => (c.id === id ? { ...c, has: !has } : c));
}, () => after.part(post.model, post.id, 'collections'));
function toggle(collection: OwnCollection): void {
  chosen = collection;
  put.run();
}

const add = useAct(async () => {
  const id = await addCollection(name.value.trim(), hidden.value, password.value);
  const made = { id, name: name.value.trim(), isPrivate: hidden.value, has: false };
  all.value = [...(all.value ?? []), made];
  name.value = '';
  password.value = '';
  adding.value = hidden.value = false;
  toggle(made);
}, (me) => [[...keys.member(me), 'collections']]);
</script>

<template>
  <button v-if="!isMember" type="button" class="btn" @click="put.run"><Icon name="folder-plus" />Collect</button>
  <MenuButton v-else label="Collect" fixed @open="load">
    <template #button><Icon name="folder-plus" />Collect</template>
    <p v-if="broken" class="panel-text" role="alert">Your collections could not be loaded. <button type="button" class="link" @click="load">Try again</button></p>
    <p v-else-if="!all" class="panel-text">Loading…</p>
    <p v-else-if="!all.length" class="panel-text">You have no collections yet.</p>
    <button v-for="c in all ?? []" :key="c.id" type="button" class="collection" :aria-pressed="c.has" :disabled="put.busy.value" @click="toggle(c)">
      <Icon :name="c.has ? 'check' : 'folder'" />{{ c.name }}<Icon v-if="c.isPrivate" name="lock" class="push" />
    </button>
    <p v-if="put.failed.value || add.failed.value" role="alert" class="panel-text bad">{{ put.failed.value || add.failed.value }}</p>
    <hr />
    <button v-if="!adding" type="button" @click="adding = true"><Icon name="plus" />New collection</button>
    <form v-else class="ask" @submit.prevent="add.run">
      <label>Name<input v-model="name" type="text" required maxlength="100" /></label>
      <label class="toggle"><input v-model="hidden" type="checkbox" />Private</label>
      <label v-if="hidden">Password, if others may see it<input v-model="password" type="text" autocomplete="off" /></label>
      <button type="submit" class="btn main" :disabled="add.busy.value || !name.trim()">Add it</button>
    </form>
    <a :href="viewHref({ name: 'section', model: 'Collection' })"><Icon name="folder" />All collections</a>
  </MenuButton>
</template>
