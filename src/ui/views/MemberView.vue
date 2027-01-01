<script setup lang="ts">
import { computed, provide, ref, useTemplateRef, watch } from 'vue';
import { loadMayComment, loadNumbers, loadOwnPage, loadProfile, loadStyleAddress, type Numbers, type Profile } from '../../api/profile';
import { LATEST_FIRST } from '../../api/profileLists';
import type { MemberTab, View } from '../../mode';
import { original } from '../../origin';
import { write } from '../../queries/changes';
import { kept } from '../../queries/client';
import { keys } from '../../queries/keys';
import { cssOf } from '../../style/paint';
import { GROUND, type Styled, useStyle } from '../../style/worn';
import { account, refreshAccount } from '../account';
import { useFirstPage } from '../browse/useList';
import { useLoad } from '../browse/useLoad';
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
import { isMember } from '../post/context';
import '../post/post.css';
import '../member/member.css';
import { toast } from '../post/toast';
import { useShown } from './useShown';

type MemberPage = Extract<View, { name: 'member' }>;
const props = defineProps<{ view: View }>();
const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();

/** The member in the address. */
const id = ref((props.view as MemberPage).id);
const of = (name: string) => [...keys.member(id.value), name];
const loaded = useLoad((signal) => loadProfile(id.value, signal), () => of('profile'));
const tab = ref<MemberTab>('overview');
const part = ref('');
const top = useTemplateRef('top');
const { shown, start, change } = useShown(loaded, (profile) => [...keys.member(profile.id), 'profile'], { root: top, opened, failed: (error) => emit('failed', error) });

/** Who is banned has nothing but a name. */
const whole = computed(() => shown.value !== null && !shown.value.banned);
const numbersKey = () => [...of('profile'), 'numbers'];
const { data: numbers } = useLoad((signal) => loadNumbers(shown.value!, signal), numbersKey, () => whole.value);
const { data: page } = useLoad((signal) => loadOwnPage('members', id.value, signal), () => of('page'), () => whole.value);
// Without the page the numbers per section are missing.
const counts = computed(() => page.value?.counts ?? []);
const { data: list, failed: unlisted } = useFirstPage(() => submissionsKey(id.value, LATEST_FIRST), () => submissions(id.value, LATEST_FIRST), () => whole.value);
const posted = computed(() => list.value ?? (unlisted.value ? null : undefined));
const { data: allowed } = useLoad((signal) => loadMayComment('Member', id.value, signal), () => of('rights'), () => whole.value && isMember.value);
const may = computed(() => (isMember.value ? allowed.value : null));
/** Once opened, the overview stays, so a text someone is writing there is not lost. */
const seen = ref(false);

const { data: address, failed: unanswered, retry: askAddress } = useLoad(() => loadStyleAddress(`/members/${id.value}`), () => of('style'));
/** Stays while it is asked for again. */
const unknown = ref(false);
watch([unanswered, address], ([failed, found]) => (unknown.value = found === null && (failed || unknown.value)), { immediate: true });
const style = computed(() => address.value ?? (unknown.value ? null : undefined));
const styled = computed<Styled | null>(() => {
  const member = id.value;
  if (!whole.value || style.value === undefined) return null;
  return { kind: 'Member', id: member, style: style.value, colors: {}, css: async () => (await kept([...keys.member(member), 'page'], (signal) => loadOwnPage('members', member, signal))).css };
});
const { state, dress, setOn, retry } = useStyle(styled);
const mine = computed(() => account.value?.id === shown.value?.id);
provide(GROUND, computed(() => dress.value?.ground));

// Everything below is drawn anew for another member, so what it gets is always about the member on screen.
provide(MEMBER, {
  get profile() {
    return shown.value!;
  },
  get change() {
    const profile = shown.value!;
    return (patch: Partial<Profile>) => {
      change(profile, patch);
      if (patch.numbers) write<Partial<Numbers>>([...keys.member(profile.id), 'profile', 'numbers'], (old) => ({ ...old, ...patch.numbers }));
    };
  },
  numbers,
  counts,
  posted,
  may,
});

const title = computed(() => [tab.value === 'overview' || shown.value?.banned ? '' : TAB_NAMES[tab.value], shown.value?.name, 'GameBanana'].filter(Boolean).join(' - '));

watch(
  () => props.view as MemberPage,
  (view, before) => {
    if (view.name !== 'member') return;
    const same = before?.name === 'member' && before.id === view.id;
    if (!same) {
      shown.value = null;
      unknown.value = false;
      id.value = view.id;
    }
    tab.value = view.tab;
    part.value = view.part;
    seen.value = view.tab === 'overview' || (same && seen.value);
  },
  { immediate: true },
);

function opened(): void {
  emit('ready');
  if (!account.value) refreshAccount().catch(() => {});
}
start();
watch([() => props.view, title], () => shown.value && (document.title = title.value), { immediate: true });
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
      <StyleSwitch :has="mine ? 'you have' : `${shown.name} has`" :title="mine ? 'Your own style' : `${shown.name}'s own style`" :theirs="`See it as ${mine ? 'you' : 'they'} made it`" :href="original(`/members/${shown.id}`)" :turned-off="account?.prefs.memberStyles === false" :state="state" @choose="setOn" @retry="style === null ? askAddress() : retry()" />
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
