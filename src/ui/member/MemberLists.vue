<script setup lang="ts">
import { setLike } from '../../api/acts';
import { type EntryRow, memberList } from '../../api/profileLists';
import { useMember } from './context';
import EntryRows from './EntryRows.vue';
import PartLinks from './PartLinks.vue';
import RowAct, { type RowChoice } from './RowAct.vue';
import RowList from './RowList.vue';

defineProps<{ part: string }>();
const { profile } = useMember();
const PARTS = {
  likes: 'Liked',
  thankedsubs: 'Thanked',
  votedpolls: 'Voted polls',
  ratedideas: 'Rated ideas',
  contributedbounties: 'Contributed bounties',
  awardedbounties: 'Awarded bounties',
  participatedcontests: 'Contests',
  solvedquestions: 'Solved questions',
};
const unlike = ({ entry }: EntryRow): RowChoice[] => [{ name: 'Remove like', act: async () => void (await setLike(entry.model, entry.id, false)) }];
</script>

<template>
  <section class="part">
    <h2 class="sr">Lists</h2>
    <PartLinks tab="lists" :parts="PARTS" :current="part" />
    <RowList :key="part" v-slot="{ rows, drop }" :source="memberList(profile.id, part)" one="submission" :empty="part === 'likes' && profile.own ? 'You have not liked anything yet.' : undefined">
      <EntryRows v-slot="{ row }" :rows="rows"><RowAct v-if="part === 'likes' && profile.own" :choices="unlike(row)" @gone="drop(row)" /></EntryRows>
    </RowList>
  </section>
</template>
