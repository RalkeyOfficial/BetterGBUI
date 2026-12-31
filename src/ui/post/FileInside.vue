<script setup lang="ts">
import { loadContents, type PostFile } from '../../api/post';
import { keys } from '../../queries/keys';
import PartFailed from '../browse/PartFailed.vue';
import { useLoad } from '../browse/useLoad';
import { full } from '../format';
import FolderTree from './FolderTree.vue';

const props = defineProps<{ file: PostFile }>();

const FEW = 5;
const { data: contents, failed, retry } = useLoad((signal) => loadContents(props.file.id, signal), () => keys.file(props.file.id), () => props.file.hasContents);
</script>

<template>
  <div class="inside">
    <dl>
      <dt>Downloads</dt><dd>{{ full(file.downloads) }}</dd>
      <dt>Size</dt><dd>{{ full(file.size) }} bytes</dd>
      <template v-if="file.md5"><dt>MD5</dt><dd><code>{{ file.md5 }}</code></dd></template>
      <template v-if="file.checked"><dt>Check</dt><dd>{{ file.checked }}</dd></template>
    </dl>
    <div v-for="warning in file.warnings" :key="warning.text">
      <p class="warn">{{ warning.text }}</p>
      <ul v-if="warning.files.length">
        <li v-for="name in warning.files.slice(0, FEW)" :key="name"><code>{{ name }}</code></li>
        <li v-if="warning.files.length > FEW" class="muted">and {{ warning.files.length - FEW }} more</li>
      </ul>
    </div>
    <div v-if="file.hasContents">
      <PartFailed v-if="failed" what="What is inside" @retry="retry" />
      <p v-else class="muted">{{ contents ? 'What is inside' : 'Looking inside…' }}</p>
      <div v-if="contents" class="tree"><FolderTree :folder="contents" /></div>
    </div>
  </div>
</template>
