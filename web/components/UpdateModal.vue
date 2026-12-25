<script setup>
import { computed, onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import {
  ArrowUpCircle, CircleAlert, LoaderCircle, RefreshCw, X
} from 'lucide-vue-next'
import logo from '../static/mantou.png'
import { formatSize } from '../utils/torrent-display.js'
import {
  applyUpdate, checkUpdate, getUpdateStatus, hasAvailableUpdate
} from '../utils/update-api.js'

const props = defineProps({
  initialStatus: { type: Object, default: null }
})
const emit = defineEmits(['close', 'updated'])

const dialog = shallowRef(null)
const status = shallowRef(props.initialStatus)
const checking = shallowRef(false)
const actionError = shallowRef('')
const restartingFromBoot = shallowRef('')

let pollTimer = null

watch(() => props.initialStatus, (val) => {
  if (val && !status.value) {
    status.value = val
  }
}, { immediate: true })

const updateReady = computed(() => hasAvailableUpdate(status.value))
const activeStage = computed(() => {
  const s = status.value?.state
  return ['downloading', 'verifying', 'applying', 'restarting'].includes(s)
})
const busy = computed(() => checking.value || activeStage.value || Boolean(restartingFromBoot.value))

const badge = computed(() => {
  const s = status.value?.state
  if (restartingFromBoot.value || s === 'restarting') return { text: '正在重启服务', cls: 'info' }
  if (s === 'downloading') return { text: `下载中 ${status.value?.progress || 0}%`, cls: 'info' }
  if (s === 'verifying') return { text: '正在校验完整性', cls: 'info' }
  if (s === 'applying') return { text: '正在应用更新', cls: 'info' }
  if (checking.value || s === 'checking') return { text: '正在检查更新', cls: 'info' }
  if (s === 'error') return { text: '检查或更新失败', cls: 'danger' }
  if (updateReady.value) return { text: `发现新版本 v${status.value.latest.version}`, cls: 'accent' }
  if (s === 'up_to_date') return { text: '已是最新版本', cls: 'good' }
  return { text: '就绪', cls: 'muted' }
})

const stageHint = computed(() => {
  const s = status.value?.state
  if (restartingFromBoot.value || s === 'restarting') return '新版本已就绪，正在无缝重启并等待服务恢复…'
  if (s === 'downloading') {
    const dl = status.value?.downloadedBytes ? formatSize(status.value.downloadedBytes) : '0 B'
    const total = status.value?.totalBytes ? formatSize(status.value.totalBytes) : ''
    return total ? `正在下载安装包 (${dl} / ${total})` : `正在下载安装包 (${dl})`
  }
  if (s === 'verifying') return '正在校验 SHA-256 哈希与安装包完整性…'
  if (s === 'applying') return '正在执行新版本自检并切换运行目录…'
  return ''
})

const cleanNotes = computed(() => {
  const raw = status.value?.latest?.notes || ''
  return raw
    .split('\n')
    .map(line => line.replace(/\*\*/g, '').trim())
    .filter(line => line && !/^Full Changelog:/i.test(line))
    .join('\n')
})

function formatDate(raw) {
  if (!raw) return ''
  const ts = Date.parse(raw)
  if (!Number.isFinite(ts)) return raw
  return new Date(ts).toLocaleString('zh-CN', { hour12: false })
}

function stopPoll() {
  if (pollTimer) {
    clearTimeout(pollTimer)
    pollTimer = null
  }
}

function schedulePoll(ms = 700) {
  stopPoll()
  pollTimer = setTimeout(pollProgress, ms)
}

async function pollProgress() {
  try {
    const data = await getUpdateStatus()
    status.value = data
    emit('updated', data)
    if (restartingFromBoot.value) {
      if (data.bootId && data.bootId !== restartingFromBoot.value) {
        stopPoll()
        uni.showToast({ title: `已更新至 v${data.currentVersion}`, icon: 'none' })
        setTimeout(() => window.location.reload(), 500)
        return
      }
      schedulePoll(1000)
      return
    }
    if (data.state === 'restarting') {
      restartingFromBoot.value = data.bootId || 'restarting'
      schedulePoll(1000)
      return
    }
    if (['downloading', 'verifying', 'applying'].includes(data.state)) {
      schedulePoll(550)
    }
  } catch {
    if (restartingFromBoot.value || status.value?.state === 'restarting') {
      schedulePoll(1100)
    }
  }
}

async function refreshStatus() {
  try {
    const data = await getUpdateStatus()
    status.value = data
    emit('updated', data)
    if (['downloading', 'verifying', 'applying', 'restarting'].includes(data.state)) {
      if (data.state === 'restarting') restartingFromBoot.value = data.bootId || 'restarting'
      schedulePoll(600)
    }
  } catch (err) {
    actionError.value = err.message || '无法获取更新状态'
  }
}

async function handlePrimaryAction() {
  if (busy.value) return
  if (updateReady.value) {
    await handleApply()
  } else {
    await handleCheck()
  }
}

async function handleCheck() {
  checking.value = true
  actionError.value = ''
  try {
    const data = await checkUpdate()
    status.value = data
    emit('updated', data)
    if (data.state === 'error' && data.error) {
      actionError.value = data.error
    } else if (!hasAvailableUpdate(data)) {
      uni.showToast({ title: '当前已是最新版本', icon: 'none' })
    }
  } catch (err) {
    actionError.value = err.message || '检查更新失败'
  } finally {
    checking.value = false
  }
}

async function handleApply() {
  actionError.value = ''
  try {
    const boot = status.value?.bootId || ''
    const data = await applyUpdate()
    status.value = data
    emit('updated', data)
    if (data.state === 'restarting') restartingFromBoot.value = boot
    schedulePoll(500)
  } catch (err) {
    actionError.value = err.message || '启动更新失败'
  }
}

function close() {
  if (activeStage.value || restartingFromBoot.value) return
  emit('close')
}

onMounted(() => {
  dialog.value?.showModal()
  dialog.value?.focus({ preventScroll: true })
  refreshStatus()
})

onBeforeUnmount(() => {
  stopPoll()
  dialog.value?.close()
})
</script>

<template>
  <dialog ref="dialog" class="update-modal" tabindex="-1" aria-label="应用更新" aria-modal="true"
    @click.self="close" @cancel.prevent="close">
    <section class="panel">
      <header class="head">
        <div class="title-wrap">
          <img :src="logo" width="34" height="34" alt="" />
          <div>
            <h2>应用更新</h2>
            <p>已默认开启后台自动检查与安全更新</p>
          </div>
        </div>
        <button class="close" aria-label="关闭" :disabled="activeStage || Boolean(restartingFromBoot)" @click="close">
          <X :size="18" />
        </button>
      </header>

      <div class="hero">
        <div class="hero-top">
          <div class="version-line">
            <span class="ver-label">当前版本</span>
            <strong class="ver-num">v{{ status?.currentVersion || '1.6.3' }}</strong>
            <span v-if="status?.isOverride" class="origin-tag">在线更新版</span>
          </div>
          <span class="state-pill" :class="badge.cls">
            <i></i>{{ badge.text }}
          </span>
        </div>

        <div v-if="activeStage || restartingFromBoot" class="progress-box">
          <div class="progress-head">
            <span>{{ stageHint }}</span>
            <strong v-if="status?.state === 'downloading'">{{ status.progress }}%</strong>
          </div>
          <div class="track">
            <div class="fill" :class="{ pulse: status?.state !== 'downloading' }"
              :style="{ width: status?.state === 'downloading' ? Math.max(4, status.progress) + '%' : '100%' }"></div>
          </div>
        </div>

        <button v-else class="btn primary full" :disabled="busy" @click="handlePrimaryAction">
          <LoaderCircle v-if="checking" class="spin" :size="17" />
          <ArrowUpCircle v-else-if="updateReady" :size="17" />
          <RefreshCw v-else :size="16" />
          <template v-if="checking">正在检查更新…</template>
          <template v-else-if="updateReady">立即更新到 v{{ status.latest.version }}</template>
          <template v-else>检查更新</template>
        </button>

        <div v-if="actionError || status?.error" class="alert" role="alert">
          <CircleAlert :size="16" /><span>{{ actionError || status.error }}</span>
        </div>

        <div v-if="status?.lastCheckedAt" class="checked-at">
          上次检查：{{ formatDate(status.lastCheckedAt) }}
        </div>
      </div>

      <div v-if="updateReady && status?.latest" class="release-card">
        <div class="release-head">
          <strong>{{ status.latest.name || ('v' + status.latest.version) }}</strong>
          <span v-if="status.latest.assetSize" class="meta">{{ formatSize(status.latest.assetSize) }}</span>
        </div>
        <div v-if="cleanNotes" class="notes">{{ cleanNotes }}</div>
      </div>
    </section>
  </dialog>
</template>

<style scoped>
.update-modal {
  position: fixed;
  inset: 0;
  margin: auto;
  padding: 0;
  width: min(440px, 100vw - 32px);
  max-height: calc(var(--viewport-height, 100dvh) - 32px);
  overflow-y: auto;
  overscroll-behavior: contain;
  border: 1px solid var(--line);
  border-radius: 20px;
  background: var(--surface);
  color: var(--ink);
  box-shadow: var(--shadow);
  box-sizing: border-box;
  outline: none;
}
.update-modal[open] { animation: pop .18s ease-out; }
.update-modal::backdrop {
  background: var(--scrim);
  backdrop-filter: blur(5px);
}
.panel { padding: 20px; display: flex; flex-direction: column; gap: 14px; }
.head, .title-wrap, .hero-top, .version-line, .state-pill, .progress-head, .release-head, .alert {
  display: flex;
  align-items: center;
}
.head { justify-content: space-between; gap: 12px; }
.title-wrap { gap: 12px; }
.title-wrap img { display: block; border-radius: 9px; }
h2 { margin: 0; font-size: 17px; font-weight: 700; line-height: 1.3; }
.title-wrap p { margin: 2px 0 0; font-size: 12px; color: var(--muted); }
button {
  margin: 0;
  padding: 0;
  border: 0;
  font: inherit;
  cursor: pointer;
  line-height: 1;
}
button::after { border: 0; }
.close {
  width: 34px;
  height: 34px;
  padding: 0;
  border-radius: 10px;
  display: grid;
  place-items: center;
  background: var(--raised);
  color: var(--muted);
  flex: none;
}
.close:not([disabled]):hover { color: var(--ink); background: var(--line); }
.close[disabled] { opacity: .45; cursor: default; }

.hero {
  background: var(--hero-wash);
  border: 1px solid var(--line);
  border-radius: 15px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 13px;
}
.hero-top { justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.version-line { gap: 8px; }
.ver-label { font-size: 12.5px; color: var(--muted); }
.ver-num { font-size: 21px; font-weight: 740; color: var(--ink); letter-spacing: -.01em; }
.origin-tag {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 6px;
  background: var(--tint);
  color: var(--accent);
}
.state-pill {
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 999px;
}
.state-pill i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.state-pill.good { background: var(--good-tint); color: var(--good); }
.state-pill.accent, .state-pill.info { background: var(--tint); color: var(--accent); }
.state-pill.danger { background: var(--danger-tint); color: var(--danger); }
.state-pill.muted { background: var(--raised); color: var(--muted); }

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  height: 40px;
  padding: 0 18px;
  border-radius: 11px;
  font-size: 14px;
  font-weight: 620;
  transition: background .15s, opacity .15s;
}
.btn.full { width: 100%; }
.btn.primary {
  background: var(--action);
  color: #fff;
}
.btn.primary:not([disabled]):hover { background: var(--action-hover); }
.btn[disabled] { opacity: .55; cursor: default; }

.progress-box { display: flex; flex-direction: column; gap: 8px; }
.progress-head { justify-content: space-between; font-size: 12.5px; color: var(--ink-secondary); gap: 8px; }
.track {
  height: 7px;
  border-radius: 999px;
  background: var(--surface);
  overflow: hidden;
  border: 1px solid var(--line);
}
.fill {
  height: 100%;
  background: var(--action);
  border-radius: inherit;
  transition: width .25s ease;
}
.fill.pulse { animation: pulse 1.2s ease-in-out infinite; }

.alert {
  gap: 8px;
  padding: 9px 11px;
  border-radius: 10px;
  background: var(--danger-tint);
  color: var(--danger);
  font-size: 12.5px;
  line-height: 1.45;
}
.alert svg { flex: none; }
.checked-at { font-size: 12px; color: var(--muted); }

.release-card {
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--surface-soft);
  padding: 13px 15px;
}
.release-head { justify-content: space-between; gap: 8px; font-size: 13.5px; }
.release-head .meta { font-size: 12px; color: var(--muted); }
.notes {
  margin-top: 7px;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--ink-secondary);
  white-space: pre-line;
  max-height: 120px;
  overflow-y: auto;
}

.spin { animation: spin 1s linear infinite; }

@media (max-width: 700px) {
  .update-modal {
    inset: auto 0 0;
    width: 100%;
    max-width: none;
    margin: 0;
    border-radius: 22px 22px 0 0;
    border-width: 1px 0 0;
    max-height: calc(var(--viewport-height, 100dvh) - var(--safe-top, 0px) - 10px);
  }
  .panel { padding: 20px var(--gutter) max(24px, var(--safe-bottom)); }
  .btn { height: 44px; font-size: 15px; }
}
@keyframes pop { from { opacity: .2; transform: scale(.97); } }
@keyframes spin { to { transform: rotate(360deg); } }
@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: .55; } }
</style>
