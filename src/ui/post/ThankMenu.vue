<script setup lang="ts">
import { ref } from 'vue';
import { POINTS, thank } from '../../api/acts';
import { full, short } from '../format';
import Icon from '../Icon.vue';
import MenuButton from '../MenuButton.vue';
import { isMember, usePost } from './context';
import { say } from './toast';
import { useAct } from './useAct';

const { post } = usePost();

const points = ref(10);
const { busy, failed, run } = useAct(async () => {
  post.thanks = (await thank(post.model, post.id, points.value)) ?? post.thanks + 1;
  post.thanked = true;
  say(`You thanked ${post.by!.name} with ${full(points.value)} points.`);
});
</script>

<template>
  <button v-if="!isMember" type="button" class="btn" @click="run"><Icon name="hand-coins" />Thank<span class="n">{{ short(post.thanks) }}</span></button>
  <MenuButton v-else :class="{ done: post.thanked }" label="Thank" align="left" fixed>
    <template #button><Icon name="hand-coins" />{{ post.thanked ? 'Thanked' : 'Thank' }}<span class="n">{{ short(post.thanks) }}</span></template>
    <div class="ask">
      <p>Give {{ post.by!.name }} some of your points.</p>
      <label>Points<select v-model="points"><option v-for="n in POINTS" :key="n" :value="n">{{ full(n) }}</option></select></label>
      <button type="button" class="btn main" :disabled="busy" @click="run">Give {{ full(points) }} points</button>
      <p v-if="failed" role="alert" class="bad">{{ failed }}</p>
    </div>
  </MenuButton>
</template>
