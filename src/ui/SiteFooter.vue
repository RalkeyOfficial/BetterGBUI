<script setup lang="ts">
import { ALL_PAGES } from '../nav/links';
import { viewHref } from '../mode';

const MEMBERS = ['All members', 'Online now'];
const groups = ['Help', 'Rules and policies', 'Members', 'Network', 'Follow GameBanana'].map((title) => {
  const { links } = ALL_PAGES.find((group) => group.title === title)!;
  return { title, links: title === 'Members' ? links.filter((link) => MEMBERS.includes(link.name)) : links };
});
</script>

<template>
  <footer class="foot">
    <div class="foot-groups">
      <section v-for="group in groups" :key="group.title">
        <h2>{{ group.title }}</h2>
        <ul>
          <li v-for="link in group.links" :key="link.href">
            <a :href="link.href" :rel="link.external ? 'noreferrer' : undefined">{{ link.name }}</a>
          </li>
        </ul>
      </section>
    </div>
    <a class="foot-all" :href="viewHref({ name: 'all' })">All pages of GameBanana</a>
  </footer>
</template>

<style>
.foot {
  padding: 28px max(24px, calc((100% - 1480px) / 2 + 24px)) 40px;
  border-top: 1px solid var(--line);
  color: var(--muted);
  font-size: 14px;
}

.foot-groups {
  display: grid;
  grid-template-columns: repeat(5, auto);
  justify-content: space-between;
  gap: 24px 32px;
}

.foot h2 {
  margin-bottom: 6px;
  color: var(--text);
  font-size: 14px;
  font-weight: 600;
}

.foot a {
  display: inline-block;
  padding: 3px 0;
}

.foot a:hover {
  color: var(--text);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.foot .foot-all {
  margin-top: 20px;
  color: var(--accent);
}

@media (max-width: 899px) {
  .foot-groups {
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    gap: 24px 20px;
  }
}

@media (max-width: 759px) {
  .foot {
    padding: 24px 16px 32px;
  }
}
</style>
