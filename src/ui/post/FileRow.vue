<script setup lang="ts">
import { computed, ref } from 'vue';
import type { PostFile } from '../../api/post';
import { size } from '../format';
import Icon from '../Icon.vue';
import MenuButton from '../MenuButton.vue';
import FileInside from './FileInside.vue';
import TimeAgo from './TimeAgo.vue';

const props = defineProps<{ file: PostFile; first?: boolean }>();

const open = ref(false);
const only = computed(() => (props.file.installers.length === 1 && !props.file.installers[0]!.off && !props.file.installers[0]!.remote ? props.file.installers[0] : null));
</script>

<template>
  <li>
    <div class="file-top">
      <p class="file-name">{{ file.name }}</p>
      <button type="button" class="file-info" :aria-expanded="open" aria-label="File info" title="File info" @click="open = !open"><Icon name="info" /></button>
    </div>
    <p v-if="file.about">{{ file.about }}</p>
    <p class="file-facts">
      <span v-if="file.version">Version {{ file.version }}</span>
      <span>{{ size(file.size) }}</span>
      <span v-if="file.added"><TimeAgo :at="file.added" /></span>
      <span v-if="file.clean" class="good" title="No virus was found"><Icon name="shield-check" />Clean</span>
      <span v-else class="bad" title="GameBanana's virus check did not pass this file"><Icon name="triangle-alert" />Not cleared</span>
      <span v-if="file.warnings.length" class="warn"><Icon name="triangle-alert" />{{ file.warnings[0]!.text }}</span>
    </p>
    <div class="get">
      <a v-if="file.url" class="btn" :class="{ main: first }" :href="file.url"><Icon name="download" />Download</a>
      <a v-if="only" class="btn" :href="only.url"><img v-if="only.icon" :src="only.icon" alt="" /><Icon v-else name="zap" />Install with {{ only.alias }}</a>
      <MenuButton v-else-if="file.installers.length" label="Install with" fixed>
        <template #button><Icon name="zap" />Install with<Icon name="chevron-down" class="chevron" /></template>
        <template v-for="way in file.installers" :key="way.alias">
          <p v-if="way.off" class="panel-text"><b>{{ way.name }}</b><br />{{ way.off }}</p>
          <a v-else :href="way.url"><img v-if="way.icon" :src="way.icon" alt="" /><Icon v-else name="zap" />{{ way.name }}</a>
        </template>
      </MenuButton>
    </div>
    <FileInside v-if="open" :file="file" />
  </li>
</template>
