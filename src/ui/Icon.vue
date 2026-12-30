<script lang="ts">
import activity from 'lucide-static/icons/activity.svg?raw';
import bell from 'lucide-static/icons/bell.svg?raw';
import chevronDown from 'lucide-static/icons/chevron-down.svg?raw';
import compass from 'lucide-static/icons/compass.svg?raw';
import ellipsis from 'lucide-static/icons/ellipsis.svg?raw';
import eye from 'lucide-static/icons/eye.svg?raw';
import folderUp from 'lucide-static/icons/folder-up.svg?raw';
import gamepad from 'lucide-static/icons/gamepad-2.svg?raw';
import lock from 'lucide-static/icons/lock.svg?raw';
import logOut from 'lucide-static/icons/log-out.svg?raw';
import mail from 'lucide-static/icons/mail.svg?raw';
import palette from 'lucide-static/icons/palette.svg?raw';
import pencil from 'lucide-static/icons/pencil.svg?raw';
import search from 'lucide-static/icons/search.svg?raw';
import settings from 'lucide-static/icons/settings.svg?raw';
import shield from 'lucide-static/icons/shield.svg?raw';
import undo from 'lucide-static/icons/undo-2.svg?raw';
import upload from 'lucide-static/icons/upload.svg?raw';
import user from 'lucide-static/icons/user.svg?raw';
import users from 'lucide-static/icons/users.svg?raw';
import wrench from 'lucide-static/icons/wrench.svg?raw';

const icons = {
  activity,
  bell,
  'chevron-down': chevronDown,
  compass,
  ellipsis,
  eye,
  'folder-up': folderUp,
  'gamepad-2': gamepad,
  lock,
  'log-out': logOut,
  mail,
  palette,
  pencil,
  search,
  settings,
  shield,
  'undo-2': undo,
  upload,
  user,
  users,
  wrench,
};
export type IconName = keyof typeof icons;
</script>

<script setup lang="ts">
defineProps<{ name: IconName }>();
</script>

<template>
  <!-- The only markup set as HTML: our own icon files. -->
  <span class="icon" aria-hidden="true" v-html="icons[name]" />
</template>

<style>
.icon,
.icon svg {
  display: block;
  flex: none;
  width: 20px;
  height: 20px;
}
</style>
