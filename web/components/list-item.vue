<script setup>
import { computed, shallowRef, watch } from 'vue'
import { Clapperboard, Search, Star, UserRound } from 'lucide-vue-next'
const props = defineProps({ item: {type: Object, required:true} })
defineEmits(['item-tap', 'item-longpress'])
const missing = shallowRef(false)
watch(() => props.item.poster, () => { missing.value = false })
const person = computed(() => props.item.media_type === 'person')
const subtitle = computed(() => {
  const item = props.item
  const type = item.mediaType === 'movie' || item.media_type === 'movie' ? '电影' : '剧集'
  return person.value ? item.department || '人物' : [item.airDate || item.year, type].filter(Boolean).join(' · ')
})

function search() {
  const item = props.item
  const tv = (item.mediaType || item.media_type) === 'tv'
  const mode = item.contentType === 'anime' || (tv && item.genreIds?.includes(16)) ? 'anime'
    : item.contentType === 'korean' || (tv && /[가-힣]/.test(item.original_title)) ? 'korean'
    : tv ? 'tv' : 'movie'
  uni.setStorageSync('searchKeyword', item.title)
  uni.setStorageSync('autoSearch', true)
  uni.setStorageSync('searchContentType', mode)
  uni.switchTab({ url: '/pages/search/search' })
}
</script>
<template>
  <article class="cover" :title="item.knownFor || item.description" tabindex="0"
    @click="$emit('item-tap', item)" @keydown.enter.self="$emit('item-tap', item)"
    @longpress="$emit('item-longpress', item.title)">
    <div class="art">
      <img v-if="!missing && item.poster && !item.poster.includes('placeholder')" :src="item.poster"
        alt="" loading="lazy" decoding="async" @error="missing = true">
      <div v-else class="missing">
        <UserRound v-if="person" :size="28" /><Clapperboard v-else :size="28" />
        <span>{{ item.title }}</span>
      </div>
      <span v-if="item.rating && Number(item.rating) > 0" class="rating"><Star :size="11" fill="currentColor" />{{ item.rating }}</span>
      <a v-if="!person" href="#" aria-label="搜索 PT 资源" title="搜索 PT 资源" @click.stop.prevent="search">
        <Search :size="13" :stroke-width="2.2" />
      </a>
    </div>
    <strong :title="item.title">{{ item.title }}</strong>
    <small>{{ subtitle }}</small>
  </article>
</template>

<style scoped>
.cover { min-width: 0; cursor: pointer; color: var(--ink); border-radius: 9px; }
.art {
  position: relative;
  aspect-ratio: 2 / 3;
  overflow: hidden;
  border-radius: 10px;
  isolation: isolate;
  background: var(--raised);
  box-shadow: var(--card-shadow);
}
.art::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  border: 1px solid var(--line);
  pointer-events: none;
}
.art img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 36%;
  display: block;
  transition: transform .22s ease;
}
.missing {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  text-align: center;
  padding: 14px;
  gap: 10px;
  color: var(--muted);
  font-size: 12px;
  overflow-wrap: anywhere;
}
.missing span { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.rating,.art a {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1;
  background: rgba(15, 23, 42, 0.64);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-sizing: border-box;
}
.rating {
  left: 7px;
  bottom: 7px;
  height: 22px;
  gap: 3px;
  font-size: 11.5px;
  font-weight: 650;
  color: #fff;
  padding: 0 6px;
  border-radius: 6px;
  font-variant-numeric: tabular-nums;
}
.rating svg { color: #ffd16e; }
.art a {
  right: 7px;
  bottom: 7px;
  width: 24px;
  height: 24px;
  color: rgba(255, 255, 255, 0.94);
  border-radius: 7px;
  opacity: 0;
  transition: opacity .18s, background .15s, border-color .15s, color .15s;
}
.cover:hover a,.cover:focus-within a { opacity: 1; }
.cover:hover img { transform: scale(1.035); }
.art a:hover,.art a:focus-visible { background: var(--action); color: #fff; border-color: transparent; }
strong,small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: block; }
strong { margin-top: 10px; font-size: 14px; font-weight: 550; line-height: 20px; }
.cover:hover strong,.cover:focus-within strong { color: var(--accent); }
small { color: var(--muted); font-size: 12px; margin-top: 3px; line-height: 17px; }
@media (hover: none) { .art a { opacity: .92; } }
@media (max-width: 700px) {
  .cover { touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
  .cover:active .art { opacity: .82; }
  .cover:hover img { transform: none; }
  .art img { -webkit-touch-callout: none; }
  strong {
    font-size: 14px;
    line-height: 1.4;
    margin-top: 7px;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    white-space: normal;
    overflow-wrap: anywhere;
  }
  small { margin-top: 2px; }
  .rating { left: 6px; bottom: 6px; height: 22px; font-size: 11px; padding: 0 5px; }
  .art a { right: 6px; bottom: 6px; width: 24px; height: 24px; opacity: .92; }
  .art a::before { content: ''; position: absolute; inset: -10px; }
  .art a:active { background: var(--action); color: #fff; border-color: transparent; }
}
</style>
