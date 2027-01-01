<script setup lang="ts">
import { gb } from '../../origin';
import PartFailed from '../browse/PartFailed.vue';
import { kindOf } from '../post/context';
import { useGuild } from './context';
import RuleList from './RuleList.vue';

const { guild, rules } = useGuild();
const { data, failed, retry } = rules;
</script>

<template>
  <section class="part">
    <h2 class="sr">Rules</h2>
    <PartFailed v-if="failed" what="The rules" @retry="retry" />
    <p v-else-if="!data" class="muted" role="status">Loading…</p>
    <template v-else>
      <RuleList v-if="data.length" :rules="data" />
      <p class="guild-more muted">{{ data.length ? '' : `This ${kindOf(guild.model)} has no rules of its own. ` }}GameBanana's <a class="link" :href="gb('/rules')">site rules</a> count here{{ data.length ? ' too' : '' }}.</p>
    </template>
  </section>
</template>
