<script setup lang="ts">
import { ref } from 'vue';
import { POINTS, thank } from '../../api/acts';
import { after } from '../../queries/changes';
import { full, short } from '../format';
import MenuButton from '../MenuButton.vue';
import { isMember, usePost } from './context';
import { say } from './toast';
import { useAct } from './useAct';

const { post, change } = usePost();

const points = ref(10);
const given = ref(0);
const { busy, failed, run } = useAct(async () => {
  change({ thanks: (await thank(post.model, post.id, points.value)) ?? post.thanks + 1, thanked: true });
  given.value = points.value;
  say(`You thanked ${post.by!.name} with ${full(points.value)} points.`);
}, (me) => after.thank(post.model, post.id, post.by!.id, me));
</script>

<template>
  <button v-if="!isMember" type="button" class="btn" @click="run">Thank<span class="n">{{ short(post.thanks) }}</span></button>
  <MenuButton v-else :class="{ done: post.thanked }" :label="`${post.thanked ? 'Thanked' : 'Thank'} ${short(post.thanks)}`" align="left" fixed @open="given = 0">
    <template #button>{{ post.thanked ? 'Thanked' : 'Thank' }}<span class="n">{{ short(post.thanks) }}</span></template>
    <div v-if="given" class="ask"><p>You gave {{ full(given) }} points.</p></div>
    <div v-else class="ask">
      <p>Give {{ post.by!.name }} some of your points.</p>
      <label>Points<select v-model="points"><option v-for="n in POINTS" :key="n" :value="n">{{ full(n) }}</option></select></label>
      <button type="button" class="btn main" :disabled="busy" @click="run">Give {{ full(points) }} points</button>
      <p v-if="failed" role="alert" class="bad">{{ failed }}</p>
    </div>
  </MenuButton>
</template>
