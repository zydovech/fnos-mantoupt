<script setup>
import { computed, onMounted, onUnmounted, shallowRef, watch, watchEffect } from 'vue'
import {
  ArrowDown, ArrowUp, ArrowUpCircle, CalendarDays, ChevronLeft, Clapperboard,
  Compass, Cpu, Download, GalleryVerticalEnd, Moon, PanelLeftClose, PanelLeftOpen,
  RefreshCw, Rss, Search, ShieldCheck, Sun, Workflow
} from 'lucide-vue-next'
import { formatSize, formatSpeed } from '../utils/torrent-display.js'
import { navigationState, pageTitle } from '../utils/navigation.js'
import { observeViewport } from '../utils/viewport.js'
import { downloads } from '../utils/download-flow.js'
import { theme, toggleTheme } from '../utils/theme.js'
import { getUpdateStatus, hasAvailableUpdate } from '../utils/update-api.js'
import DownloadSheet from './DownloadSheet.vue'
import DownloadNotice from './DownloadNotice.vue'
import UpdateModal from './UpdateModal.vue'
import logo from '../static/mantou.png'

const props = defineProps({ route: { type: Object, required: true } })

const SIDEBAR_KEY = 'mantou-sidebar-collapsed'
const groups = [
  ['常用', [['search', '搜索资源', Search], ['download', '下载任务', Download]]],
  ['发现', [['ranking', '影视排行', Clapperboard], ['anime', '番剧', GalleryVerticalEnd], ['schedule', '播放日程', CalendarDays]]],
  ['订阅', [['rss-management', 'RSS 订阅', Rss], ['auto-download', '自动下载', Workflow]]]
]
const tabs = [['search', '搜索', Search], ['download', '下载', Download], ['ranking', '发现', Compass], ['rss-management', '订阅', Rss]]

const current = computed(() => navigationState(props.route.value))
const page = computed(() => current.value.page)
const section = computed(() => current.value.section)
const detail = computed(() => current.value.detail)
const title = computed(() => pageTitle(page.value))
const subnav = computed(() => groups.slice(1).find(([, links]) => links[0][0] === current.value.tab)?.[1])
const stopViewport = observeViewport()
const { selection, added, pending, error } = downloads

const collapsed = shallowRef(false)
try {
  collapsed.value = localStorage.getItem(SIDEBAR_KEY) === '1'
} catch {}

watch(() => props.route.value, () => {
  downloads.cancel()
  downloads.dismiss()
})

watchEffect(() => {
  document.documentElement.classList.toggle('is-detail', detail.value)
  document.documentElement.classList.toggle('home-page', page.value === 'search')
  document.documentElement.classList.toggle('sidebar-collapsed', collapsed.value)
})

const stats = shallowRef(null)
const qbVersion = shallowRef('')
const connected = shallowRef(null)
const refreshing = shallowRef(false)
const updateInfo = shallowRef(null)
const showUpdate = shallowRef(false)
const updateAvailable = computed(() => hasAvailableUpdate(updateInfo.value))
const appVersion = computed(() => updateInfo.value?.currentVersion || '1.6.1')
const dark = computed(() => theme.value === 'dark')

let timer
let updateTimer

function toggleSidebar() {
  collapsed.value = !collapsed.value
  try {
    localStorage.setItem(SIDEBAR_KEY, collapsed.value ? '1' : '0')
  } catch {}
}

function navigate(key) {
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

async function refreshQB() {
  if (document.hidden) return
  try {
    const res = await fetch('./api/qb/api/v2/transfer/info', {
      headers: { 'X-Mantou-Request': '1' },
      signal: AbortSignal.timeout(4500)
    })
    const data = await res.json()
    connected.value = res.ok && Number.isFinite(data.dl_info_speed)
    stats.value = connected.value ? data : null
    if (connected.value && !qbVersion.value) {
      fetch('./api/qb/api/v2/app/version', {
        headers: { 'X-Mantou-Request': '1' },
        signal: AbortSignal.timeout(4500)
      }).then(r => r.ok ? r.text() : '').then(v => {
        const cleaned = v.trim()
        if (cleaned) qbVersion.value = cleaned
      }).catch(() => {})
    }
  } catch {
    stats.value = null
    connected.value = false
  }
}

async function refreshUpdateStatus() {
  if (document.hidden) return
  try {
    updateInfo.value = await getUpdateStatus()
  } catch {}
}

async function triggerRefresh() {
  if (refreshing.value) return
  refreshing.value = true
  window.dispatchEvent(new CustomEvent('mantou:refresh'))
  await Promise.all([refreshQB(), refreshUpdateStatus()])
  setTimeout(() => { refreshing.value = false }, 350)
}

function onVisibility() {
  if (!document.hidden) {
    refreshQB()
    refreshUpdateStatus()
  }
}

onMounted(() => {
  refreshQB()
  refreshUpdateStatus()
  timer = setInterval(refreshQB, 5000)
  updateTimer = setInterval(refreshUpdateStatus, 60000)
  document.addEventListener('visibilitychange', onVisibility)
})

onUnmounted(() => {
  stopViewport()
  clearInterval(timer)
  clearInterval(updateTimer)
  document.removeEventListener('visibilitychange', onVisibility)
})
</script>

<template>
  <DownloadSheet v-if="selection" :item="selection" :busy="pending" :error="error"
    @cancel="downloads.cancel" @submit="downloads.confirm" />
  <DownloadNotice v-if="added" :item="added" @view="downloads.viewDownloads" @dismiss="downloads.dismiss" />
  <UpdateModal v-if="showUpdate" :initial-status="updateInfo" @close="showUpdate = false" @updated="updateInfo = $event" />

  <aside class="sidebar" :class="{ collapsed }" aria-label="主导航">
    <a href="#" class="brand" aria-label="追影首页" @click.prevent="navigate('search')">
      <img :src="logo" width="34" height="34" alt="" />
      <span class="brand-name"><strong>追影</strong><small>CineFlow</small></span>
    </a>

    <nav class="side-nav">
      <div v-for="([groupName, links], idx) in groups" :key="groupName" class="nav-group">
        <div v-if="idx > 0" class="group-label" aria-hidden="true"><span>{{ groupName }}</span></div>
        <a v-for="[key, label, glyph] in links" :key="key" href="#" class="nav-item"
          :aria-current="section === key ? 'page' : undefined"
          :title="collapsed ? label : undefined"
          @click.prevent="navigate(key)">
          <component :is="glyph" :size="18" :stroke-width="section === key ? 2.15 : 1.85" />
          <span class="nav-label">{{ label }}</span>
          <span v-if="collapsed" class="tooltip" role="tooltip">{{ label }}</span>
        </a>
      </div>
    </nav>

    <div class="sidebar-foot">
      <button class="version-chip" :class="{ highlight: updateAvailable }"
        :title="updateAvailable ? `发现新版本 v${updateInfo.latest.version}，点击升级` : `当前版本 v${appVersion}，点击检查更新`"
        @click="showUpdate = true">
        <span class="ver-icon">
          <ArrowUpCircle v-if="updateAvailable" :size="18" />
          <Cpu v-else :size="18" />
          <i v-if="updateAvailable" class="dot"></i>
        </span>
        <span class="ver-meta">
          <strong>{{ updateAvailable ? '可升级' : '追影' }}</strong>
          <small>v{{ appVersion }}</small>
        </span>
      </button>
      <button class="collapse-btn" :title="collapsed ? '展开侧边栏' : '收起侧边栏'"
        :aria-label="collapsed ? '展开侧边栏' : '收起侧边栏'" @click="toggleSidebar">
        <PanelLeftOpen v-if="collapsed" :size="17" />
        <PanelLeftClose v-else :size="17" />
      </button>
    </div>
  </aside>

  <header class="workspace-bar">
    <div class="bar-left">
      <button v-if="detail" class="back-pill" @click="back">
        <ChevronLeft :size="16" />返回
      </button>
      <div class="page-heading">{{ title }}</div>
      <a v-if="!detail" href="#" class="status-pill"
        :class="{ online: connected, offline: connected === false }"
        :title="connected ? 'qBittorrent 已连接，点击查看下载任务' : '点击查看下载任务'"
        @click.prevent="navigate('download')">
        <i></i>{{ connected ? '运行中' : connected === false ? '未连接' : '连接中' }}
      </a>
    </div>
    <div class="bar-actions">
      <button class="icon-btn" :class="{ notify: updateAvailable }"
        :title="updateAvailable ? `发现新版本 v${updateInfo.latest.version}` : '应用更新与自动升级'"
        aria-label="应用更新" @click="showUpdate = true">
        <ArrowUpCircle :size="17" />
        <i v-if="updateAvailable" class="btn-dot"></i>
      </button>
      <button class="icon-btn" :title="dark ? '切换浅色模式' : '切换深色模式'"
        :aria-label="dark ? '切换浅色模式' : '切换深色模式'" @click="toggleTheme">
        <Sun v-if="dark" :size="17" />
        <Moon v-else :size="17" />
      </button>
      <button class="icon-btn" title="刷新状态" aria-label="刷新状态" @click="triggerRefresh">
        <RefreshCw :size="16" :class="{ spinning: refreshing }" />
      </button>
    </div>
  </header>

  <footer class="status-bar" aria-label="系统状态">
    <a href="#" class="metric" @click.prevent="navigate('download')">
      <Cpu :size="14" />
      <span class="metric-key">qBittorrent</span>
      <strong class="metric-val" :class="{ good: connected, bad: connected === false }">
        {{ connected ? (qbVersion || '已连接') : connected === false ? '未连接' : '连接中' }}
      </strong>
    </a>
    <div class="metric">
      <ArrowDown :size="14" class="down" />
      <span class="metric-key">下载</span>
      <strong class="metric-val">{{ stats ? formatSpeed(stats.dl_info_speed) : '0 B/s' }}</strong>
      <small v-if="stats && stats.dl_info_data > 0" class="metric-sub">累计 {{ formatSize(stats.dl_info_data) }}</small>
    </div>
    <div class="metric">
      <ArrowUp :size="14" class="up" />
      <span class="metric-key">上传</span>
      <strong class="metric-val">{{ stats ? formatSpeed(stats.up_info_speed) : '0 B/s' }}</strong>
      <small v-if="stats && stats.up_info_data > 0" class="metric-sub">累计 {{ formatSize(stats.up_info_data) }}</small>
    </div>
    <button class="metric metric-btn" @click="showUpdate = true">
      <ShieldCheck :size="14" :class="{ good: !updateAvailable, accent: updateAvailable }" />
      <span class="metric-key">自动升级</span>
      <strong v-if="updateAvailable" class="metric-val accent">新版本 v{{ updateInfo.latest.version }}</strong>
      <strong v-else class="metric-val" :class="{ good: updateInfo?.settings?.autoUpgrade }">
        {{ updateInfo?.settings?.autoUpgrade ? '已启用' : '手动' }}
      </strong>
    </button>
  </footer>

  <template v-if="!detail">
    <div v-if="page !== 'search'" class="phone-head">
      <div v-if="page === 'download'" class="rates" :title="connected ? '已连接 qBittorrent' : '正在连接'">
        <i :class="{ online: connected, offline: connected === false }"></i>
        <template v-if="stats">
          <span><ArrowDown color="var(--accent)" :size="15" />{{ formatSpeed(stats.dl_info_speed) }}</span>
          <span><ArrowUp color="var(--good)" :size="15" />{{ formatSpeed(stats.up_info_speed) }}</span>
        </template>
        <span v-else>{{ connected === false ? 'qBittorrent 连接失败' : '连接 qBittorrent' }}</span>
      </div>
      <nav v-else class="secondary" aria-label="栏目">
        <a v-for="[key, label] in subnav" :key="key" href="#" :aria-current="key === section ? 'page' : undefined"
          @click.prevent="navigate(key)">{{ label }}</a>
      </nav>
      <div class="phone-tools">
        <button class="phone-tool" :class="{ notify: updateAvailable }" aria-label="应用更新" @click="showUpdate = true">
          <ArrowUpCircle :size="18" />
          <i v-if="updateAvailable" class="btn-dot"></i>
        </button>
        <button class="phone-tool" aria-label="切换主题" @click="toggleTheme">
          <Sun v-if="dark" :size="18" />
          <Moon v-else :size="18" />
        </button>
      </div>
    </div>
    <nav class="bottom-tabs" aria-label="底部导航">
      <a v-for="[key, label, glyph] in tabs" :key="key" href="#" :aria-current="key === current.tab ? 'page' : undefined"
        @click.prevent="navigate(key)">
        <component :is="glyph" :size="22" :stroke-width="current.tab === key ? 2.4 : 1.85" />{{ label }}
      </a>
    </nav>
  </template>
  <div v-if="detail" class="backbar"><a href="#" @click.prevent="back"><ChevronLeft :size="17" />返回</a></div>
</template>

<style scoped>
a { text-decoration: none; color: inherit; }
button { border: 0; margin: 0; padding: 0; font: inherit; background: transparent; color: inherit; cursor: pointer; line-height: 1; }
button::after { border: 0; }

.sidebar {
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  width: var(--sidebar-width);
  z-index: 45;
  display: flex;
  flex-direction: column;
  background: var(--sidebar);
  border-right: 1px solid var(--line);
  box-sizing: border-box;
  transition: width .2s cubic-bezier(.2, .8, .2, 1);
  user-select: none;
}
.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  height: var(--nav-height);
  padding: 0 18px;
  box-sizing: border-box;
  flex: none;
  color: var(--ink);
  overflow: hidden;
}
.brand img {
  display: block;
  flex: none;
  border-radius: 9px;
  box-shadow: 0 4px 12px rgba(37, 99, 235, 0.16);
}
.brand-name {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  white-space: nowrap;
}
.brand-name strong {
  font-size: 16.5px;
  font-weight: 740;
  line-height: 1.15;
  letter-spacing: .01em;
  color: var(--ink);
}
.brand-name small {
  font-size: 11px;
  font-weight: 560;
  line-height: 1.1;
  letter-spacing: .04em;
  color: var(--muted);
}
.side-nav {
  flex: 1;
  overflow-y: auto;
  overflow-x: visible;
  padding: 8px 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.nav-group { display: flex; flex-direction: column; gap: 3px; }
.group-label {
  padding: 12px 12px 4px;
  font-size: 11px;
  font-weight: 600;
  color: var(--muted);
  letter-spacing: .04em;
  opacity: .8;
}
.nav-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  height: 42px;
  padding: 0 13px;
  border-radius: 11px;
  color: var(--ink-secondary);
  font-size: 14.5px;
  font-weight: 500;
  white-space: nowrap;
  transition: background .15s, color .15s;
}
.nav-item svg { flex: none; color: var(--muted); transition: color .15s; }
.nav-item:hover { background: var(--raised); color: var(--ink); }
.nav-item:hover svg { color: var(--ink); }
.nav-item[aria-current="page"] {
  background: var(--tint);
  color: var(--accent);
  font-weight: 620;
}
.nav-item[aria-current="page"] svg { color: var(--accent); }
.tooltip {
  display: none;
  position: absolute;
  left: calc(100% + 12px);
  top: 50%;
  transform: translateY(-50%);
  padding: 6px 11px;
  border-radius: 8px;
  background: var(--surface);
  color: var(--ink);
  border: 1px solid var(--line);
  box-shadow: var(--shadow);
  font-size: 12.5px;
  font-weight: 550;
  white-space: nowrap;
  pointer-events: none;
  z-index: 60;
}

.sidebar-foot {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 10px 12px;
  border-top: 1px solid var(--line);
  min-height: 58px;
  box-sizing: border-box;
}
.version-chip {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 8px;
  border-radius: 10px;
  text-align: left;
  transition: background .15s;
}
.version-chip:hover { background: var(--raised); }
.ver-icon {
  position: relative;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: var(--raised);
  color: var(--muted);
  flex: none;
}
.version-chip.highlight .ver-icon { background: var(--tint); color: var(--accent); }
.ver-icon .dot {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--action);
  box-shadow: 0 0 0 2px var(--sidebar);
}
.ver-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 1px;
}
.ver-meta strong {
  font-size: 13px;
  font-weight: 600;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.version-chip.highlight .ver-meta strong { color: var(--accent); }
.ver-meta small { font-size: 11px; color: var(--muted); }
.collapse-btn {
  width: 32px;
  height: 32px;
  border-radius: 9px;
  display: grid;
  place-items: center;
  color: var(--muted);
  flex: none;
  transition: background .15s, color .15s;
}
.collapse-btn:hover { background: var(--raised); color: var(--ink); }

.sidebar.collapsed .brand { justify-content: center; padding: 0; }
.sidebar.collapsed .brand-name,
.sidebar.collapsed .nav-label,
.sidebar.collapsed .ver-meta { display: none; }
.sidebar.collapsed .side-nav { padding: 8px 10px 14px; overflow: visible; }
.sidebar.collapsed .group-label {
  padding: 8px 0 6px;
  display: flex;
  justify-content: center;
}
.sidebar.collapsed .group-label span {
  display: block;
  width: 22px;
  height: 1px;
  background: var(--line);
  font-size: 0;
  overflow: hidden;
}
.sidebar.collapsed .nav-item { justify-content: center; padding: 0; width: 48px; margin: 0 auto; }
.sidebar.collapsed .nav-item:hover .tooltip { display: block; }
.sidebar.collapsed .sidebar-foot { flex-direction: column; padding: 8px 6px; gap: 6px; }
.sidebar.collapsed .version-chip { flex: none; padding: 4px; justify-content: center; }

.workspace-bar {
  position: fixed;
  top: 0;
  left: var(--sidebar-width);
  right: 0;
  height: var(--nav-height);
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 var(--gutter);
  background: var(--bar);
  -webkit-backdrop-filter: blur(18px) saturate(140%);
  backdrop-filter: blur(18px) saturate(140%);
  box-sizing: border-box;
  transition: left .2s cubic-bezier(.2, .8, .2, 1);
}
.bar-left, .bar-actions { display: flex; align-items: center; gap: 12px; min-width: 0; }
.page-heading {
  font-size: 21px;
  font-weight: 700;
  color: var(--ink);
  letter-spacing: -.01em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.back-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 34px;
  padding: 0 12px 0 8px;
  border-radius: 10px;
  background: var(--surface);
  border: 1px solid var(--line);
  color: var(--ink-secondary);
  font-size: 13px;
  font-weight: 560;
  box-shadow: var(--card-shadow);
  flex: none;
  transition: border-color .15s, color .15s;
}
.back-pill:hover { border-color: var(--accent); color: var(--accent); }
.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 11px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  background: var(--raised);
  color: var(--muted);
  white-space: nowrap;
  transition: filter .15s;
}
.status-pill:hover { filter: brightness(.96); }
.status-pill i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.status-pill.online { background: var(--good-tint); color: var(--good); }
.status-pill.offline { background: var(--danger-tint); color: var(--danger); }

.bar-actions { gap: 9px; flex: none; }
.icon-btn {
  position: relative;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  background: var(--surface);
  border: 1px solid var(--line);
  color: var(--ink-secondary);
  box-shadow: var(--card-shadow);
  transition: border-color .15s, color .15s, background .15s;
}
.icon-btn:hover { border-color: var(--line-strong); color: var(--accent); }
.icon-btn.notify { color: var(--accent); border-color: color-mix(in srgb, var(--accent) 32%, var(--line)); }
.btn-dot {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--action);
  box-shadow: 0 0 0 2px var(--surface);
}
.spinning { animation: spin .65s linear infinite; }

.status-bar {
  position: fixed;
  left: var(--sidebar-width);
  right: 0;
  bottom: 0;
  height: var(--statusbar-height);
  z-index: 38;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 var(--gutter);
  background: var(--bar);
  -webkit-backdrop-filter: blur(18px) saturate(140%);
  backdrop-filter: blur(18px) saturate(140%);
  border-top: 1px solid var(--line);
  font-size: 12.5px;
  color: var(--muted);
  box-sizing: border-box;
  transition: left .2s cubic-bezier(.2, .8, .2, 1);
}
.metric {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  white-space: nowrap;
}
.metric-key { color: var(--muted); }
.metric-val { color: var(--ink); font-weight: 620; }
.metric-sub { color: var(--muted); font-size: 11.5px; margin-left: 3px; }
.metric-val.good, .metric .good { color: var(--good); }
.metric-val.bad { color: var(--danger); }
.metric-val.accent, .metric .accent { color: var(--accent); }
.metric .down { color: var(--accent); }
.metric .up { color: var(--good); }
.metric-btn {
  padding: 4px 8px;
  border-radius: 8px;
  transition: background .15s;
}
.metric-btn:hover { background: var(--raised); }

.bottom-tabs, .phone-head, .backbar { display: none; }

@media (max-width: 1020px) {
  .metric-sub { display: none; }
}
@media (max-width: 820px) {
  .status-bar { gap: 10px; font-size: 12px; }
  .metric-key { display: none; }
}
@media (min-width: 701px) and (pointer: coarse) {
  .workspace-bar { padding-top: var(--safe-top); padding-right: calc(102px + env(safe-area-inset-right)); }
}
@media (max-width: 700px) {
  .sidebar, .workspace-bar, .status-bar { display: none; }
  .phone-head, .bottom-tabs, .backbar {
    position: fixed;
    display: flex;
    box-sizing: border-box;
    align-items: center;
    left: 0;
    right: 0;
    z-index: 40;
    padding: var(--safe-top) var(--gutter) 0;
    background: var(--bar);
    -webkit-backdrop-filter: blur(22px) saturate(150%);
    backdrop-filter: blur(22px) saturate(150%);
  }
  .phone-head, .backbar { top: 0; height: var(--nav-height); padding-right: var(--menu-space); }
  .phone-head { justify-content: space-between; gap: 10px; }
  .rates, .rates span { display: flex; gap: 4px; align-items: center; }
  .rates { gap: 12px; font-size: 12px; font-weight: 500; color: var(--ink); white-space: nowrap; min-width: 0; }
  .rates i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
  .rates i.online { color: var(--good); }
  .rates i.offline { color: var(--danger); }
  .secondary { display: flex; align-items: center; gap: 16px; overflow-x: auto; scrollbar-width: none; min-width: 0; }
  .secondary a { display: flex; align-items: center; font-size: 14px; font-weight: 520; min-height: 44px; color: var(--muted); white-space: nowrap; }
  .secondary a[aria-current] { color: var(--ink); font-size: 18px; font-weight: 680; }
  .phone-tools { display: flex; align-items: center; gap: 2px; flex: none; }
  .phone-tool {
    position: relative;
    width: 36px;
    height: 36px;
    border-radius: 10px;
    display: grid;
    place-items: center;
    color: var(--muted);
  }
  .phone-tool.notify { color: var(--accent); }
  .phone-tool:active { background: var(--raised); }
  .backbar { height: calc(44px + var(--safe-top)); border: 0; }
  .backbar a { display: flex; align-items: center; height: 44px; min-width: 68px; font-size: 16px; color: var(--ink); margin-left: -6px; gap: 1px; }
  .backbar a svg { width: 23px; height: 23px; }
  .bottom-tabs {
    bottom: 0;
    height: var(--bottom-tabs);
    background: var(--bar);
    padding: 0 6px max(6px, var(--safe-bottom));
    justify-content: space-between;
    gap: 0;
    border-top: 1px solid var(--line);
  }
  :global(.is-typing .bottom-tabs) { display: none; }
  .bottom-tabs a {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    gap: 3px;
    font-size: 11px;
    line-height: 14px;
    height: 100%;
    color: var(--muted);
    font-weight: 500;
  }
  .bottom-tabs a[aria-current] { color: var(--accent); font-weight: 630; }
  .bottom-tabs a:active { transform: scale(.95); }
}
@media (max-width: 360px) {
  .rates { gap: 8px; font-size: 11px; }
  .secondary { gap: 11px; }
  .secondary a[aria-current] { font-size: 16px; }
}
@keyframes spin { to { transform: rotate(360deg); } }
</style>
