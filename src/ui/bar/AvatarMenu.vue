<script setup lang="ts">
import { computed, ref } from 'vue';
import { apiGet } from '../../api/client';
import type { PersonalMenu } from '../../api/types';
import { viewHref } from '../../mode';
import { linksIn } from '../../nav/html';
import type { NavLink } from '../../nav/links';
import { gb } from '../../origin';
import { type Account, clearAccount, isStaff, withheldCount } from '../../session';
import { openOriginal } from '../account';
import Icon from '../Icon.vue';
import MenuButton from '../MenuButton.vue';

const props = defineProps<{ account: Account }>();

const name = ref('Your points');
const shortcuts = ref<NavLink[]>([]);
const staff = ref(false);
const withheld = ref(0);

const warning = computed(() => `${withheld.value} withheld submission${withheld.value === 1 ? '' : 's'}`);
const points = computed(() => props.account.points.toLocaleString('en'));

withheldCount().then(
  (count) => (withheld.value = count),
  () => {},
);

// Everything here is extra. Without it, the menu's own links still work.
function load() {
  apiGet<PersonalMenu>('Member/Navigator/Personal').then(
    (menu) => {
      name.value = menu._sUsername || name.value;
      shortcuts.value = linksIn(menu._sShortcuts);
    },
    () => {},
  );
  isStaff().then((answer) => (staff.value = answer));
}
</script>

<template>
  <MenuButton label="Your account" icon-only :dot="withheld ? 'warning' : undefined" :dot-label="warning" @open="load">
    <template #button>
      <img v-if="account.avatar" class="avatar" :src="account.avatar" alt="" width="30" height="30" />
      <Icon v-else name="user" />
    </template>
    <a :href="gb(`/members/stats/points/${account.id}`)">
      <span><strong>{{ name }}</strong><small>{{ points }} points</small></span>
    </a>
    <hr />
    <a :href="gb(`/members/${account.id}`)"><Icon name="user" />Your profile</a>
    <a :href="viewHref({ name: 'uploads' })"><Icon name="folder-up" />My uploads</a>
    <a :href="viewHref({ name: 'activity' })"><Icon name="activity" />My activity</a>
    <a :href="viewHref({ name: 'people' })"><Icon name="users" />People</a>
    <a :href="viewHref({ name: 'status' })">
      <Icon name="shield" />Account status<span v-if="withheld" class="count">{{ withheld }}</span>
    </a>
    <template v-if="shortcuts.length">
      <hr />
      <p class="panel-title">Your shortcuts</p>
      <ul aria-label="Your shortcuts">
        <li v-for="link in shortcuts" :key="link.href">
          <a :href="link.href">{{ link.name }}</a>
        </li>
      </ul>
    </template>
    <hr />
    <a :href="viewHref({ name: 'settings', section: 'account' })"><Icon name="settings" />Settings</a>
    <button v-if="staff" type="button" @click="openOriginal"><Icon name="wrench" />Staff tools</button>
    <button type="button" @click="openOriginal"><Icon name="undo-2" />View original page</button>
    <hr />
    <a :href="gb('/members/account/logout')" @click="clearAccount"><Icon name="log-out" />Log out</a>
  </MenuButton>
</template>

<style>
.avatar {
  display: block;
  border-radius: 4px;
  object-fit: cover;
}

.count {
  min-width: 22px;
  margin-left: auto;
  padding: 1px 7px;
  border-radius: 99px;
  background: var(--danger);
  color: var(--bg);
  font-size: 13px;
  font-weight: 700;
  text-align: center;
}
</style>
