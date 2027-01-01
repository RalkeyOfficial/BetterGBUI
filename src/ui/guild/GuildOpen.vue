<script setup lang="ts">
import { computed } from 'vue';
import AskButton from './AskButton.vue';
import { canAsk, useGuild } from './context';
import PositionList from './PositionList.vue';

const { guild, standing } = useGuild();
const open = computed(() => canAsk(standing.value));
</script>

<template>
  <section class="part">
    <h2 class="sr">Open positions</h2>
    <template v-if="guild.positions.length">
      <p v-if="open" class="about-list muted">Interested? Ask to join and say which one it is about.</p>
      <PositionList v-slot="{ skill }" :positions="guild.positions"><AskButton :skill="skill" /></PositionList>
    </template>
    <p v-else class="nothing">They are not looking for anyone right now.</p>
  </section>
</template>
