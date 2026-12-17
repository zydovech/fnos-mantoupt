<script setup>
import { computed, onMounted, onUnmounted, shallowRef } from 'vue'
import { ChevronDown, Copy, Download, Star } from 'lucide-vue-next'
import MediaGlyph from './MediaGlyph.vue'
import ReleaseLine from './ReleaseLine.vue'
import ReleaseStats from './ReleaseStats.vue'
import TorrentDownload from './torrent-download.vue'
import { groupLabel } from '../utils/resource-groups.js'

const props = defineProps({
  group: { type:Object, required:true },
  api: { type:Object, required:true },
  loadPoster: { type:Function, required:true },
  initiallyOpen: Boolean
})
const emit = defineEmits(['open','copy'])
const root = shallowRef(null)
const movie = shallowRef(null)
const failed = shallowRef(false)
const open = shallowRef(props.initiallyOpen)
const item = computed(() => props.group.items[0])
const release = computed(() => item.value.release)
const multiple = computed(() => props.group.items.length > 1)
const expanded = computed(() => multiple.value && open.value)
const poster = computed(() => failed.value ? '' : movie.value?.coverUrl)
const title = computed(() => {
  const translated = movie.value?.translatedName
  return translated && translated !== '未知' && /[\u3400-\u9fff]/.test(translated) ? translated : release.value.title
})
const original = computed(() => {
  const name = movie.value?.filmName
  return name && name !== '未知' && name !== title.value ? name : release.value.original
})
const rating = computed(() => {
  if (Number(item.value.doubanRating) > 0) return '豆瓣 ' + Number(item.value.doubanRating).toFixed(1)
  if (Number(item.value.imdbRating) > 0) return 'IMDb ' + Number(item.value.imdbRating).toFixed(1)
  return ''
})
const details = computed(() => {
  const info = movie.value
  const year = info?.year && info.year !== '未知' ? info.year : release.value.year
  const genres = info?.genres?.slice(0,2).join(' / ')
  const category = typeof item.value.category === 'string' ? item.value.category.split('/')[0] : ''
  return [year, info?.countries?.[0], genres || (category !== '未知' && category)].filter(Boolean).join('  ·  ')
})
const summary = computed(() => groupLabel(props.group.items))

let observer
let request
async function fetchCover() {
  const active = new AbortController()
  request = active
  const result = await props.loadPoster(item.value, active.signal)
  if (active.signal.aborted) return
  movie.value = result
  observer?.disconnect()
}

onMounted(() => {
  if (!props.group.mediaId) return
  if (!window.IntersectionObserver) return fetchCover()
  observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) fetchCover()
    else request?.abort()
  }, { rootMargin:'220px 0px' })
  observer.observe(root.value)
})
onUnmounted(() => {
  observer?.disconnect()
  request?.abort()
})

function select() {
  if (multiple.value) open.value = !open.value
  else emit('open', item.value)
}
</script>

<template>
  <article ref="root" class="resource" :class="{ expanded, multiple, single:!multiple }">
    <div class="summary" @click="select" @longpress="!multiple && emit('copy', item)">
      <img v-if="expanded && poster" class="ambience" :src="poster" alt="" referrerpolicy="no-referrer" />
      <div class="cover">
        <img v-if="poster" :src="poster" alt="" referrerpolicy="no-referrer" decoding="async" @error="failed = true" />
        <MediaGlyph v-else :name="item.title" :category="String(item.category || '')" />
      </div>
      <div class="info">
        <a href="#" class="title" :aria-expanded="multiple ? expanded : undefined" :title="multiple ? title : item.title" @click.prevent>
          {{ title }}
        </a>
        <span v-if="original && multiple" class="original">{{ original }}</span>
        <div class="details">
          <span v-if="rating" class="score"><Star :size="12" fill="currentColor" />{{ rating }}</span>
          <span class="description">{{ details }}</span>
        </div>
        <div v-if="!expanded && summary" class="technical">{{ summary }}</div>
        <ReleaseStats v-if="!multiple" class="single-stats" :item="item" />
      </div>
      <div v-if="multiple" class="toggle">
        <span>{{ group.items.length }} 条资源</span>
        <ChevronDown :size="18" />
      </div>
      <div v-else class="actions">
        <button class="copy" aria-label="复制名称" title="复制名称" @click.stop="emit('copy',item)"><Copy :size="16" /></button>
        <TorrentDownload class="add" :api="api" :torrent="item" :movie="movie"><Download :size="17" /><span>下载</span></TorrentDownload>
      </div>
    </div>
    <div v-if="expanded" class="versions">
      <ReleaseLine v-for="record in group.items" :key="record.id" :item="record" :api="api" :movie="movie"
        @open="emit('open',$event)" @copy="emit('copy',$event)" />
    </div>
  </article>
</template>

<style scoped>
.resource { border-bottom:1px solid #ffffff10; }
.summary {
  position:relative;
  isolation:isolate;
  display:flex;
  align-items:center;
  gap:18px;
  padding:16px 0;
  cursor:pointer;
}
.cover {
  flex:none;
  display:grid;
  place-items:center;
  position:relative;
  width:70px;
  aspect-ratio:5/7;
  border-radius:9px;
  overflow:hidden;
  background:linear-gradient(145deg,#292e39,#1a1e25);
  box-shadow:0 4px 12px #0002;
}
.cover img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
.cover::after{position:absolute;inset:0;content:"";border-radius:inherit;box-shadow:inset 0 0 0 1px #ffffff14;}
.cover :deep(.glyph) { width:100%; height:100%; border-radius:0; }
.cover :deep(.glyph svg) { width:26px; height:26px; }
.info { flex:1; min-width:0; }
.title,.original,.technical,.description { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.title {
  width:max-content;
  max-width:100%;
  font-size:18px;
  font-weight:640;
  line-height:1.4;
  color:var(--ink);
  text-decoration:none;
}
.original { font-size:13px; color:#d3d6df; margin-top:2px; }
.details,.actions,.toggle,.score,button { display:flex; align-items:center; }
.details { gap:10px; margin-top:5px; font-size:13px; color:var(--muted); }
.score { flex:none; color:#efc173; font-size:12px; gap:4px; font-weight:550; }
.technical { margin-top:6px; font-size:13px; color:#bec4cf; }
.toggle { gap:8px; font-size:13px; font-weight:500; color:var(--accent); white-space:nowrap; }
.toggle svg { transition:transform .18s; }
.expanded .toggle svg { transform:rotate(180deg); }
.actions { gap:8px; }
button { margin:0; border:0; background:none; color:var(--muted); padding:0; height:34px; width:34px; line-height:1; justify-content:center; gap:6px; }
.add { background:#ff915916; color:var(--accent); font-size:13px; border-radius:10px; width:80px; font-weight:570; }
.expanded { margin:13px 0; border-radius:16px; background:#1a1d23; border:1px solid #ffffff0a; overflow:hidden; }
.expanded .summary { padding:18px; overflow:hidden; background:linear-gradient(110deg,#2b303b,transparent); }
.expanded .cover { width:80px; }
.expanded .title { font-size:21px; }
.ambience { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; object-position:center 30%; filter:blur(28px); opacity:.36; mask-image:linear-gradient(105deg,black,transparent 90%); z-index:-1; }
.versions { padding:0 18px; }
@media (hover:hover) {
  .summary:hover .title,.copy:hover { color:var(--accent); }
  .add:hover { color:#24140b; background:var(--accent); }
}
@media(min-width:901px){
  .single .info { display:grid; grid-template-columns:minmax(0,1fr) auto; column-gap:26px; align-items:center; }
  .single .title,.single .technical,.single .details { grid-column:1; }
  .single-stats { grid-column:2; grid-row:1/4; max-width:310px; justify-content:flex-end; }
  .single-stats :deep(.size) { font-size:14px; }
  .single-stats :deep(.peers) { min-width:102px; gap:14px; }
  .single-stats :deep(.seeds) { min-width:39px; }
}
@media(max-width:900px){
  .single-stats { margin-top:7px; }
  .summary { gap:14px; }
}
@media(max-width:700px){
  .summary { gap:13px; padding:15px 0; }
  .single .info { padding-right:52px; }
  .single-stats { margin-right:-52px; margin-top:9px; }
  .single .actions { position:absolute; right:0; top:calc(50% - 30px); }
  .cover { width:clamp(68px,19vw,84px); }
  .title { font-size:17px; }
  .details { gap:7px; font-size:12px; margin-top:5px; }
  .score { font-size:11px; gap:3px; }
  .technical { font-size:12px; margin-top:7px; }
  .toggle { gap:3px; font-size:12px; }
  .multiple .summary { display:grid; grid-template-columns:auto minmax(0,1fr); grid-template-rows:1fr auto; row-gap:6px; }
  .multiple .cover { grid-row:1/3; }
  .multiple .info { align-self:end; }
  .multiple .toggle { align-self:start; }
  .original { font-size:12px; margin-top:3px; }
  .expanded { margin:12px 0; border-radius:15px; }
  .expanded .summary { padding:14px; column-gap:13px; }
  .expanded .cover { width:73px; }
  .expanded .title { font-size:18px; }
  .versions { padding-inline:14px; }
  .actions .copy,.add span { display:none; }
  .add { width:44px; height:44px; border-radius:50%; }
  .add:active { background:#ff915932; }
  .add svg { width:19px; height:19px; }
}
@media(max-width:365px){
  .summary { gap:10px; }
  .cover { width:62px; }
  .title { font-size:16px; }
  .toggle { font-size:11px; }
  .details { font-size:11px; }
}
</style>
