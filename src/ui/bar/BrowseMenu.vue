<script setup lang="ts">
import { viewHref } from '../../mode';
import { BROWSE } from '../../nav/links';
import MenuButton from '../MenuButton.vue';
</script>

<template>
  <MenuButton label="Browse" icon="compass" align="left">
    <ul>
      <li v-for="link in BROWSE" :key="link.href">
        <a :href="link.href">{{ link.name }}</a>
      </li>
    </ul>
    <hr />
    <a :href="viewHref({ name: 'all' })">All pages</a>
  </MenuButton>
</template>
