<script setup lang="ts">
import { computed, provide, ref, useTemplateRef, watch } from 'vue';
import { commentList } from '../../api/comments';
import { type GuildPage, leads, loadGuild, loadRules } from '../../api/guild';
import { guildFeed, guildMembers } from '../../api/guildLists';
import { featuredList } from '../../api/lists';
import { loadMayComment, loadOwnPage, loadStyleAddress } from '../../api/profile';
import type { GuildModel, GuildTab, View } from '../../mode';
import { sectionOf } from '../../nav/sections';
import { original } from '../../origin';
import { kept, queryClient } from '../../queries/client';
import { keys } from '../../queries/keys';
import { cssOf } from '../../style/paint';
import { GROUND, type Styled, useStyle } from '../../style/worn';
import { account, refreshAccount } from '../account';
import { useFirstPage } from '../browse/useList';
import { useLoad } from '../browse/useLoad';
import { canAsk, GUILD, type Standing } from '../guild/context';
import GuildFeatured from '../guild/GuildFeatured.vue';
import GuildHead from '../guild/GuildHead.vue';
import GuildManage from '../guild/GuildManage.vue';
import GuildMembers from '../guild/GuildMembers.vue';
import GuildNumbers from '../guild/GuildNumbers.vue';
import GuildOpen from '../guild/GuildOpen.vue';
import GuildOverview from '../guild/GuildOverview.vue';
import GuildRules from '../guild/GuildRules.vue';
import GuildSubmissions from '../guild/GuildSubmissions.vue';
import GuildTabs from '../guild/GuildTabs.vue';
import JoinForm from '../guild/JoinForm.vue';
import { TAB_NAMES } from '../guild/tabNames';
import StyleSwitch from '../member/StyleSwitch.vue';
import { isMember, kindOf } from '../post/context';
import '../post/post.css';
import '../member/member.css';
import '../guild/guild.css';
import { toast } from '../post/toast';
import { useShown } from './useShown';

type GuildView = Extract<View, { name: 'guild' }>;
const props = defineProps<{ view: View }>();
const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();

/** The studio or club in the address. */
const about = ref<{ model: GuildModel; id: number }>({ model: (props.view as GuildView).model, id: (props.view as GuildView).id });
const of = (name: string) => [...keys.guild(about.value.model, about.value.id), name];
const loaded = useLoad((signal) => loadGuild(about.value.model, about.value.id, signal), () => of('profile'));
const tab = ref<GuildTab>('overview');
const part = ref('');
const top = useTemplateRef('top');
const { shown, start, change } = useShown(loaded, (guild) => [...keys.guild(guild.model, guild.id), 'profile'], { root: top, opened, failed: (error) => emit('failed', error) });

const whole = computed(() => shown.value !== null);
const isStudio = computed(() => about.value.model === 'Studio');
const ofStudio = () => whole.value && isStudio.value;
const { data: page } = useLoad((signal) => loadOwnPage('studios', about.value.id, signal), () => of('page'), ofStudio);
// Without the page the numbers per section are missing.
const counts = computed(() => page.value?.counts ?? []);
const posted = useFirstPage(() => of('feed'), () => guildFeed(about.value.id), ofStudio);
const featured = useFirstPage(() => of('featured'), () => featuredList({ studio: about.value.id }), ofStudio);
const crew = useFirstPage(() => of('members'), () => guildMembers(about.value.model, about.value.id), () => whole.value);
const rules = useLoad((signal) => loadRules(about.value.model, about.value.id, signal), () => of('rules'), () => whole.value);
// The same list as below the overview.
const talked = useFirstPage(() => [...keys.comments(about.value.model, about.value.id), 'popular'], () => commentList(about.value.model, about.value.id, 'popular'), () => whole.value && !isStudio.value);
const { data: allowed } = useLoad((signal) => loadMayComment(about.value.model, about.value.id, signal), () => of('rights'), () => whole.value && isMember.value);
const may = computed(() => (isMember.value ? allowed.value : null));
/** Once opened, the overview stays, so a text someone is writing there is not lost. */
const seen = ref(false);

const standing = computed<Standing>(() => {
  const guild = shown.value;
  if (!guild) return 'unknown';
  if (leads(guild, account.value?.id)) return 'leader';
  return guild.joined ? 'member' : guild.asked ? 'asked' : guild.join;
});
const owner = computed(() => crew.data.value?.items.find(({ rank }) => rank === 'Owner')?.who ?? shown.value?.founder ?? null);

/** What the form to join is about, null while it is closed. */
const asking = ref<string | null>(null);
/** The address asks for the form, which has to wait until it is known who is visiting. */
const wanted = ref(false);
watch([wanted, shown, account], () => {
  if (!wanted.value || !shown.value || !account.value) return;
  wanted.value = false;
  if (account.value.loggedIn && canAsk(standing.value)) asking.value = '';
});

const path = computed(() => `/${sectionOf(about.value.model).slug}/${about.value.id}`);
const { data: address, failed: unanswered, retry: askAddress } = useLoad(() => loadStyleAddress(path.value), () => of('style'));
/** Stays while it is asked for again. */
const unknown = ref(false);
watch([unanswered, address], ([failed, found]) => (unknown.value = found === null && (failed || unknown.value)), { immediate: true });
const style = computed(() => address.value ?? (unknown.value ? null : undefined));
const styled = computed<Styled | null>(() => {
  const { model, id } = about.value;
  const slug = model === 'Studio' ? 'studios' : 'clubs';
  if (!shown.value || style.value === undefined) return null;
  return { kind: model, id, style: style.value, colors: shown.value.colors, css: async () => (await kept([...keys.guild(model, id), 'page'], (signal) => loadOwnPage(slug, id, signal))).css };
});
const { state, dress, setOn, retry } = useStyle(styled);
provide(GROUND, computed(() => dress.value?.ground));

// Everything below is drawn anew for another one, so what it gets is always about the one on screen.
provide(GUILD, {
  get guild() {
    return shown.value!;
  },
  get change() {
    const guild = shown.value!;
    return (patch: Partial<GuildPage>) => change(guild, patch);
  },
  get refresh() {
    const { model, id } = shown.value!;
    // Only what is on screen is asked for at once. What loads it follows the address, so for one that was left it would load the wrong one.
    return () => ['profile', 'members', 'rules'].forEach((name) => void queryClient.invalidateQueries({ queryKey: [...keys.guild(model, id), name], refetchType: 'active' }).catch(() => {}));
  },
  get ask() {
    const guild = shown.value;
    // The click can have waited for the account, and the visitor moved on.
    return (skill: string) => {
      if (guild === shown.value && canAsk(standing.value)) asking.value = skill;
    };
  },
  standing,
  owner,
  counts,
  posted,
  featured,
  crew,
  rules,
  talked,
  may,
});

const title = computed(() => [tab.value === 'overview' ? '' : TAB_NAMES[tab.value], shown.value?.name, 'GameBanana'].filter(Boolean).join(' - '));

watch(
  () => props.view as GuildView,
  (view, before) => {
    if (view.name !== 'guild') return;
    const same = before?.name === 'guild' && before.id === view.id && before.model === view.model;
    if (!same) {
      shown.value = null;
      unknown.value = false;
      about.value = { model: view.model, id: view.id };
    }
    asking.value = null;
    wanted.value = view.join === true;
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
  <div v-else :key="`${shown.model}${shown.id}`" ref="top" class="post member guild">
    <GuildHead>
      <div v-if="dress?.banner" class="headline" :style="cssOf(dress.banner)" />
    </GuildHead>
    <GuildNumbers />
    <StyleSwitch :has="`${shown.name} has`" :title="`Style of this ${kindOf(shown.model)}`" theirs="See it as they made it" :href="original(path)" :turned-off="account?.prefs.memberStyles === false && style !== ''" :state="state" @choose="setOn" @retry="style === null ? askAddress() : retry()" />
    <GuildTabs :tab="tab" />
    <GuildOverview v-if="seen" v-show="tab === 'overview'" />
    <GuildSubmissions v-if="tab === 'submissions'" :part="part" />
    <GuildFeatured v-else-if="tab === 'featured'" />
    <GuildMembers v-else-if="tab === 'members'" />
    <GuildOpen v-else-if="tab === 'open'" />
    <GuildRules v-else-if="tab === 'rules'" />
    <GuildManage v-else-if="tab === 'manage'" />
    <JoinForm v-if="asking !== null" :skill="asking" @close="asking = null" />
    <p v-if="toast" class="toast" role="status">{{ toast }}</p>
  </div>
</template>
