<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId, useTemplateRef } from 'vue';
import Icon from './Icon.vue';
import type { IconName } from './icons';

const props = defineProps<{
  label: string;
  icon?: IconName;
  iconOnly?: boolean;
  dot?: 'new' | 'warning';
  dotLabel?: string;
  align?: 'left' | 'right';
}>();
const emit = defineEmits<{ open: [] }>();

const open = ref(false);
const root = useTemplateRef('root');
const button = useTemplateRef('button');
const panelId = useId();

function toggle() {
  open.value = !open.value;
  if (open.value) emit('open');
}

function close() {
  open.value = false;
}

function onEscape(event: KeyboardEvent) {
  if (!open.value) return;
  event.stopPropagation();
  close();
  button.value?.focus();
}

function onFocusOut(event: FocusEvent) {
  const next = event.relatedTarget as Node | null;
  if (next && !root.value?.contains(next)) close();
}

function onPanelClick(event: MouseEvent) {
  if ((event.target as Element).closest('a')) close();
}

function onPointerDown(event: PointerEvent) {
  if (root.value && !event.composedPath().includes(root.value)) close();
}

onMounted(() => document.addEventListener('pointerdown', onPointerDown, true));
onBeforeUnmount(() => document.removeEventListener('pointerdown', onPointerDown, true));
</script>

<template>
  <div ref="root" class="menu" @keydown.escape="onEscape" @focusout="onFocusOut">
    <button
      ref="button"
      type="button"
      class="trigger"
      :class="{ square: iconOnly }"
      :aria-expanded="open"
      :aria-controls="open ? panelId : undefined"
      :aria-label="props.dot && dotLabel ? `${label}, ${dotLabel}` : label"
      :title="iconOnly ? label : undefined"
      @click="toggle"
    >
      <slot name="button">
        <Icon v-if="icon" :name="icon" />
        <span v-if="!iconOnly" class="label">{{ label }}</span>
        <Icon v-if="!iconOnly" name="chevron-down" class="chevron" />
      </slot>
      <span v-if="dot" class="dot" :class="dot" />
    </button>
    <!-- Focusable, so Escape still works after a click on plain text in the panel. -->
    <div v-if="open" :id="panelId" class="panel" :class="align" role="group" :aria-label="label" tabindex="-1" @click="onPanelClick">
      <slot />
    </div>
  </div>
</template>

<style>
.menu {
  position: relative;
}

.trigger {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 10px;
  border-radius: var(--radius);
  white-space: nowrap;
}

.trigger.square {
  width: 40px;
  padding: 0;
  justify-content: center;
}

.trigger:hover,
.trigger[aria-expanded='true'] {
  background: var(--raised);
}

.chevron,
.chevron svg {
  width: 16px;
  height: 16px;
}

.dot {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 10px;
  height: 10px;
  border: 2px solid var(--bg);
  border-radius: 50%;
  background: var(--accent);
}

.dot.warning {
  background: var(--danger);
}

.panel {
  position: absolute;
  top: calc(100% + 8px);
  z-index: 1;
  right: 0;
  width: 300px;
  max-height: calc(100vh - 72px);
  padding: 6px;
  overflow-y: auto;
  overscroll-behavior: contain;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--raised);
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.28);
}

.panel:focus {
  outline: none;
}

.panel.left {
  right: auto;
  left: 0;
}

.panel a,
.panel li > button,
.panel > button {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 38px;
  padding: 7px 10px;
  border-radius: 4px;
  text-align: left;
  overflow-wrap: anywhere;
}

.panel a:hover,
.panel button:hover {
  background: #323232;
}

.panel .icon {
  color: var(--muted);
}

.panel hr {
  margin: 6px 4px;
  border: 0;
  border-top: 1px solid var(--line);
}

.panel-title,
.panel-text {
  padding: 7px 10px;
  color: var(--muted);
  font-size: 14px;
}

@media (max-width: 759px) {
  .menu > .panel {
    position: fixed;
    top: 56px;
    right: 8px;
    left: 8px;
    width: auto;
  }

  .trigger .label,
  .trigger .chevron {
    display: none;
  }
}
</style>
