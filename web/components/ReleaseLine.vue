<script setup>
import { computed } from 'vue'
import { ArrowDown, ArrowUp, Check, Copy, Download } from 'lucide-vue-next'
import TorrentDownload from './torrent-download.vue'
import { releaseDate } from '../utils/torrent-display.js'

const props = defineProps({
  api: { type:Object, required:true },
  item: { type:Object, required:true },
  loadPoster: { type:Function, required:true }
})
const emit = defineEmits(['open', 'copy'])
const release = computed(() => props.item.release)
const date = computed(() => releaseDate(props.item.createdDate || props.item.status.createdDate))
const subtitle = computed(() => {
  if (release.value.title !== props.item.name) return props.item.name
  return props.item.shortDescription || (typeof props.item.category === 'string' ? props.item.category : '')
})
const quality = computed(() => release.value.quality || release.value.audio.split(' ')[0])
let copiedAt = -Infinity

function copy() {
  copiedAt = performance.now()
  emit('copy', props.item)
}

function open() {
  if (performance.now() - copiedAt > 400) emit('open', props.item)
}
</script>

<template>
  <article class="resource" @click="open">
    <a href="#" class="name" :title="item.name" :aria-label="item.name" @click.prevent>
      <span v-if="quality" class="format" :class="{ uhd: ['4K','8K'].includes(quality) }">
        <strong>{{ quality }}</strong><small v-if="release.codec">{{ release.codec }}</small>
      </span>
      <div class="info">
        <div class="headline">
          <strong class="title">{{ release.title }}</strong>
          <span v-if="release.episode" class="episode">{{ release.episode }}</span>
          <span v-if="release.year" class="year">{{ release.year }}</span>
          <span v-if="release.subtitles" class="subs">{{ release.subtitles }}</span>
          <span v-if="item.offer" class="offer">{{ item.offer }}</span>
          <span v-if="item.downloaded" class="done"><Check :size="13" />已下载</span>
        </div>
        <view v-if="subtitle" class="filename" @longpress="copy">{{ subtitle }}</view>
      </div>
    </a>
    <span class="team" :title="release.team">{{ release.team || '–' }}</span>
    <div class="stats">
      <span class="size">{{ item.formattedSize }}</span>
      <span class="seeds" title="做种"><ArrowUp :size="14" />{{ item.status.seeders }}</span>
      <span class="peers" title="下载中"><ArrowDown :size="14" />{{ item.status.leechers }}</span>
      <span class="completed">{{ item.status.timesCompleted }}</span>
      <time :title="item.createdDate">{{ date.day }}<small>{{ date.time }}</small></time>
    </div>
    <div class="actions">
      <button class="copy" title="复制种子名称" aria-label="复制种子名称" tabindex="0" role="button"
        @click.stop="copy" @keydown.enter.prevent="copy" @keydown.space.prevent="copy"><Copy :size="16" /></button>
      <TorrentDownload class="download" :torrent="item" :api="api" :load-poster="loadPoster">
        <Download :size="16" /><span>下载</span>
      </TorrentDownload>
    </div>
  </article>
</template>

<style scoped>
.resource {
  display:grid;
  grid-template-columns:var(--release-columns);
  align-items:center;
  column-gap:var(--release-gap);
  padding:14px 10px;
  border-bottom:1px solid var(--line);
  cursor:pointer;
  font-size:13px;
  color:#40546e;
}
.name,.headline,.actions,button,.seeds,.peers,.done { display:flex; align-items:center; }
.name { gap:15px; min-width:0; color:var(--ink); text-decoration:none; }
.format {
  display:flex; flex-direction:column; justify-content:center; align-items:center;
  width:56px; min-height:44px; border-radius:9px; flex:none;
  background:#e0ebfa; color:#2e5790; line-height:1.4;
}
.format strong { max-width:100%; font-size:12px; font-weight:650; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.format small { color:#4d6584; font-size:10px; margin-top:1px; }
.format.uhd { background:#f9e9c9; color:#86510a; }
.uhd small { color:#796137; }
.info { min-width:0; }
.headline { gap:9px; flex-wrap:wrap; row-gap:4px; }
.title { font-size:16px; line-height:1.4; font-weight:620; overflow-wrap:anywhere; }
.episode { color:var(--accent); font-size:14px; font-weight:570; }
.year { color:var(--muted); }
.subs,.offer { border-radius:5px; font-weight:520; padding:1px 6px; line-height:17px; font-size:11px; }
.offer { color:var(--good); background:#d9f2e9; }
.subs { color:#485c76; background:var(--raised); }
.done { font-size:12px; gap:2px; color:var(--blue); }
.filename {
  display:block; text-wrap:pretty; color:var(--muted); margin-top:5px; line-height:1.45;
  font-size:13px; overflow-wrap:anywhere; -webkit-touch-callout:none;
}
.team { white-space:nowrap; text-overflow:ellipsis; overflow:hidden; font-weight:500; }
.stats { display:contents; }
.size { font-size:14px; color:var(--ink); font-weight:560; text-align:right; white-space:nowrap; }
.seeds,.peers { gap:3px; justify-content:center; font-weight:500; }
.seeds { color:var(--good); }
.peers { color:var(--blue); }
.completed,time { text-align:center; }
time { line-height:1.45; font-size:12px; color:#40546e; }
time small { display:block; margin-top:2px; font-size:12px; color:var(--muted); }
.actions { justify-content:flex-end; gap:9px; }
button {
  justify-content:center; gap:6px; color:var(--muted); background:none; margin:0;
  padding:0; width:33px; height:34px; border:0; font-size:13px; line-height:1;
}
.download { width:76px; border-radius:10px; background:var(--tint); color:var(--accent); font-weight:560; }
@media (hover:hover) {
  .resource:hover { background:#e7eff9; }
  .resource:hover .title,.copy:hover { color:var(--accent); }
  .download:hover { color:#fff; background:var(--action); }
}
@media(max-width:1330px){ .team { display:none; } }
@media(max-width:1160px){ .completed { display:none; } }
@media(max-width:1010px){ time { display:none; } }
@media(max-width:800px){
  .resource {
    padding:15px 0; grid-template-columns:minmax(0,1fr) 44px;
    gap:8px 10px; font-size:12px; position:relative;
  }
  .name,.info { display:contents; }
  .headline { grid-area:1/1; gap:5px 8px; }
  .format { grid-area:1/1; align-self:start; margin-top:1px; max-width:50px; width:auto; min-height:0; justify-self:start; border-radius:5px; padding:2px 0; min-width:48px; }
  .format strong { font-size:11px; }
  .format+.info .headline { padding-left:56px; }
  .format small,.year,.download span,.copy { display:none; }
  .title { font-size:16px; }
  .episode { font-size:13px; }
  .offer,.subs { padding:1px 5px; }
  .filename { grid-area:2/1; font-size:13px; margin:0; }
  .stats { grid-area:3/1; display:flex; gap:12px; align-items:center; flex-wrap:wrap; }
  .size { font-size:13px; }
  time { display:block; margin-left:auto; font-size:11px; color:var(--muted); }
  time small { display:none; }
  .actions { grid-area:1/2/4/3; }
  .download { width:44px; height:44px; border-radius:50%; }
  .download svg { width:19px; height:19px; }
  .download:active { background:#fdd2b5; }
}
@media(max-width:375px){
  .stats { gap:4px 8px; }
  .headline { grid-column:1/-1; }
  .actions { grid-row:2/4; }
  .headline { gap:4px 6px; }
  .title { font-size:15px; }
  .episode { font-size:12px; }
  .filename { font-size:12px; }
}
</style>
