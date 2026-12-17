<script setup>
import { computed, onMounted, onUnmounted, shallowRef } from 'vue'
import { ArrowDown, ArrowUp, CalendarDays, ChevronLeft, Clapperboard, Download, GalleryVerticalEnd, Menu, Rss, Search, Workflow } from 'lucide-vue-next'
import { formatSpeed } from '../utils/torrent-display.js'

const props = defineProps({ route: { type: Object, required: true } })
const groups = [
  ['常用', [['search', '搜索资源', Search], ['download', '下载任务', Download]]],
  ['发现', [['ranking', '影视排行', Clapperboard], ['anime', '番剧', GalleryVerticalEnd], ['schedule', '播放日程', CalendarDays]]],
  ['订阅', [['rss-management', 'RSS 订阅', Rss], ['auto-download', '自动下载', Workflow]]]
]
const items = groups.flatMap(group => group[1])
const parents = { 'rule-edit': 'auto-download', 'rss-detail': 'rss-management', 'torrent-detail': 'search', 'download-detail': 'download' }
const page = computed(() => props.route.value.path.split('/')[2] || 'download')
const section = computed(() => items.find(item => item[0] === page.value)?.[0] || parents[page.value] || 'ranking')
const detail = computed(() => section.value !== page.value)
const expanded = shallowRef(false)
const stats = shallowRef(null)
const connected = shallowRef(null)
let timer

function navigate(key) {
  expanded.value = false
  if (key === page.value) return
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
  refresh()
  timer = setInterval(refresh, 5000)
  document.addEventListener('visibilitychange', refresh)
})
onUnmounted(() => {
  clearInterval(timer)
  document.removeEventListener('visibilitychange', refresh)
})
</script>

<template>
  <div v-if="expanded" class="shade" @click="expanded = false"></div>
  <aside :class="{ expanded }">
    <nav aria-label="主导航">
      <section v-for="[label, links] in groups" :key="label">
        <h2>{{ label }}</h2>
        <a v-for="[key, title, glyph] in links" :key="key" href="#" :aria-current="key === section ? 'page' : undefined" @click.prevent="navigate(key)">
          <component :is="glyph" :size="17" :stroke-width="1.8" />
          {{ title }}
        </a>
      </section>
    </nav>
    <footer>
      <div class="connection" :title="connected ? '已连接本机 qBittorrent' : '检查本机 qBittorrent 连接'">
        <i :class="{ online:connected, offline:connected === false }"></i>qBittorrent
      </div>
      <template v-if="stats">
        <div class="speed"><ArrowDown color="#2764e7" :size="15" />下载 <span>{{ formatSpeed(stats.dl_info_speed) }}</span></div>
        <div class="speed"><ArrowUp color="#139c7a" :size="15" />上传 <span>{{ formatSpeed(stats.up_info_speed) }}</span></div>
      </template>
      <div v-else class="speed">{{ connected === false ? '连接失败' : '正在连接' }}</div>
    </footer>
  </aside>
  <div :class="detail ? 'backbar' : 'mobilebar'">
    <a href="#" class="menu" aria-label="菜单" @click.prevent="expanded = true"><Menu :size="19" /></a>
    <a v-if="detail" href="#" @click.prevent="back"><ChevronLeft :size="17" />返回</a>
    <span v-else>馒头 PT</span>
  </div>
</template>

<style scoped>
aside, .backbar, .mobilebar, .shade {position:fixed;z-index:30;top:0;box-sizing:border-box}
aside{left:0;bottom:0;width:172px;background:#f6f7fa;border-right:1px solid #e9ebef;display:flex;flex-direction:column;justify-content:space-between;overflow:auto}
nav{padding:19px 10px 12px}
section+section{margin-top:21px}section:first-child a{font-weight:550}section:not(:first-child) a{font-size:13px;height:34px}
h2{font-size:12px;line-height:18px;color:#828b9c;padding:0 12px 7px;font-weight:500}
a{display:flex;align-items:center;text-decoration:none;color:#394252;gap:11px}
nav a{border-radius:7px;height:37px;padding:0 13px;margin-bottom:2px}
nav a:hover{background:#eaeef4}
nav a[aria-current]{background:#e2ebfd;color:#185bda;font-weight:600}
footer{margin:14px 17px 18px;border-top:1px solid #e1e5ec;padding-top:14px;font-size:12px}
.connection,.speed{display:flex;align-items:center;gap:5px}
.connection{font-weight:600;font-size:13px;margin:0 0 8px 4px;gap:8px}
i{display:block;background:#a0a8ba;border-radius:50%;width:7px;height:7px}
i.online{background:#12b886}
i.offline{background:#ea5959}
.speed{color:#687387;line-height:23px}
.speed span{margin-left:auto;color:#424d61}
.backbar,.mobilebar{left:var(--sidebar);right:0;display:flex;align-items:center;height:48px;background:white;border-bottom:1px solid #eef0f4;padding:0 18px;gap:12px}
.backbar a{gap:5px;font-size:13px}
.backbar a:hover{color:#2764e7}
.mobilebar,.menu,.shade{display:none}
@media(max-width:700px){
  aside{display:none;z-index:90}
  aside.expanded,.mobilebar,.menu{display:flex}
  .shade{display:block;inset:0;background:#10203e40;z-index:80}
}
</style>
