<script setup>
import { computed } from 'vue'
import { Clapperboard, FileArchive, FolderClosed, Music2, TvMinimalPlay } from 'lucide-vue-next'
import { mediaKind } from '../utils/media.js'

const props = defineProps({ name:String, category:String })
const icons = { video:Clapperboard, series:TvMinimalPlay, audio:Music2, folder:FolderClosed, archive:FileArchive }
const kind = computed(() => mediaKind(props.name, props.category))
</script>

<template>
  <div class="glyph" :class="kind" aria-hidden="true">
    <component :is="icons[kind]" :size="21" :stroke-width="1.75" />
  </div>
</template>

<style scoped>
.glyph {
  height:42px;
  width:42px;
  border-radius:12px;
  display:grid;
  place-items:center;
  flex:none;
  color:#f6bf6c;
  background:linear-gradient(145deg,#463527,#2b231e);
}
.video { color:#93baff; background:linear-gradient(145deg,#283d60,#1c2638); }
.series { color:#b6a1ff; background:linear-gradient(145deg,#3a305c,#262038); }
.audio { color:#f991b8; background:linear-gradient(145deg,#552b42,#311f2b); }
.archive { color:#7bd9bf; background:linear-gradient(145deg,#24433e,#182e2a); }
@media(max-width:680px){.glyph{width:34px;height:34px;border-radius:9px}.glyph svg{width:18px}}
</style>
