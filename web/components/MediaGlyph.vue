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
  color:#895604;
  background:linear-gradient(145deg,#fff4dc,#fee8bf);
}
.video { color:var(--blue); background:linear-gradient(145deg,#e6efff,#d3e4fa); }
.series { color:var(--violet); background:linear-gradient(145deg,#f1eaff,#e6dbf9); }
.audio { color:#9d3966; background:linear-gradient(145deg,#ffebf5,#f9dbe8); }
.archive { color:var(--good); background:linear-gradient(145deg,#e1f7f1,#cceee4); }
@media(max-width:680px){.glyph{width:34px;height:34px;border-radius:9px}.glyph svg{width:18px}}
</style>
