<script setup>
import { computed } from 'vue'
import { Copy, Download } from 'lucide-vue-next'
import ReleaseStats from './ReleaseStats.vue'
import TorrentDownload from './torrent-download.vue'

const props = defineProps({ api:{type:Object,required:true}, item:{type:Object,required:true}, movie:Object, raw:Boolean })
const emit = defineEmits(['open','copy'])
const release = computed(() => props.item.release)
const description = computed(() => {
  const r = release.value
  return [r.team && r.source, r.codec, r.audio].filter(Boolean).join(' · ')
})
</script>

<template>
  <div class="edition" :class="{ raw }" @click="emit('open',item)" @longpress="emit('copy',item)">
    <a href="#" class="version" :title="item.title" :aria-label="item.title" @click.prevent>
      <span v-if="raw" class="filename">{{ item.title }}</span>
      <template v-else>
        <span class="format">
          <strong v-if="release.episode" class="episode">{{ release.episode }}</strong>
          <b v-if="release.quality" class="quality" :class="{uhd:['4K','8K'].includes(release.quality)}">{{ release.quality }}</b>
          <strong>{{ release.team || release.source || (!release.episode && !release.quality ? item.title : '') }}</strong>
          <b v-if="release.hdr && release.hdr !== 'SDR'" class="hdr">{{ release.hdr }}</b>
          <b v-if="release.subtitles" class="sub">{{ release.subtitles }}</b>
        </span>
        <span class="specs">{{ description || item.title }}</span>
      </template>
    </a>
    <ReleaseStats class="line-stats" :item="item" />
    <div class="actions">
      <button class="copy" aria-label="复制名称" title="复制名称" @click.stop="emit('copy',item)"><Copy :size="16" /></button>
      <TorrentDownload class="download" :api="api" :torrent="item" :movie="movie"><Download :size="17" /><span>下载</span></TorrentDownload>
    </div>
  </div>
</template>

<style scoped>
.edition {
  display:grid;
  grid-template-columns:minmax(0,1fr) auto auto;
  align-items:center;
  column-gap:22px;
  padding:15px 0;
  cursor:pointer;
}
.edition+.edition,.raw { border-top:1px solid #ffffff0e; }
.version { display:block; min-width:0; text-decoration:none; color:var(--ink); }
.format,.actions,button { display:flex; align-items:center; }
.format { gap:8px; font-size:15px; line-height:21px; flex-wrap:wrap; }
.format strong { font-weight:560; overflow-wrap:anywhere; }
.episode { color:#e1deee; font-variant-numeric:tabular-nums; }
.quality,.hdr,.sub { font-weight:640; font-size:12px; line-height:19px; padding:0 6px; border-radius:5px; }
.quality { background:#90b7ff1c; color:#a9c7f9; }
.quality.uhd { background:#ffcc6c1a; color:#f5ce8a; }
.sub { color:#c6d3dd; background:#c0e2ff12; }
.hdr { color:#c7b6fb; background:#b599ff18; }
.filename,.specs { display:block; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
.specs { margin-top:5px; font-size:13px; color:var(--muted); }
.filename { font-size:15px; font-weight:520; }
.actions { gap:8px; }
button { justify-content:center; gap:6px; color:var(--muted); background:none; margin:0; padding:0; width:34px; height:34px; border:0; font-size:13px; line-height:1; }
.download { width:80px; color:var(--accent); background:#ff915916; border-radius:10px; font-weight:570; }
@media(hover:hover){
  .edition:hover .version,.copy:hover { color:var(--accent); }
  .download:hover { color:#21150e; background:var(--accent); }
}
@media(min-width:901px){
  .line-stats { display:grid; grid-template-columns:72px 90px 56px 108px; justify-items:start; }
  .line-stats :deep(.offer) { grid-column:2; }
  .line-stats :deep(.done) { grid-column:3; }
  .line-stats :deep(.peers) { grid-column:4; gap:14px; }
  .line-stats :deep(.seeds) { min-width:42px; }
}
@media(max-width:900px){
  .edition { grid-template-columns:minmax(0,1fr) auto; row-gap:8px; column-gap:10px; }
  .actions { grid-column:2; grid-row:1/3; }
  .line-stats { grid-area:2/1; }
  .specs { white-space:normal; overflow-wrap:anywhere; }
}
@media(max-width:700px){
  .edition { padding:15px 0; }
  .actions .copy,.download span { display:none; }
  .download { width:44px; height:44px; border-radius:50%; }
  .download svg { width:19px; height:19px; }
  .download:active { background:#ff915932; }
  .format { gap:5px 7px; font-size:14px; }
  .quality,.hdr,.sub { font-size:11px; }
  .filename { white-space:normal; line-height:1.48; font-size:14px; overflow-wrap:anywhere; }
  .specs { font-size:12px; line-height:18px; }
}
</style>
