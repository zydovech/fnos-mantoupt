<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { Check, ChevronRight } from 'lucide-vue-next'

const props = defineProps<{ item:{ title:string, episode?:string, quality?:string, size?:string } }>()
const emit = defineEmits<{ view:[], dismiss:[] }>()
const details = [props.item.episode, props.item.quality, props.item.size].filter(Boolean).join(' · ')
let timer:ReturnType<typeof setTimeout>
function pause() {
  clearTimeout(timer)
}
function resume() {
  pause()
  timer = setTimeout(() => emit('dismiss'), 7000)
}
onMounted(resume)
onUnmounted(pause)
</script>

<template>
  <aside class="download-notice" role="status" @mouseenter="pause" @mouseleave="resume" @focusin="pause"
    @focusout="resume" @keydown.esc="emit('dismiss')">
    <div class="check"><Check :size="18" :stroke-width="2.7" /></div>
    <div class="message">
      <strong>已加入下载队列</strong>
      <div class="description"><span>{{ item.title }}</span><small v-if="details">{{ details }}</small></div>
    </div>
    <a href="#" @click.prevent="emit('view')">查看下载<ChevronRight :size="16" /></a>
  </aside>
</template>

<style scoped>
.download-notice {
  display:flex; align-items:center; gap:12px; padding:12px 16px; z-index:90; position:fixed;
  bottom:calc(var(--statusbar-height) + 16px);
  box-sizing:border-box; width:min(428px,100vw - 32px); margin:auto; left:var(--sidebar-width); right:0;
  background:var(--surface); border:1px solid var(--line); border-radius:16px; color:var(--ink);
  box-shadow:var(--shadow); animation:appear .23s ease-out;
}
.check { display:grid; place-items:center; width:31px; height:31px; background:var(--good); color:#fff; border-radius:50%; flex:none; }
.message { min-width:0; flex:1; }
strong { font-size:15px; font-weight:600; }
.description { display:flex; align-items:baseline; gap:7px; font-size:12px; margin-top:1px; color:var(--muted); }
.description span { text-overflow:ellipsis; overflow:hidden; white-space:nowrap; }
small { font-size:inherit; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; max-width:65%; flex:none; }
a { font-weight:580; display:flex; align-items:center; color:var(--accent); font-size:14px; text-decoration:none; min-height:44px; flex:none; }
a:hover { text-decoration:underline; }
a:active { color:var(--ink); }
@media(max-width:700px){
  .download-notice { left:0; bottom:calc(var(--bottom-tabs) + 12px); width:min(428px,100vw - 24px); padding:11px 12px 11px 15px; gap:10px; }
  .is-detail .download-notice { bottom:calc(var(--safe-bottom) + 76px); }
}
@media(max-width:364px){.download-notice { gap:8px; }small { display:none; }}
@keyframes appear { from { opacity:0; transform:translateY(10px); } }
</style>
