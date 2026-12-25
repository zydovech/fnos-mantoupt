<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef } from 'vue'
import { ArrowDownToLine, ChevronDown, ChevronRight, CircleAlert, FileVideo, Folder, LoaderCircle, X } from 'lucide-vue-next'
import MediaGlyph from './MediaGlyph.vue'

const props = defineProps<{
  item: {
    title:string, name:string, size?:string, category:string, poster?:string, year?:string | number
    release: {
      original:string, team:string, episode:string, quality:string, hdr:string,
      source:string, subtitles:string, codec:string, audio:string
    }
  }
  busy:boolean
  error:string
}>()
const emit = defineEmits<{ cancel:[], submit:[] }>()
const sheet = shallowRef<HTMLDialogElement>()
const missing = shallowRef(false)
const release = props.item.release
const poster = computed(() => missing.value ? '' : props.item.poster)
const subtitle = [release.original !== props.item.title && release.original, props.item.year].filter(Boolean).join(' · ')
const tags = [release.episode, release.quality, release.hdr, release.subtitles].filter(Boolean)
const info = [release.team, release.source, release.codec, release.audio].filter(Boolean).join(' · ')
let swipeStart = 0

function cancel() {
  if (!props.busy) emit('cancel')
}

function releaseSwipe(event:TouchEvent) {
  if (event.changedTouches[0].clientY - swipeStart > 55) cancel()
}

onMounted(() => sheet.value?.showModal())
onBeforeUnmount(() => sheet.value?.close())
</script>

<template>
  <dialog ref="sheet" class="download-sheet" aria-label="确认下载" aria-modal="true" :aria-busy="busy"
    @click.self="cancel" @cancel.prevent="cancel">
    <section class="panel">
      <img v-if="poster" class="spill" :src="poster" alt="" referrerpolicy="no-referrer" />
      <header class="identity" @touchstart.passive="swipeStart = $event.touches[0].clientY" @touchend.passive="releaseSwipe">
        <div class="art">
          <img v-if="poster" :src="poster" referrerpolicy="no-referrer" alt="" @error="missing = true" />
          <MediaGlyph v-else :name="item.name" :category="item.category" />
        </div>
        <div class="caption">
          <h2>{{ item.title }}</h2>
          <p v-if="subtitle">{{ subtitle }}</p>
          <div v-if="tags.length" class="formats">
            <span v-for="tag in tags" :key="tag" :class="{ quality: tag === release.quality }">{{ tag }}</span>
          </div>
        </div>
        <button class="close" role="button" aria-label="取消下载" tabindex="0" :disabled="busy" @click="cancel"
          @keydown.enter.prevent="cancel" @keydown.space.prevent="cancel"><X :size="18" /></button>
      </header>
      <details v-if="item.name && item.title !== item.name" class="edition-info">
        <summary class="row">
          <FileVideo :size="18" /><span>{{ info || '原始文件名' }}</span><ChevronDown class="arrow" :size="16" />
        </summary>
        <div class="filename">{{ item.name }}</div>
      </details>
      <div class="destination row">
        <Folder :size="18" />qBittorrent
        <template v-if="item.category"><ChevronRight :size="14" /><span>{{ item.category }}</span></template>
      </div>
      <div v-if="error" role="alert" class="problem"><CircleAlert :size="16" />{{ error }}</div>
      <button class="start" role="button" tabindex="0" :disabled="busy" @click="emit('submit')"
        @keydown.enter.prevent="!$event.repeat && emit('submit')" @keydown.space.prevent="emit('submit')">
        <LoaderCircle v-if="busy" class="spinner" :size="19" />
        <ArrowDownToLine v-else :size="19" :stroke-width="2.2" />
        <span>{{ busy ? '正在添加' : error ? '重试' : '开始下载' }}</span>
        <span v-if="item.size && item.size !== '未知大小'" class="amount">{{ item.size }}</span>
      </button>
    </section>
  </dialog>
</template>

<style scoped>
.download-sheet {
  position:fixed; inset:0; margin:auto; color:var(--ink); background:var(--surface); padding:0;
  width:min(468px, 100vw - 40px); max-height:calc(var(--viewport-height) - 36px);
  border:none; border-radius:20px; overscroll-behavior:contain; overflow:auto; box-sizing:border-box;
  box-shadow:0 0 0 1px var(--line),var(--shadow);
}
.download-sheet[open] { animation:pop .19s ease-out; }
.download-sheet::backdrop {
  background:var(--scrim); -webkit-backdrop-filter:blur(4px); backdrop-filter:blur(4px); touch-action:none;
}
.panel { padding:24px; position:relative; isolation:isolate; overflow:hidden; }
.spill {
  position:absolute; z-index:-1; inset:-30% -25% auto; width:125%; height:84%; object-fit:cover;
  object-position:50% 36%; opacity:.08; filter:blur(36px) saturate(120%);
  mask-image:linear-gradient(150deg,#000 13%,#0008 52%,transparent 85%);
}
.identity { display:flex; align-items:center; gap:17px; padding:0 0 20px; }
.art {
  flex:none; width:81px; aspect-ratio:2/3; border-radius:10px; overflow:hidden;
  box-shadow:var(--card-shadow); position:relative;
}
.art img,.art :deep(.glyph) { width:100%; height:100%; position:absolute; inset:0; object-fit:cover; }
.art :deep(.glyph svg) { width:32px; height:32px; }
.art::after { content:''; position:absolute; inset:0; border-radius:inherit; box-shadow:inset 0 0 0 1px var(--line); }
.caption { min-width:0; flex:1; }
h2,p { margin:0; overflow-wrap:anywhere; }
h2 { font-size:21px; font-weight:680; line-height:1.35; padding-right:28px; }
p { color:var(--muted); margin-top:4px; font-size:14px; }
.formats { margin-top:13px; display:flex; gap:6px; flex-wrap:wrap; }
.formats span { font-size:12px; color:var(--ink); line-height:21px; font-weight:550; border-radius:6px; padding:0 7px; background:var(--raised); }
.formats .quality { color:var(--accent); background:var(--tint); }
button {
  display:flex; align-items:center; justify-content:center; margin:0; border:0; line-height:1.3;
  cursor:pointer; color:inherit; padding:0;
}
.close { position:absolute; top:15px; right:15px; width:40px; height:40px; background:transparent; color:var(--muted); border-radius:50%; }
.close::before { content:''; position:absolute; inset:4px; background:var(--raised); border-radius:50%; }
.close svg { position:relative; }
.row { display:flex; align-items:center; gap:11px; font-size:14px; color:var(--ink); min-height:45px; }
.row svg,.problem svg { flex:none; color:var(--muted); }
.edition-info { border-block:1px solid var(--line); }
summary { cursor:pointer; list-style:none; }
summary::-webkit-details-marker { display:none; }
summary span { padding:11px 0; overflow-wrap:anywhere; }
.arrow { margin-left:auto; transition:transform .16s; }
details[open] .arrow { transform:rotate(180deg); }
.filename { color:var(--muted); user-select:text; overflow-wrap:anywhere; padding:0 8px 14px 29px; font-size:13px; line-height:1.55; }
.destination svg:nth-child(2) { margin-inline:-5px; color:var(--muted); }
.destination span { color:var(--ink); font-weight:520; }
.start {
  width:100%; min-height:48px; gap:8px; margin-top:13px; border-radius:12px;
  font-size:16px; font-weight:640; background:var(--action); color:#fff;
}
.amount { padding-left:12px; margin-left:4px; border-left:1px solid #ffffff66; line-height:1.1; font-size:14px; font-weight:560; }
.problem { display:flex; align-items:center; color:var(--danger); font-size:14px; gap:8px; overflow-wrap:anywhere; padding-block:5px; }
.problem svg { color:inherit; }
.spinner { animation:spin 1s linear infinite; }
.start[disabled],.close[disabled] { color:var(--muted); cursor:default; }
.start[disabled],.close[disabled]::before { background:var(--raised); }
.start[disabled] .amount { border-color:var(--line); }
.start:not([disabled]):active { background:var(--action-hover); }
.close:not([disabled]):active::before { background:var(--line); }
@media(hover:hover) {
  .start:not([disabled]):hover { background:var(--action-hover); }
  .close:not([disabled]):hover::before { background:var(--line); }
  .close:not([disabled]):hover,summary:hover,summary:hover svg { color:var(--accent); }
}
@media(max-width:700px) {
  .download-sheet {
    inset:auto 0 0; width:100%; max-width:none; max-height:calc(var(--viewport-height) - var(--safe-top) - 8px);
    margin:0; border-radius:24px 24px 0 0;
  }
  .download-sheet[open] { animation:rise .26s cubic-bezier(.2,.85,.3,1); }
  .panel { padding:0 max(20px,var(--gutter)) max(21px,var(--safe-bottom)); }
  .identity { position:relative; gap:15px; padding:30px 0 19px; touch-action:pan-x; }
  .identity::before { content:''; position:absolute; top:9px; left:calc(50% - 18px); width:36px; height:4px; border-radius:4px; background:var(--line-strong); }
  .close { width:44px; height:44px; top:18px; right:-10px; }
  .close::before { inset:7px; }
  .art { width:clamp(66px,20vw,90px); }
  h2 { font-size:21px; }
  .row { min-height:48px; }
  .start { min-height:51px; margin-top:11px; }
}
@media(max-width:359px){
  .identity { gap:12px; }
  .formats { gap:4px; margin-top:8px; }
  .formats span { padding:0 5px; }
  h2 { font-size:18px; }
  .row { font-size:13px; }
}
@keyframes pop { from { transform:scale(.97); opacity:.2; } }
@keyframes rise { from { transform:translateY(100%); } }
@keyframes spin { to { transform:rotate(360deg); } }
</style>
