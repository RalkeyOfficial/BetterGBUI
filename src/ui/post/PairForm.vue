<script setup lang="ts">
import { ref } from 'vue';
import { pairManager } from '../../api/acts';
import type { InstallWay } from '../../api/post';
import ModalBox from './ModalBox.vue';
import { useAct } from './useAct';

const props = defineProps<{ way: InstallWay }>();
defineEmits<{ close: [] }>();

const link = ref('');
const { busy, failed, run } = useAct(async () => {
  link.value = await pairManager(props.way.alias);
});
</script>

<template>
  <ModalBox :title="`Pair ${way.name}`" @close="$emit('close')">
    <div class="ask">
      <p>Once paired, you can send files to {{ way.name }} on this computer from any other device.</p>
      <p>GameBanana makes a key for this. A key you had before stops working.</p>
      <button v-if="!link" type="button" class="btn main" :disabled="busy" @click="run">Make a key</button>
      <template v-else>
        <p>The key is ready. Do this on the computer that has {{ way.name }}.</p>
        <a class="btn main" :href="link">Pair with {{ way.name }}</a>
      </template>
      <p v-if="failed" role="alert" class="bad">{{ failed }}</p>
    </div>
  </ModalBox>
</template>
