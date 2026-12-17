<script setup>
import { computed, onMounted, onUnmounted, shallowRef, watchEffect } from 'vue'
import { ArrowDown, ArrowUp, CalendarDays, ChevronDown, ChevronLeft, Clapperboard, Compass, Download, GalleryVerticalEnd, Rss, Search, Workflow } from 'lucide-vue-next'
import { formatSpeed } from '../utils/torrent-display.js'
import { navigationState } from '../utils/navigation.js'
import { observeViewport } from '../utils/viewport.js'
import logo from '../static/mantou.svg'

const props = defineProps({ route: { type: Object, required: true } })
const groups = [
  ['常用', [['search', '搜索', Search], ['download', '下载', Download]]],
  ['发现', [['ranking', '影视排行', Clapperboard], ['anime', '番剧', GalleryVerticalEnd], ['schedule', '播放日程', CalendarDays]]],
  ['订阅', [['rss-management', 'RSS 订阅', Rss], ['auto-download', '自动下载', Workflow]]]
]
const tabs = [...groups[0][1], ['ranking', '发现', Compass], ['rss-management', '订阅', Rss]]
const current = computed(() => navigationState(props.route.value))
const page = computed(() => current.value.page)
const section = computed(() => current.value.section)
const detail = computed(() => current.value.detail)
const subnav = computed(() => groups.slice(1).find(([, links]) => links[0][0] === current.value.tab)?.[1])
const scrolled = shallowRef(false)
const stopViewport = observeViewport()

function onScroll() {
  scrolled.value = window.scrollY > 8
}

watchEffect(() => {
  document.documentElement.classList.toggle('is-detail', detail.value)
  document.documentElement.classList.toggle('home-page', page.value === 'search')
})

const expanded = shallowRef(false)
const stats = shallowRef(null)
const connected = shallowRef(null)
let timer

function navigate(key) {
  expanded.value = false
  if (key === page.value) {
    window.scrollTo(0, 0)
    return
  }
  const url = '/pages/' + key + '/' + key
  if (['download', 'search', 'ranking', 'anime'].includes(key)) uni.switchTab({ url })
  else uni.reLaunch({ url })
}

function back() {
  if (getCurrentPages().length > 1) uni.navigateBack()
  else navigate(section.value)
}

async function refresh() {
  if (document.hidden) return
  try {
    const res = await fetch('./api/qb/api/v2/transfer/info', { headers: { 'X-Mantou-Request': '1' }, signal: AbortSignal.timeout(4500) })
    const data = await res.json()
    connected.value = res.ok && Number.isFinite(data.dl_info_speed)
    stats.value = connected.value ? data : null
  } catch {
    stats.value = null
    connected.value = false
  }
}

onMounted(() => {
  onScroll()
  window.addEventListener('scroll', onScroll, { passive:true })
  refresh()
  timer = setInterval(refresh, 5000)
  document.addEventListener('visibilitychange', refresh)
})
onUnmounted(() => {
  stopViewport()
  window.removeEventListener('scroll', onScroll)
  clearInterval(timer)
  document.removeEventListener('visibilitychange', refresh)
})
</script>

<template>
  <div v-if="expanded" class="shade" @click="expanded = false"></div>
  <header class="global-nav" @keydown.esc="expanded = false">
    <a href="#" class="brand" aria-label="馒头 PT 首页" @click.prevent="navigate('search')">
      <img :src="logo" width="31" height="31" alt="" /><span>馒头 PT</span>
    </a>
    <nav aria-label="主导航">
      <a v-for="[key, title, glyph] in groups[0][1]" :key="key" href="#" class="tab"
        :aria-current="section === key ? 'page' : undefined" @click.prevent="navigate(key)">
        <component :is="glyph" :size="17" />{{ title }}
      </a>
      <div v-for="[label, links] in groups.slice(1)" :key="label" class="group">
        <a href="#" class="tab" :aria-expanded="expanded === label" :class="{selected:links.some(link => link[0] === section)}"
          @click.prevent="expanded = expanded === label ? false : label">{{ label }}<ChevronDown :size="13" /></a>
        <div v-if="expanded === label" class="dropdown">
          <a v-for="[key, title, glyph] in links" :key="key" href="#" :aria-current="section === key ? 'page' : undefined"
            @click.prevent="navigate(key)"><component :is="glyph" :size="16" />{{ title }}</a>
        </div>
      </div>
    </nav>
    <a class="connection" href="#" @click.prevent="navigate('download')" :title="connected ? '已连接本机 qBittorrent' : '查看下载任务'">
      <i :class="{ online:connected, offline:connected === false }"></i>
      <span class="client">qBittorrent</span>
      <template v-if="stats">
        <span class="speed"><ArrowDown color="var(--good)" :size="14" />{{ formatSpeed(stats.dl_info_speed) }}</span>
        <span class="speed"><ArrowUp color="var(--accent)" :size="14" />{{ formatSpeed(stats.up_info_speed) }}</span>
      </template>
      <span v-else class="speed">{{ connected === false ? '连接失败' : '正在连接' }}</span>
    </a>
  </header>
  <template v-if="!detail">
    <div class="phone-head" :class="{ transparent:page === 'search' && !scrolled }">
      <a v-if="page === 'search'" class="phone-brand" href="#" @click.prevent="navigate('search')">
        <img :src="logo" width="25" height="25" alt="" />馒头 PT
      </a>
      <div v-else-if="page === 'download'" class="rates" :title="connected ? '已连接 qBittorrent' : '正在连接'">
        <i :class="{ online:connected, offline:connected === false }"></i>
        <template v-if="stats">
          <span><ArrowDown color="var(--good)" :size="15" />{{ formatSpeed(stats.dl_info_speed) }}</span>
          <span><ArrowUp color="var(--accent)" :size="15" />{{ formatSpeed(stats.up_info_speed) }}</span>
        </template>
        <span v-else>{{ connected === false ? 'qBittorrent 连接失败' : '连接 qBittorrent' }}</span>
      </div>
      <nav v-else class="secondary" aria-label="栏目">
        <a v-for="[key,title] in subnav" :key="key" href="#" :aria-current="key === section ? 'page' : undefined"
          @click.prevent="navigate(key)">{{ title }}</a>
      </nav>
    </div>
    <nav class="bottom-tabs" aria-label="底部导航">
      <a v-for="[key,label,glyph] in tabs" :key="key" href="#" :aria-current="key === current.tab ? 'page' : undefined"
        @click.prevent="navigate(key)">
        <component :is="glyph" :size="23" :stroke-width="current.tab === key ? 2.45 : 1.85" />{{ label }}
      </a>
    </nav>
  </template>
  <div v-if="detail" class="backbar"><a href="#" @click.prevent="back"><ChevronLeft :size="17" />返回</a></div>
</template>

<style scoped>
.global-nav,.backbar,.shade { position:fixed; left:0; right:0; top:0; z-index:40; box-sizing:border-box; }
.global-nav,.backbar {
  display:flex;
  align-items:center;
  padding:0 var(--gutter);
  height:var(--nav-height);
  background:rgba(17,19,23,.95);
  backdrop-filter:blur(20px);
  border-bottom:1px solid #ffffff0f;
}
a,nav,.group,.speed { display:flex; align-items:center; }
a { color:#b0b4be; text-decoration:none; white-space:nowrap; transition:color .16s; }
a:hover,a[aria-expanded=true] { color:var(--ink); }
.brand { color:var(--ink); font-size:18px; font-weight:690; margin-right:clamp(30px,4.2vw,68px); gap:10px; }
.brand img { display:block; }
nav { gap:clamp(24px,3vw,46px); }
.tab { height:var(--nav-height); gap:7px; position:relative; font-size:15px; font-weight:500; }
.tab[aria-current],.tab.selected,.dropdown a[aria-current] { color:var(--accent); font-weight:600; }
.tab[aria-current]::after,.tab.selected::after { content:''; position:absolute; height:3px; border-radius:4px 4px 0 0; bottom:0; left:12%; right:12%; background:var(--accent); }
.group { position:relative; }
.group .tab { gap:4px; }
.dropdown { position:absolute; top:calc(100% - 6px); left:-16px; padding:6px; background:#21242bf7; border:1px solid #ffffff15; box-shadow:0 10px 40px #0007; border-radius:12px; min-width:128px; }
.dropdown a { padding:9px 12px; border-radius:7px; gap:10px; color:#dce0e7; }
.dropdown a:hover { background:#ffffff0d; }
.shade { bottom:0; z-index:39; }
.connection { margin-left:auto; font-size:12px; color:var(--muted); }
.connection i,.rates i { width:6px; height:6px; border-radius:50%; background:currentColor; }
.connection i.online { color:var(--good); box-shadow:0 0 8px #50d6ad66; }
.connection i.offline { color:#ff8886; }
.client { margin-left:7px; font-weight:500; }
.speed { margin-left:16px; color:#c8cdd7; gap:4px; }
.client+.speed { border-left:1px solid var(--line); padding-left:16px; }
.backbar { top:var(--nav-height); height:40px; z-index:32; }
.backbar a { gap:4px; font-size:13px; }
@media(min-width:701px) and (pointer:coarse) {
  .global-nav,.backbar { padding-left:max(var(--gutter),env(safe-area-inset-left));padding-right:calc(102px + env(safe-area-inset-right));padding-top:var(--safe-top); }
  .global-nav .speed { display:none; }
}
@media(max-width:840px){.speed{display:none}}
.bottom-tabs,.phone-head { display:none; }
@media (max-width:700px) {
  .global-nav,.shade { display:none; }
  .phone-head,.bottom-tabs,.backbar {
    position:fixed;
    display:flex;
    box-sizing:border-box;
    align-items:center;
    left:0;
    right:0;
    z-index:40;
    padding:var(--safe-top) var(--gutter) 0;
    background:rgba(17,19,23,.93);
    -webkit-backdrop-filter: blur(22px) saturate(150%);
    backdrop-filter: blur(22px) saturate(150%);
  }
  .phone-head,.backbar { top:0; height:var(--nav-height); padding-right:92px; }
  .phone-head { transition:background-color .16s; }
  .phone-head.transparent { background:transparent; backdrop-filter:none; -webkit-backdrop-filter:none; }
  .phone-brand { gap:8px; color:var(--ink); font-weight:670; font-size:17px; letter-spacing:.015em; height:44px; }
  .rates,.rates span { display:flex; gap:4px; align-items:center; }
  .rates { gap:14px; font-size:12px; font-weight:500; color:#bfc6d1; white-space:nowrap; }
  .secondary { gap:16px; overflow-x:auto; scrollbar-width:none; }
  .secondary a { font-size:14px; font-weight:520; min-height:44px; }
  .secondary a[aria-current] { color:var(--ink); font-size:18px; font-weight:680; }
  .backbar { height:calc(44px + var(--safe-top)); border:0; }
  .backbar a { height:44px; min-width:68px; font-size:16px; color:var(--ink); margin-left:-6px; gap:1px; }
  .backbar a svg { width:23px; height:23px; }
  .bottom-tabs {
    bottom:0;
    height:var(--bottom-tabs);
    background:rgba(23,25,30,.95);
    padding:0 6px max(6px,var(--safe-bottom));
    justify-content:space-between;
    gap:0;
    border-top:1px solid #ffffff12;
  }
  :global(.is-typing .bottom-tabs) { display:none; }
  .bottom-tabs a { flex:1; justify-content:center; flex-direction:column; gap:3px; font-size:11px; line-height:14px; height:100%; color:#969ca9; font-weight:500; }
  .bottom-tabs a[aria-current] { color:var(--accent); font-weight:630; }
  .bottom-tabs a:active { transform:scale(.95); }
}
@media(max-width:360px){
  .rates { gap:8px; font-size:11px; }
  .secondary { gap:11px; }
  .secondary a[aria-current] { font-size:16px; }
}
</style>
