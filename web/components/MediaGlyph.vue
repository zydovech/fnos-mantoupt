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
  color:var(--warn);
  background:var(--warn-tint);
}
.video { color:var(--accent); background:var(--tint); }
.series { color:var(--violet); background:color-mix(in srgb, var(--violet) 15%, var(--surface)); }
.audio { color:#d9468f; background:color-mix(in srgb, #d9468f 15%, var(--surface)); }
.archive { color:var(--good); background:var(--good-tint); }
@media(max-width:680px){.glyph{width:34px;height:34px;border-radius:9px}.glyph svg{width:18px}}
</style>
