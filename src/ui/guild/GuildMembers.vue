<script setup lang="ts">
import { type GuildMember, guildMembers } from '../../api/guildLists';
import { keys } from '../../queries/keys';
import { longAgo } from '../format';
import RowList from '../member/RowList.vue';
import MemberFace from '../post/MemberFace.vue';
import MemberName from '../post/MemberName.vue';
import { useGuild } from './context';

const { guild } = useGuild();
const { model, id } = guild;
const about = ({ role, at }: GuildMember) => [role, at && `joined ${longAgo(at)}`].filter(Boolean).join(', ');
</script>

<template>
  <section class="part">
    <h2 class="sr">Members</h2>
    <RowList v-slot="{ rows }" :of="[...keys.guild(model, id), 'members']" :source="guildMembers(model, id)" one="member" empty="No members yet.">
      <ul class="crowd">
        <li v-for="row in rows" :key="row.key">
          <a :href="row.who.url">
            <span class="face-box"><MemberFace :who="row.who" /><span v-if="row.who.online" class="live small" title="Online" /></span>
            <span><MemberName :who="row.who" /><small><template v-if="row.rank"><span class="guild-lead">{{ row.rank }}</span><template v-if="about(row)">, </template></template>{{ about(row) }}</small></span>
          </a>
        </li>
      </ul>
    </RowList>
  </section>
</template>
