<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, shallowRef, watch } from 'vue'
import {
  ArrowUpCircle, CheckCircle2, CircleAlert, ExternalLink, LoaderCircle,
  RefreshCw, RotateCcw, ShieldCheck, X
} from 'lucide-vue-next'
import logo from '../static/mantou.png'
import { formatSize } from '../utils/torrent-display.js'
import {
  applyUpdate, checkUpdate, getUpdateStatus, hasAvailableUpdate,
  rollbackUpdate, saveUpdateSettings
} from '../utils/update-api.js'

const props = defineProps({
  initialStatus: { type: Object, default: null }
})
const emit = defineEmits(['close', 'updated'])

const dialog = shallowRef(null)
const status = shallowRef(props.initialStatus)
const checking = shallowRef(false)
const saving = shallowRef(false)
const actionError = shallowRef('')
const settingsError = shallowRef('')
const settingsSaved = shallowRef(false)
const restartingFromBoot = shallowRef('')

const form = reactive({
  repo: 'zydovech/fnos-mantoupt',
  autoCheck: true,
  autoUpgrade: true,
  checkIntervalHours: 6,
  proxyUrl: ''
})

let pollTimer = null

function syncForm(data) {
  if (!data?.settings) return
  form.repo = data.settings.repo || data.defaultRepo || 'zydovech/fnos-mantoupt'
  form.autoCheck = Boolean(data.settings.autoCheck)
  form.autoUpgrade = Boolean(data.settings.autoUpgrade)
  form.checkIntervalHours = Number(data.settings.checkIntervalHours) || 6
  form.proxyUrl = data.settings.proxyUrl || ''
}

watch(() => props.initialStatus, (val) => {
  if (val && !status.value) {
    status.value = val
    syncForm(val)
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
  if (s === 'error') return { text: '检查或升级失败', cls: 'danger' }
  if (updateReady.value) return { text: `新版本 v${status.value.latest.version}`, cls: 'accent' }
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
  if (s === 'verifying') return '正在校验 SHA-256 哈希与 FPK manifest 完整性…'
  if (s === 'applying') return '正在执行新版本自检并原子切换运行目录…'
  return ''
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
        uni.showToast({ title: `已切换至 v${data.currentVersion}`, icon: 'none' })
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
    syncForm(data)
    emit('updated', data)
    if (['downloading', 'verifying', 'applying', 'restarting'].includes(data.state)) {
      if (data.state === 'restarting') restartingFromBoot.value = data.bootId || 'restarting'
      schedulePoll(600)
    }
  } catch (err) {
    actionError.value = err.message || '无法获取升级状态'
  }
}

async function handleCheck() {
  if (busy.value) return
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
  if (busy.value || !updateReady.value) return
  actionError.value = ''
  try {
    const boot = status.value?.bootId || ''
    const data = await applyUpdate()
    status.value = data
    emit('updated', data)
    if (data.state === 'restarting') restartingFromBoot.value = boot
    schedulePoll(500)
  } catch (err) {
    actionError.value = err.message || '启动升级失败'
  }
}

async function handleRollback() {
  if (busy.value || !status.value?.isOverride) return
  const target = status.value.bundledVersion ? `v${status.value.bundledVersion}` : '安装包原始版本'
  const { confirm } = await uni.showModal({
    title: '回滚到安装包版本',
    content: `确定回滚到 ${target} 吗？服务将在几秒内自动重启并刷新页面。`,
    confirmText: '确认回滚'
  })
  if (!confirm) return
  actionError.value = ''
  try {
    const boot = status.value?.bootId || ''
    const data = await rollbackUpdate()
    status.value = data
    restartingFromBoot.value = boot || 'rollback'
    emit('updated', data)
    schedulePoll(900)
  } catch (err) {
    actionError.value = err.message || '回滚失败'
  }
}

function toggleAutoUpgrade() {
  form.autoUpgrade = !form.autoUpgrade
  if (form.autoUpgrade) form.autoCheck = true
  persistSettings()
}

function toggleAutoCheck() {
  form.autoCheck = !form.autoCheck
  if (!form.autoCheck) form.autoUpgrade = false
  persistSettings()
}

const repoUrl = computed(() => {
  if (status.value?.repoUrl) return status.value.repoUrl
  const r = (form.repo || 'zydovech/fnos-mantoupt').trim()
  return `https://github.com/${r}`
})

async function persistSettings() {
  if (saving.value) return
  saving.value = true
  settingsError.value = ''
  settingsSaved.value = false
  try {
    const data = await saveUpdateSettings({
      repo: form.repo.trim(),
      autoCheck: form.autoCheck,
      autoUpgrade: form.autoUpgrade,
      checkIntervalHours: Number(form.checkIntervalHours) || 6,
      proxyUrl: form.proxyUrl.trim()
    })
    status.value = data
    syncForm(data)
    emit('updated', data)
    settingsSaved.value = true
    setTimeout(() => { settingsSaved.value = false }, 2200)
  } catch (err) {
    settingsError.value = err.message || '保存设置失败'
  } finally {
    saving.value = false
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
  <dialog ref="dialog" class="update-modal" tabindex="-1" aria-label="应用更新与自动升级" aria-modal="true"
    @click.self="close" @cancel.prevent="close">
    <section class="panel">
      <header class="head">
        <div class="title-wrap">
          <img :src="logo" width="32" height="32" alt="" />
          <div>
            <h2>应用更新</h2>
            <p>自动拉取 GitHub 仓库 Release 并安全自升级</p>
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
            <strong class="ver-num">v{{ status?.currentVersion || '1.6.1' }}</strong>
            <span v-if="status?.isOverride" class="origin-tag">在线升级版</span>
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

        <div v-else class="hero-actions">
          <button v-if="updateReady" class="btn primary" :disabled="busy" @click="handleApply">
            <ArrowUpCircle :size="17" />立即升级到 v{{ status.latest.version }}
          </button>
          <button class="btn" :class="{ primary: !updateReady }" :disabled="busy" @click="handleCheck">
            <LoaderCircle v-if="checking" class="spin" :size="16" />
            <RefreshCw v-else :size="15" />
            {{ checking ? '正在检查…' : '检查更新' }}
          </button>
          <a class="btn link" :href="status?.latest?.releaseUrl || repoUrl" target="_blank" rel="noopener noreferrer">
            <ExternalLink :size="15" />{{ status?.latest?.releaseUrl ? '发布页' : 'GitHub 仓库' }}
          </a>
        </div>

        <div v-if="actionError || status?.error" class="alert" role="alert">
          <CircleAlert :size="16" /><span>{{ actionError || status.error }}</span>
        </div>

        <div v-if="status?.lastCheckedAt" class="checked-at">
          上次检查：{{ formatDate(status.lastCheckedAt) }}
        </div>
      </div>

      <div v-if="status?.latest && (updateReady || status.latest.notes)" class="release-card">
        <div class="release-head">
          <strong>{{ status.latest.name || ('v' + status.latest.version) }}</strong>
          <span v-if="status.latest.assetSize" class="meta">{{ formatSize(status.latest.assetSize) }}</span>
        </div>
        <div v-if="status.latest.notes" class="notes">{{ status.latest.notes }}</div>
      </div>

      <div class="settings-card">
        <div class="card-title"><ShieldCheck :size="16" />自动升级策略</div>

        <div class="setting-row">
          <div class="setting-text">
            <strong>后台自动检查 GitHub 仓库</strong>
            <span>定期从 GitHub 仓库拉取最新稳定 Release（支持限流自动回退）</span>
          </div>
          <button class="switch" role="switch" :aria-checked="form.autoCheck" :disabled="saving" @click="toggleAutoCheck">
            <span class="thumb" :class="{ on: form.autoCheck }"></span>
          </button>
        </div>

        <div class="setting-row">
          <div class="setting-text">
            <strong>发现新版本自动升级</strong>
            <span>校验 SHA-256 与 FPK 完整性后自动切换并无缝重启</span>
          </div>
          <button class="switch" role="switch" :aria-checked="form.autoUpgrade" :disabled="saving" @click="toggleAutoUpgrade">
            <span class="thumb" :class="{ on: form.autoUpgrade }"></span>
          </button>
        </div>

        <div class="setting-row">
          <div class="setting-text">
            <strong>检查周期</strong>
            <span>后台自动拉取仓库更新的时间间隔</span>
          </div>
          <select v-model.number="form.checkIntervalHours" class="interval" aria-label="检查周期"
            :disabled="saving || !form.autoCheck" @change="persistSettings">
            <option :value="1">每 1 小时</option>
            <option :value="6">每 6 小时</option>
            <option :value="12">每 12 小时</option>
            <option :value="24">每 24 小时</option>
            <option :value="72">每 3 天</option>
          </select>
        </div>

        <div class="source-section">
          <div class="source-grid">
            <div class="field">
              <div class="field-head">
                <label class="field-label" for="update-repo-input">GitHub 仓库</label>
                <a class="repo-link" :href="repoUrl" target="_blank" rel="noopener noreferrer" aria-label="打开 GitHub 仓库">
                  <ExternalLink :size="12" />
                </a>
              </div>
              <input id="update-repo-input" v-model="form.repo" class="field-input" type="text"
                placeholder="zydovech/fnos-mantoupt" :disabled="saving" @keydown.enter="persistSettings" />
            </div>

            <div class="field">
              <div class="field-head">
                <label class="field-label" for="update-proxy-input">GitHub 加速地址（可选）</label>
              </div>
              <input id="update-proxy-input" v-model="form.proxyUrl" class="field-input" type="url"
                placeholder="留空直连，如 https://gh-proxy.com/" :disabled="saving" @keydown.enter="persistSettings" />
            </div>

            <button class="btn save-btn" :disabled="saving" @click="persistSettings">
              <CheckCircle2 v-if="settingsSaved" :size="15" />
              {{ settingsSaved ? '已保存' : '保存' }}
            </button>
          </div>
          <div v-if="settingsError" class="inline-error">{{ settingsError }}</div>
        </div>
      </div>

      <footer v-if="status?.isOverride" class="foot">
        <button class="rollback" :disabled="busy" @click="handleRollback">
          <RotateCcw :size="14" />回滚到安装包自带版本{{ status.bundledVersion ? ` (v${status.bundledVersion})` : '' }}
        </button>
      </footer>
    </section>
  </dialog>
</template>

<style scoped>
.update-modal {
  position: fixed;
  inset: 0;
  margin: auto;
  padding: 0;
  width: min(560px, 100vw - 32px);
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
.panel { padding: 17px 20px 18px; display: flex; flex-direction: column; gap: 11px; }
.head, .title-wrap, .hero-top, .version-line, .state-pill, .hero-actions,
.progress-head, .release-head, .card-title, .setting-row, .proxy-input-wrap, .alert {
  display: flex;
  align-items: center;
}
.head { justify-content: space-between; gap: 12px; }
.title-wrap { gap: 11px; }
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
  border-radius: 14px;
  padding: 13px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.hero-top { justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.version-line { gap: 8px; }
.ver-label { font-size: 12px; color: var(--muted); }
.ver-num { font-size: 20px; font-weight: 720; color: var(--ink); letter-spacing: -.01em; }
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

.hero-actions { gap: 8px; flex-wrap: wrap; }
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 35px;
  padding: 0 14px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 560;
  color: var(--ink);
  background: var(--surface);
  border: 1px solid var(--line-strong);
  text-decoration: none;
  transition: background .15s, border-color .15s, color .15s;
}
.btn:not([disabled]):hover { border-color: var(--accent); color: var(--accent); }
.btn.primary {
  background: var(--action);
  color: #fff;
  border-color: transparent;
  font-weight: 620;
}
.btn.primary:not([disabled]):hover { background: var(--action-hover); color: #fff; border-color: transparent; }
.btn[disabled] { opacity: .55; cursor: default; }

.progress-box { display: flex; flex-direction: column; gap: 7px; }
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
  padding: 8px 11px;
  border-radius: 10px;
  background: var(--danger-tint);
  color: var(--danger);
  font-size: 12.5px;
  line-height: 1.45;
}
.alert svg { flex: none; }
.checked-at { font-size: 11.5px; color: var(--muted); }

.release-card, .settings-card {
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--surface-soft);
  padding: 12px 15px;
}
.release-head { justify-content: space-between; gap: 8px; margin-bottom: 6px; font-size: 13.5px; }
.release-head .meta { font-size: 12px; color: var(--muted); }
.notes {
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--ink-secondary);
  white-space: pre-line;
  max-height: 92px;
  overflow-y: auto;
}

.settings-card { display: flex; flex-direction: column; gap: 10px; }
.card-title { gap: 7px; font-size: 13.5px; font-weight: 650; color: var(--ink); }
.card-title svg { color: var(--accent); }
.setting-row { justify-content: space-between; gap: 14px; }
.setting-text { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.setting-text strong { font-size: 13px; font-weight: 560; color: var(--ink); }
.setting-text span { font-size: 11.5px; color: var(--muted); line-height: 1.35; }

.switch {
  flex: none;
  width: 42px;
  height: 24px;
  padding: 3px;
  border-radius: 999px;
  background: var(--line-strong);
  display: flex;
  align-items: center;
  transition: background .18s;
}
.switch[aria-checked="true"] { background: var(--action); }
.thumb {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, .2);
  transition: transform .18s;
}
.thumb.on { transform: translateX(18px); }

.interval {
  height: 32px;
  padding: 0 10px;
  border-radius: 9px;
  border: 1px solid var(--line-strong);
  background: var(--surface);
  color: var(--ink);
  font-size: 12.5px;
}
.source-section { display: flex; flex-direction: column; gap: 6px; padding-top: 9px; border-top: 1px solid var(--line); }
.source-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
  gap: 8px;
  align-items: end;
}
.field { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.field-head { display: flex; align-items: center; gap: 5px; }
.field-label { font-size: 12px; font-weight: 560; color: var(--ink-secondary); white-space: nowrap; }
.repo-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 5px;
  color: var(--muted);
  text-decoration: none;
}
.repo-link:hover { color: var(--accent); background: var(--tint); }
.field-input {
  width: 100%;
  min-width: 0;
  height: 34px;
  padding: 0 10px;
  border-radius: 9px;
  border: 1px solid var(--line-strong);
  background: var(--surface);
  color: var(--ink);
  font-size: 12.5px;
  box-sizing: border-box;
}
.field-input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--tint); }
.save-btn { flex: none; height: 34px; padding: 0 13px; }
.inline-error { font-size: 12px; color: var(--danger); }

.foot { display: flex; justify-content: flex-end; }
.rollback {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 8px;
  font-size: 12.5px;
  background: transparent;
  color: var(--muted);
}
.rollback:not([disabled]):hover { color: var(--danger); background: var(--danger-tint); }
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
  .panel { padding: 18px var(--gutter) max(22px, var(--safe-bottom)); }
  .source-grid { grid-template-columns: 1fr; }
  .btn, .interval, .field-input { height: 42px; font-size: 14px; }
  .field-input { font-size: 16px; }
  .save-btn { width: 100%; }
}
@keyframes pop { from { opacity: .2; transform: scale(.97); } }
@keyframes spin { to { transform: rotate(360deg); } }
@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: .55; } }
</style>
