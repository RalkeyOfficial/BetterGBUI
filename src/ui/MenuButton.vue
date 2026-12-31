<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, useId, useTemplateRef } from 'vue';
import Icon from './Icon.vue';
import type { IconName } from './icons';

const props = defineProps<{
  label: string;
  icon?: IconName;
  iconOnly?: boolean;
  dot?: 'new' | 'warning';
  dotLabel?: string;
  align?: 'left' | 'right';
  /** For a menu inside a page: the panel stays at the button on phones too, and is not cut off by a row that scrolls. */
  fixed?: boolean;
}>();
const emit = defineEmits<{ open: [] }>();

/** The height of the bar that covers the top of the window, and some space. */
const TOP_BAR = 72;

const open = ref(false);
const root = useTemplateRef('root');
const button = useTemplateRef('button');
const panel = useTemplateRef('panel');
const panelId = useId();

let openedAt = 0;

function toggle() {
  open.value = !open.value;
  openedAt = window.scrollY;
  if (!open.value) return;
  emit('open');
  if (props.fixed) nextTick(place);
}

function place() {
  if (!panel.value || !button.value) return;
  const at = button.value.getBoundingClientRect();
  const width = document.documentElement.clientWidth;
  const below = window.innerHeight - at.bottom - 16;
  const above = at.top - TOP_BAR;
  panel.value.style.cssText = `position: fixed; right: auto; max-width: ${width - 16}px`;
  // At the bottom of the window there is more room above the button.
  const up = panel.value.scrollHeight > below && above > below;
  panel.value.style.top = up ? 'auto' : `${at.bottom + 4}px`;
  panel.value.style.bottom = up ? `${window.innerHeight - at.top + 4}px` : 'auto';
  panel.value.style.maxHeight = `${up ? above : below}px`;
  const wanted = props.align === 'left' ? at.left : at.right - panel.value.offsetWidth;
  panel.value.style.left = `${Math.max(8, Math.min(wanted, width - panel.value.offsetWidth - 8))}px`;
}

function onScroll() {
  // A phone's keyboard moves the page while someone types in the panel.
  const typing = panel.value?.querySelector('input:focus, select:focus');
  // The event of a scroll that ended just before the click comes after it.
  if (props.fixed && !typing && window.scrollY !== openedAt) close();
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

onMounted(() => {
  document.addEventListener('pointerdown', onPointerDown, true);
  window.addEventListener('scroll', onScroll, { passive: true });
});
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onPointerDown, true);
  window.removeEventListener('scroll', onScroll);
});
</script>

<template>
  <div ref="root" class="menu" :class="{ 'in-page': fixed }" @keydown.escape="onEscape" @focusout="onFocusOut">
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
    <div v-if="open" :id="panelId" ref="panel" class="panel" :class="align" role="group" :aria-label="label" tabindex="-1" @click="onPanelClick">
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
  background: var(--over);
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
  /* The bar's panels are as wide as the bar. */
  .menu:not(.in-page) {
    position: static;
  }

  .menu > .panel {
    top: 56px;
    right: 8px;
    left: 8px;
    width: auto;
  }

  .menu:not(.in-page) > .trigger :is(.label, .chevron) {
    display: none;
  }
}
</style>
