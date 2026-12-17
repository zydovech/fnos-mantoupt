<script setup>
import { ArrowDown, ArrowUp, Check } from 'lucide-vue-next'
defineProps({ item: { type:Object, required:true } })
</script>

<template>
  <div class="stats">
    <span class="size">{{ item.formattedSize }}</span>
    <span v-if="item.offer" class="offer">{{ item.offer }}</span>
    <span v-if="item.downloaded" class="done" title="已下载"><Check :size="13" />已下载</span>
    <span class="peers">
      <span title="做种" class="seeds"><ArrowUp :size="13" />{{ item.status.seeders }}</span>
      <span title="下载"><ArrowDown :size="13" />{{ item.status.leechers }}</span>
    </span>
  </div>
</template>

<style scoped>
.stats,.stats span { display:flex; align-items:center; white-space:nowrap; }
.stats { gap:11px; flex-wrap:wrap; font-size:12px; color:var(--muted); line-height:18px; }
.size { font-weight:520; color:#dce0e9; }
.offer { padding:0 5px; background:#50d6ad14; color:#65d4af; border-radius:5px; font-size:11px; }
.done { gap:2px; color:#9abeff; }
.peers { gap:9px; }
.peers span { gap:2px; }
.seeds { color:#76c6b0; }
@media(max-width:700px){
  .stats { gap:4px 9px; }
  .peers { gap:6px; font-size:11px; }
  .peers span { gap:1px; }
}
@media(max-width:370px){
  .stats { gap:4px 6px; }
  .peers { gap:4px; }
}
</style>
