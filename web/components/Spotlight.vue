<script setup>
import { computed, nextTick, onMounted, onUnmounted, shallowRef } from 'vue'
import { ChevronLeft, ChevronRight, Search, Star } from 'lucide-vue-next'
import FeaturedReel from './FeaturedReel.vue'
import { TMDBAPI } from '../utils/api.js'

defineEmits(['pick'])
const kind = shallowRef('movie')
const items = shallowRef({})
const posters = computed(() => items.value[kind.value])
const first = computed(() => posters.value?.find(item => item.backdrop_path))
const phone = window.matchMedia('(max-width:700px)')
const mobile = shallowRef(phone.matches)
const featured = computed(() => {
  if (!mobile.value) return []
  if (!posters.value) return null
  return posters.value.filter(item => item.backdrop_path).slice(0, Math.min(5, Math.floor(posters.value.length / 2)))
})
const rail = computed(() => posters.value?.filter(item => !featured.value?.includes(item)))
function layoutChanged() {
  mobile.value = phone.matches
}
const reel = shallowRef(null)
const atStart = shallowRef(true)
const atEnd = shallowRef(false)
const types = [['movie', '电影'], ['tvshow', '剧集']]
const base = TMDBAPI.imageBaseUrl
let observer

async function show(type) {
  kind.value = type
  if (!items.value[type]?.length) {
    try {
      const data = await (type === 'movie' ? TMDBAPI.getTrendingMoviesWeek() : TMDBAPI.getTrendingTVWeek())
      items.value = { ...items.value, [type]: data.results.filter(item => item.poster_path && (item.title || item.name)) }
    } catch {
      items.value = { ...items.value, [type]: [] }
    }
  }
  await nextTick()
  if (type !== kind.value || !reel.value) return
  reel.value.scrollLeft = 0
  measure()
}
function measure() {
  const track = reel.value
  if (!track) return
  atStart.value = track.scrollLeft < 2
  atEnd.value = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2
}
function slide(direction) {
  reel.value.scrollBy({ left: direction * reel.value.clientWidth })
}
onMounted(() => {
  phone.addEventListener('change', layoutChanged)
  observer = new ResizeObserver(measure)
  observer.observe(reel.value)
  show(kind.value)
})
onUnmounted(() => {
  phone.removeEventListener('change', layoutChanged)
  observer.disconnect()
})
</script>

<template>
  <section class="spotlight">
    <FeaturedReel v-if="!featured || featured.length" :key="kind" :films="featured || []" :kind="kind"
      @pick="(title,type) => $emit('pick', title, type)" />
    <div v-if="!mobile && first" class="mood" :style="{ backgroundImage:'url(' + base + '/w780' + first.backdrop_path + ')' }"></div>
    <div class="spot-head">
      <h2>本周热门</h2>
      <div class="types">
        <a v-for="[id,label] in types" :key="id" href="#" :aria-current="kind === id ? 'true' : undefined"
          @click.prevent="show(id)">{{ label }}</a>
      </div>
      <a v-if="!atStart || !atEnd" class="prev" href="#" aria-label="上一组" :aria-disabled="atStart" @click.prevent="slide(-1)"><ChevronLeft :size="17" /></a>
      <a v-if="!atStart || !atEnd" class="next" href="#" aria-label="下一组" :aria-disabled="atEnd" @click.prevent="slide(1)"><ChevronRight :size="17" /></a>
    </div>
    <div ref="reel" class="reel" @scroll.passive="measure">
      <template v-if="!posters"><div v-for="n in 12" :key="n" class="shell"></div></template>
      <a v-else v-for="item in rail" :key="item.id" href="#" class="poster"
        :title="'搜索《' + (item.title || item.name) + '》'" @click.prevent="$emit('pick', item.title || item.name, kind)">
        <div class="art">
          <img :src="base + '/w342' + item.poster_path" alt="" loading="lazy" referrerpolicy="no-referrer"
            @error="$event.target.hidden = true" />
          <span v-if="item.vote_average > 0" class="rating"><Star :size="11" fill="currentColor" :stroke-width="1.5" />{{ item.vote_average.toFixed(1) }}</span>
          <span class="overlay"><Search :size="22" /></span>
        </div>
        <span class="caption">{{ item.title || item.name }}</span>
      </a>
    </div>
    <a v-if="posters && !posters.length" class="failed" href="#" @click.prevent="show(kind)">热门海报暂时不可用，点击重试</a>
  </section>
</template>

<style scoped>
.spotlight {
  margin: 0 0 18px;
  padding: 18px 20px 20px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--card-shadow);
}
.mood { display: none; }
.spot-head,.types,.spot-head a,.rating,.overlay,.failed { display:flex; align-items:center; justify-content:center; }
.spot-head { gap:10px; margin-bottom:15px; }
h2 { font-weight:680; font-size:16.5px; letter-spacing:.01em; margin:0; color:var(--ink); }
a { text-decoration:none; color:var(--muted); }
a:hover { color:var(--ink); }
.types {
  margin:0 auto 0 6px;
  gap:3px;
  background:var(--raised);
  padding:3px;
  border-radius:10px;
}
.types a {
  padding:0 13px;
  font-size:12.5px;
  line-height:26px;
  border-radius:7px;
  font-weight:520;
  transition:background .15s, color .15s, box-shadow .15s;
}
.types a[aria-current] {
  color:var(--accent);
  font-weight:620;
  background:var(--surface);
  box-shadow:0 1px 4px rgba(15, 23, 42, 0.08);
}
.prev,.next {
  width:28px;
  height:28px;
  border-radius:9px;
  color:var(--muted);
  background:var(--surface-soft);
  border:1px solid var(--line);
  transition:border-color .15s, color .15s, background .15s;
}
.prev:hover,.next:hover { background:var(--tint); color:var(--accent); border-color:transparent; }
a[aria-disabled=true] { opacity:.36; pointer-events:none; }
.reel {
  --number:7;
  --gap:14px;
  display:grid;
  grid-auto-flow:column;
  grid-auto-columns:calc((100% + var(--gap)) / var(--number) - var(--gap));
  gap:var(--gap);
  overflow-x:auto;
  scroll-snap-type:x mandatory;
  scrollbar-width:none;
  scroll-behavior:smooth;
}
.poster { min-width:0; scroll-snap-align:start; color:var(--ink); }
.art,.shell {
  position:relative;
  aspect-ratio:2/3;
  background:var(--raised) url('../static/placeholder.svg') center/cover;
  border-radius:11px;
  overflow:hidden;
  border:1px solid var(--line);
}
.art img { width:100%; height:100%; object-fit:cover; transition:transform .3s ease; }
.rating {
  position:absolute;
  top:7px;
  right:7px;
  font-size:11.5px;
  font-weight:630;
  background:rgba(13, 18, 28, .78);
  color:#fff;
  gap:3px;
  padding:2px 6px;
  border-radius:6px;
  backdrop-filter:blur(6px);
}
.rating svg { color:#ffd369; }
.caption {
  display:block;
  padding-top:8px;
  font-size:13.5px;
  font-weight:530;
  text-overflow:ellipsis;
  overflow:hidden;
  white-space:nowrap;
  color:var(--ink);
}
.overlay {
  position:absolute;
  inset:0;
  background:linear-gradient(transparent, rgba(15, 23, 42, .35), rgba(15, 23, 42, .68));
  color:#fff;
  opacity:0;
  transition:opacity .2s;
}
.poster:is(:hover,:focus-visible) .overlay { opacity:1; }
.poster:is(:hover,:focus-visible) img { transform:scale(1.05); }
.poster:is(:hover,:focus-visible) .caption { color:var(--accent); }
.failed { min-height:50px; font-size:13px; }
@media(min-width:1280px){.reel{--number:8}}
@media(min-width:1540px){.reel{--number:9;--gap:16px}}
@media(max-width:1060px){.reel{--number:6;--gap:12px}}
@media(max-width:860px){.reel{--number:5;--gap:12px}}
@media(max-width:700px){
  .spotlight {
    margin: 20px 0;
    padding: 0;
    background: transparent;
    border: 0;
    border-radius: 0;
    box-shadow: none;
  }
  .spotlight:has(.feature){ margin-top:0; }
  .spot-head { margin-bottom:10px; justify-content:space-between; height:44px; }
  h2{font-size:20px;letter-spacing:0;font-weight:650}
  .types{margin:0;gap:0;border-radius:10px;background:var(--raised);padding:3px}
  .types a{position:relative;font-size:13px;padding:0 15px;line-height:28px;border-radius:8px}
  .types a::after{content:'';position:absolute;inset:-8px 0}
  .spot-head .prev,.spot-head .next{display:none}
  .reel{
    --gap:12px;
    margin:0 calc(-1 * var(--gutter));
    padding:0 var(--gutter);
    scroll-padding-inline:var(--gutter);
    grid-auto-columns:clamp(96px,28vw,149px);
    overscroll-behavior-x:contain;
    scroll-behavior:auto;
  }
  .art,.shell{border-radius:10px;border:0}
  .caption{padding-top:8px;font-size:14px}
  .rating{top:6px;right:6px;font-size:11px;gap:3px;padding-inline:5px}
  .overlay{display:none}
  .poster:active{opacity:.78}
}
</style>
