<script setup lang="ts">
import { computed, reactive } from 'vue';
import { creditsIn, needsIn } from '../../form/write';
import { sectionOf } from '../../nav/sections';
import { amount, size } from '../format';
import Icon from '../Icon.vue';
import RichText from '../post/RichText.vue';
import { isThere, PARTS, type PartKey } from './parts';
import PreviewSlot from './PreviewSlot.vue';
import { useForm } from './useForm';

/** The post as others will see it, made of what is sent. */
const emit = defineEmits<{ edit: [parts: PartKey[]] }>();
const { model, values, copy, attached, category, shown } = useForm();

const isFilled = (...parts: PartKey[]) => parts.some((part) => PARTS[part].filled(values.value, copy.value));
const there = (...parts: PartKey[]) => parts.filter((part) => isThere(part, values.value, copy.value));
const filled = (list: string[]) => list.map((one) => one.trim()).filter(Boolean);

const SMALL = 5;
/** Those the browser cannot show. */
const unseen = reactive(new Set<string>());
const pictures = computed(() => values.value.pictures.map(({ id, name, caption }) => ({ id, name, caption: caption.trim(), url: unseen.has(attached.urlOf(id)) ? '' : attached.urlOf(id) })));
const small = computed(() => pictures.value.slice(1, 1 + SMALL));
const videos = computed(() => filled(values.value.media).length);
const credits = computed(() => creditsIn(values.value));
const needs = computed(() => (values.value.needs === 'no' ? [] : needsIn(values.value)));
const links = computed(() => values.value.alt.filter(({ url, name }) => url.trim() || name.trim()));
</script>

<template>
  <div class="add-preview">
    <div class="add-pre-head">
      <PreviewSlot slim :parts="['category']" name="Category" :has="isFilled('category')" @edit="emit('edit', $event)">
        <span class="add-pre-way">{{ sectionOf(model).name }}<template v-for="one in category.path.value.length ? category.path.value : [{ id: 0, name: shown('category') }]" :key="one.id"><Icon name="chevron-right" />{{ one.name }}</template></span>
      </PreviewSlot>
      <PreviewSlot slim :parts="['title']" name="Title" :has="isFilled('title')" @edit="emit('edit', $event)"><span class="add-pre-title">{{ values.title.trim() }}</span></PreviewSlot>
      <PreviewSlot slim :parts="['subtitle']" name="Subtitle" :has="isFilled('subtitle')" @edit="emit('edit', $event)"><span>{{ values.subtitle.trim() }}</span></PreviewSlot>
      <div class="add-pre-line">
        <PreviewSlot slim :parts="['version']" name="Version" :has="isFilled('version')" @edit="emit('edit', $event)"><span>Version {{ values.version.trim() }}</span></PreviewSlot>
        <PreviewSlot slim :parts="['ratings']" name="Content Ratings" :has="isFilled('ratings')" @edit="emit('edit', $event)"><span>{{ values.ratings.length ? shown('ratings') : 'No content ratings' }}</span></PreviewSlot>
      </div>
    </div>
    <div class="add-pre-cols">
      <div>
        <PreviewSlot room="big" :parts="['pics', 'media']" name="Screenshots and videos" :has="isFilled('pics', 'media') || pictures.length > 0" @edit="emit('edit', $event)">
          <span class="add-shots">
            <template v-if="pictures[0]">
              <img v-if="pictures[0].url" class="add-shot" :src="pictures[0].url" alt="" decoding="async" @error="unseen.add(pictures[0].url)" />
              <span v-else class="add-shot"><Icon name="image" />{{ pictures[0].name }}</span>
              <small v-if="pictures[0].caption">{{ pictures[0].caption }}</small>
            </template>
            <span v-if="small.length" class="add-minis">
              <span v-for="one in small" :key="one.id"><img v-if="one.url" :src="one.url" alt="" decoding="async" @error="unseen.add(one.url)" /><span v-else :title="one.name"><Icon name="image" /></span><small v-if="one.caption" :title="one.caption">{{ one.caption }}</small></span>
              <small v-if="pictures.length > 1 + SMALL">{{ pictures.length - 1 - SMALL }} more</small>
            </span>
            <small v-if="videos">{{ amount(videos, 'video, GIF or 3D model') }}</small>
          </span>
        </PreviewSlot>
        <PreviewSlot room="mid" :parts="['body', ...there('toc')]" name="Body" :has="isFilled('body')" @edit="emit('edit', $event)">
          <template #behind><RichText :html="values.body" /></template>
        </PreviewSlot>
        <PreviewSlot v-if="there('comments', 'asks').length" :parts="there('comments', 'asks')" name="Comments" has @edit="emit('edit', $event)">
          <span><b>Comments</b><small>{{ shown('comments') }}</small><small v-if="isFilled('asks')">{{ shown('asks') }}</small></span>
        </PreviewSlot>
      </div>
      <div>
        <PreviewSlot room="mid" :parts="['files', ...there('alt', 'oneclick')]" name="Files" :has="isFilled('files', 'alt', 'oneclick') || links.length > 0" @edit="emit('edit', $event)">
          <span>
            <b>Files</b>
            <small v-for="one in values.files" :key="one.id">{{ one.name }}, {{ size(one.size) }}{{ one.version.trim() && `, version ${one.version.trim()}` }}{{ one.about.trim() && `: ${one.about.trim()}` }}</small>
            <small v-if="!values.files.length">No file yet</small>
            <small v-for="(one, i) in links" :key="i">{{ one.name.trim() || one.url.trim() }}</small>
            <small v-if="isFilled('oneclick')">1-Click: {{ shown('oneclick') }}</small>
          </span>
        </PreviewSlot>
        <PreviewSlot v-if="there('reqs', 'install').length" :parts="there('reqs', 'install')" name="Requirements and how to install" :has="isFilled('reqs', 'install')" @edit="emit('edit', $event)">
          <span>
            <b>Installing</b>
            <small v-if="values.needs === 'no'">Needs only the game</small>
            <small v-for="one in needs" :key="one.id">{{ one.name || one.url }}{{ [one.level, one.kind === 'other' ? '' : one.state].some(Boolean) ? ': ' : '' }}{{ [one.level, one.kind === 'other' ? '' : one.state].filter(Boolean).join(', ') }}</small>
            <small v-if="isFilled('install')">{{ shown('install') }}</small>
          </span>
        </PreviewSlot>
        <PreviewSlot :parts="['authors', ...there('studio', 'helpers')]" name="Authors" :has="credits.length > 0" @edit="emit('edit', $event)">
          <span class="add-pre-credits">
            <b>Credits</b>
            <span v-for="(group, i) in credits" :key="i"><small>{{ group.name || 'No heading yet' }}</small><span v-for="one in group.people" :key="one.id">{{ one.name || (one.me ? 'You' : 'No name yet') }}<small v-if="one.role">{{ one.role }}</small></span></span>
            <span v-if="isFilled('studio')"><small>Studio</small><span>{{ shown('studio') }}</span></span>
            <span v-if="isFilled('helpers')"><small>Contributing Studios</small><span>{{ shown('helpers') }}</span></span>
          </span>
        </PreviewSlot>
        <PreviewSlot :parts="['ai', 'port']" name="AI use, and whether it is a port" :has="isFilled('ai', 'port')" @edit="emit('edit', $event)">
          <span><b>How it was made</b><small>{{ shown('ai') || 'AI use is not filled in' }}</small><small>{{ { '': 'Port is not filled in', yes: 'A port', no: 'Not a port' }[values.port] }}</small></span>
        </PreviewSlot>
        <PreviewSlot v-if="there('tags').length" :parts="['tags']" name="Tags" :has="isFilled('tags')" @edit="emit('edit', $event)">
          <span class="add-pre-tags"><span v-for="(tag, i) in filled(values.tags)" :key="i">{{ tag }}</span></span>
        </PreviewSlot>
        <PreviewSlot :parts="['license', ...there('paid')]" name="License" :has="isFilled('license', 'paid')" @edit="emit('edit', $event)">
          <span><b>License</b><small>{{ shown('license') }}</small><small v-if="isFilled('paid')">{{ shown('paid') }}</small></span>
        </PreviewSlot>
        <PreviewSlot v-if="there('notes').length" :parts="['notes']" name="DevNotes" :has="isFilled('notes')" @edit="emit('edit', $event)">
          <span><b>DevNotes</b><small>{{ shown('notes') }}</small></span>
        </PreviewSlot>
      </div>
    </div>
  </div>
</template>
