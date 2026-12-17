<script setup>
import { computed, shallowRef } from 'vue'
import { Clapperboard, Search, Star } from 'lucide-vue-next'
const props = defineProps({ item: {type: Object, required:true} })
defineEmits(['item-tap', 'item-longpress'])
const missing = shallowRef(false)
const person = computed(() => props.item.media_type === 'person')
const subtitle = computed(() => {
  const item = props.item
  const type = item.mediaType === 'movie' || item.media_type === 'movie' ? '电影' : '剧集'
  return person.value ? item.department || '人物' : [item.airDate || item.year, type].filter(Boolean).join('  ')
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
    @click="$emit('item-tap', item)" @keydown.enter.self="$emit('item-tap',item)"
    @longpress="$emit('item-longpress',item.title)">
    <div class="art">
      <Clapperboard v-if="missing || !item.poster || item.poster.includes('placeholder')" :size="30" />
      <img v-else :src="item.poster" alt="" loading="lazy" @error="missing=true">
      <span v-if="item.rating" class="rating"><Star :size="11" fill="#ffcc48" color="#ffcc48" />{{ item.rating }}</span>
      <a v-if="!person" href="#" aria-label="搜索 PT 资源" title="搜索 PT 资源" @click.stop.prevent="search"><Search :size="16"/></a>
    </div>
    <strong :title="item.title">{{ item.title }}</strong>
    <small>{{ subtitle }}</small>
  </article>
</template>
<style scoped>
.cover{min-width:0;cursor:pointer;display:block}
.art{position:relative;aspect-ratio:2/3;overflow:hidden;border-radius:7px;background:#eef2f7;color:#b9c5d5;display:grid;place-items:center}
.art img{width:100%;height:100%;object-fit:cover;position:absolute;inset:0}
.rating,.art a{position:absolute;display:flex;gap:4px;align-items:center;justify-content:center;z-index:1}
.rating{left:7px;bottom:7px;font-size:12px;font-weight:600;padding:1px 6px;border-radius:4px;color:white;background:#111827c9}
.art a{top:7px;right:7px;width:30px;height:30px;color:#fff;background:#172234ce;border-radius:50%;opacity:0}
.cover:hover a,.cover:focus-within a{opacity:1}
.art a:hover{background:#2764e7}
strong,small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:block}
strong{margin-top:8px;font-size:14px;font-weight:550}
.cover:hover strong{color:#2764e7}
small{color:#7a8291;font-size:12px;margin-top:2px;white-space:pre}
@media(hover:none){.art a{opacity:1}}
</style>
