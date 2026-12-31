<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, provide, ref, shallowReactive, shallowRef, useTemplateRef, watch } from 'vue';
import type { SectionCount } from '../../api/lists';
import { loadMayComment, loadMemberPage, loadNumbers, loadProfile, loadStyleAddress, type MemberPage as PageOfMember, type Numbers, type Profile } from '../../api/profile';
import { LATEST_FIRST } from '../../api/profileLists';
import type { MemberTab, View } from '../../mode';
import { cssOf } from '../../style/paint';
import { GROUND, type Styled, useStyle } from '../../style/worn';
import { account, refreshAccount } from '../account';
import { useFirstPage } from '../browse/useList';
import BanNotice from '../member/BanNotice.vue';
import { MEMBER } from '../member/context';
import MemberFeatured from '../member/MemberFeatured.vue';
import MemberHead from '../member/MemberHead.vue';
import MemberLists from '../member/MemberLists.vue';
import MemberMedals from '../member/MemberMedals.vue';
import MemberNetwork from '../member/MemberNetwork.vue';
import MemberNumbers from '../member/MemberNumbers.vue';
import MemberOverview from '../member/MemberOverview.vue';
import MemberSubmissions from '../member/MemberSubmissions.vue';
import MemberTabs from '../member/MemberTabs.vue';
import MemberTalks from '../member/MemberTalks.vue';
import StyleSwitch from '../member/StyleSwitch.vue';
import { submissions, submissionsKey } from '../member/submissions';
import { TAB_NAMES } from '../member/tabNames';
import '../post/post.css';
import '../member/member.css';
import { toast } from '../post/toast';

type MemberPage = Extract<View, { name: 'member' }>;
const props = defineProps<{ view: View }>();
const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();

const shown = shallowRef<Profile | null>(null);
const numbers = shallowRef<Partial<Numbers> | null>(null);
const counts = shallowRef<SectionCount[]>([]);
const id = computed(() => (props.view.name === 'member' ? props.view.id : 0));
const { data: list, failed: unlisted } = useFirstPage(() => submissionsKey(id.value, LATEST_FIRST), () => submissions(id.value, LATEST_FIRST), () => !!shown.value && !shown.value.banned && shown.value.id === id.value);
const posted = computed(() => list.value ?? (unlisted.value ? null : undefined));
const may = ref<boolean | null>(null);
const tab = ref<MemberTab>('overview');
const part = ref('');
/** Once opened, the overview stays, so a text someone is writing there is not lost. */
const seen = ref(false);
const styled = shallowRef<Styled | null>(null);
const { state, dress, setOn, retry } = useStyle(styled);
provide(GROUND, computed(() => dress.value?.ground));
const top = useTemplateRef('top');
let turn = 0;
/** Whether "Loading" has the focus, which the name should then get. */
const waiting = () => !!top.value && (top.value.getRootNode() as ShadowRoot).activeElement === top.value.querySelector('[data-focus]');
onBeforeUnmount(() => turn++);

// Everything below is drawn anew for another member, so this one is always the member on screen.
provide(MEMBER, {
  get profile() {
    return shown.value!;
  },
  numbers,
  counts,
  posted,
  may,
});

function name(): void {
  document.title = [tab.value === 'overview' || shown.value?.banned ? '' : TAB_NAMES[tab.value], shown.value?.name, 'GameBanana'].filter(Boolean).join(' - ');
}

const styleAddress = (id: number) => loadStyleAddress(id).catch(() => null);
async function tryAgain(): Promise<void> {
  const [mine, was] = [turn, styled.value];
  if (was?.style !== null) return retry();
  const style = await styleAddress(was.id);
  if (mine === turn) styled.value = { ...was, style };
}

async function open(id: number): Promise<void> {
  const mine = ++turn;
  shown.value = null;
  numbers.value = null;
  counts.value = [];
  may.value = null;
  styled.value = null;
  const address = styleAddress(id);
  try {
    const profile = shallowReactive(await loadProfile(id));
    if (mine !== turn) return;
    const focus = waiting();
    shown.value = profile;
    if (focus) nextTick(() => top.value?.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true }));
    emit('ready');
    name();
  } catch (error) {
    if (mine === turn) emit('failed', error);
    return;
  }
  if (shown.value.banned) return;
  loadNumbers(shown.value).then((found) => mine === turn && (numbers.value = found));
  let page: Promise<PageOfMember> | null = null;
  const readPage = async (): Promise<PageOfMember> => {
    try {
      const found = await (page ??= loadMemberPage(id));
      if (mine === turn) counts.value = found.counts;
      return found;
    } catch (error) {
      page = null;
      throw error;
    }
  };
  // Without it the numbers per section are missing.
  readPage().catch(() => {});
  address.then((style) => mine === turn && (styled.value = { id, style, css: async () => (await readPage()).css }));
  const visitor = account.value ?? (await refreshAccount().catch(() => null));
  if (!visitor?.loggedIn) return;
  const allowed = await loadMayComment(id).catch(() => null);
  if (mine === turn) may.value = allowed;
}

watch(
  () => props.view as MemberPage,
  (view, before) => {
    if (view.name !== 'member') return;
    const same = before?.name === 'member' && before.id === view.id;
    tab.value = view.tab;
    part.value = view.part;
    seen.value = view.tab === 'overview' || (same && seen.value);
    if (!same) open(view.id);
    else if (shown.value) name();
  },
  { immediate: true },
);
</script>

<template>
  <div v-if="!shown" ref="top"><p class="nothing" role="status" data-focus tabindex="-1">Loading…</p></div>
  <div v-else :key="shown.id" ref="top" class="post member">
    <MemberHead>
      <div v-if="dress?.banner" class="headline" :style="cssOf(dress.banner)" />
    </MemberHead>
    <BanNotice v-if="shown.banned" :ban="shown.banned" />
    <template v-else>
      <MemberNumbers />
      <StyleSwitch :id="shown.id" :name="shown.name" :state="state" @choose="setOn" @retry="tryAgain" />
      <MemberTabs :tab="tab" />
      <MemberOverview v-if="seen" v-show="tab === 'overview'" />
      <MemberSubmissions v-if="tab === 'submissions'" :part="part" />
      <MemberFeatured v-else-if="tab === 'featured'" />
      <MemberTalks v-else-if="tab === 'discussions'" />
      <MemberNetwork v-else-if="tab === 'network'" :part="part" />
      <MemberMedals v-else-if="tab === 'medals'" :part="part" />
      <MemberLists v-else-if="tab === 'lists'" :part="part" />
    </template>
    <p v-if="toast" class="toast" role="status">{{ toast }}</p>
  </div>
</template>
