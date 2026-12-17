<script setup>
import { shallowRef } from 'vue'
import { Search, Star } from 'lucide-vue-next'
import { TMDBAPI } from '../utils/api.js'

defineProps({ films: { type:Array, required:true }, kind: { type:String, required:true } })
defineEmits(['pick'])
const index = shallowRef(0)

function updateIndex({ currentTarget }) {
  if (currentTarget.clientWidth) index.value = Math.round(currentTarget.scrollLeft / currentTarget.clientWidth)
}
</script>

<template>
  <div class="feature">
    <div class="slides" aria-label="精选影视" @scroll.passive="updateIndex">
      <a v-for="(film,i) in films" :key="film.id" href="#" class="slide" :aria-label="'搜索《' + (film.title || film.name) + '》'"
        @click.prevent="$emit('pick', film.title || film.name, kind)">
        <img alt="" :src="TMDBAPI.imageBaseUrl + '/w780' + film.backdrop_path" referrerpolicy="no-referrer"
          :loading="i === 0 ? 'eager' : 'lazy'" @error="$event.target.hidden = true" />
        <div class="info">
          <strong>{{ film.title || film.name }}</strong>
          <div class="details">
            <span v-if="film.vote_average > 0"><Star :size="12" fill="currentColor" />{{ film.vote_average.toFixed(1) }}</span>
            <span v-if="film.release_date || film.first_air_date">{{ (film.release_date || film.first_air_date).slice(0,4) }}</span>
            <span>{{ kind === 'movie' ? '电影' : '剧集' }}</span>
          </div>
        </div>
        <span class="action"><Search :size="16" :stroke-width="2.4" />搜资源</span>
      </a>
    </div>
    <div v-if="films.length > 1" class="dots" aria-hidden="true">
      <i v-for="(item,i) in films" :key="item.id" :class="{ active:i === index }"></i>
    </div>
  </div>
</template>

<style scoped>
.feature {
  position:relative;
  height:calc(var(--safe-top) + clamp(280px, 78vw, 370px));
  margin:calc(-1 * var(--search-space)) calc(-1 * var(--gutter)) 8px;
  background:linear-gradient(#dce6f2, var(--bg));
}
.slides {
  display:flex;
  overflow-x:auto;
  height:100%;
  scroll-snap-type:x mandatory;
  overscroll-behavior-x:contain;
  scrollbar-width:none;
}
.slide {
  position:relative;
  isolation:isolate;
  flex:0 0 100%;
  min-width:0;
  display:flex;
  align-items:flex-end;
  justify-content:space-between;
  box-sizing:border-box;
  padding:0 var(--gutter) 32px;
  gap:14px;
  scroll-snap-align:start;
  scroll-snap-stop:always;
  color:var(--ink);
  text-decoration:none;
}
.slide img,.slide::after { position:absolute; width:100%; height:100%; inset:0; z-index:-1; }
.slide img { object-fit:cover; object-position:50% 35%; }
.slide::after {
  content:"";
  background:linear-gradient(180deg,#e6edf635,transparent 27%,transparent 44%,#eef3f880 61%,#eef3f8f0 76%,var(--bg) 96%);
}
.info { min-width:0; text-shadow:0 1px 6px #ffffff73; }
strong { display:block; font-size:clamp(23px,6.5vw,30px); line-height:1.35; font-weight:720; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.details,.details span,.action,.dots { display:flex; align-items:center; }
.details { gap:11px; font-size:13px; color:#40546e; margin-top:5px; }
.details span:first-child:has(svg) { color:#945105; font-weight:600; gap:4px; }
.details span+span::before { content:""; height:3px; width:3px; background:#56698175; border-radius:50%; margin-right:11px; }
.action { flex:none; justify-content:center; font-size:14px; font-weight:620; color:#fff; padding:0 15px; height:37px; gap:5px; border-radius:21px; background:var(--action); margin-bottom:3px; }
.slide:active .action { background:var(--accent); }
.dots { position:absolute; inset:auto 0 9px; justify-content:center; gap:5px; pointer-events:none; }
.dots i { width:5px; height:5px; border-radius:4px; background:#a5b6ca; transition:width .18s; }
.dots i.active { width:15px; background:var(--accent); }
</style>
