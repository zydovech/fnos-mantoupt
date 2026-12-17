<script setup>
import { computed, reactive, shallowRef } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { Check, ChevronDown, FolderDown, ListFilter, Plus, Rss } from 'lucide-vue-next'
import { QBAPI } from '@/utils/qb-api.js'
import RulePreview from '../auto-download/RulePreview.vue'

const api = new QBAPI()
const editingName = shallowRef('')
const original = shallowRef({})
const categories = shallowRef({})
const feeds = shallowRef([])
const error = shallowRef('')
const loading = shallowRef(true)
const saving = shallowRef(false)
const preview = shallowRef('')
const refreshFeeds = shallowRef(false)
const form = reactive({
  name: '',
  enabled: true,
  useRegex: false,
  mustContain: '',
  mustNotContain: '',
  category: '',
  customPath: false,
  path: '',
  tags: '',
  urls: []
})
const paths = computed(() => [...new Set(Object.values(categories.value).map(item => item.savePath).filter(Boolean))])
const categoryNames = computed(() => [...new Set([...Object.keys(categories.value), form.category].filter(Boolean))])
const canSave = computed(() => !saving.value && !loading.value && !error.value &&
  form.name.trim() && form.urls.length && (!form.customPath || form.path.trim()))

onLoad(options => {
  editingName.value = options.editingRuleName || ''
  if (!editingName.value) {
    form.name = options.ruleName || ''
    form.mustContain = options.mustContain || ''
    form.category = options.assignedCategory || ''
    form.useRegex = options.useRegex === 'true'
  }
  loadData()
})

onShow(async () => {
  if (!refreshFeeds.value) return
  refreshFeeds.value = false
  await loadFeeds()
})

async function loadFeeds() {
  const result = await api.getRSSFeeds()
  if (!result.success) {
    error.value = result.message
    return
  }
  feeds.value = Object.values(result.data)
}

async function loadData() {
  loading.value = true
  error.value = ''
  try {
    const [categoryResult] = await Promise.all([api.getCategories(), loadFeeds()])
    if (categoryResult.success) categories.value = categoryResult.data
    if (!editingName.value) return
    const result = await api.getAutoDownloadingRules()
    if (!result.success || !result.data[editingName.value]) {
      error.value = result.message || '未找到这条规则'
      return
    }
    const rule = result.data[editingName.value]
    original.value = rule
    const path = rule.customSavePath || rule.savePath || ''
    Object.assign(form, {
      name: editingName.value,
      enabled: rule.enabled !== false,
      useRegex: !!rule.useRegex,
      mustContain: rule.mustContain || '',
      mustNotContain: rule.mustNotContain || '',
      category: rule.assignedCategory || '',
      customPath: !!(rule.useCustomPath || path.trim()),
      path,
      tags: Array.isArray(rule.tags) ? rule.tags.join(', ') : rule.tags || '',
      urls: rule.affectedFeeds || []
    })
  } finally {
    loading.value = false
  }
}

function addFeed() {
  refreshFeeds.value = true
  uni.navigateTo({ url: '/pages/rss-management/rss-management?addFromRule=1' })
}

function toggleFeed(url) {
  form.urls = form.urls.includes(url) ? form.urls.filter(item => item !== url) : [...form.urls, url]
}

function close() {
  preview.value = ''
  if (getCurrentPages().length > 1) uni.navigateBack()
  else uni.reLaunch({ url: '/pages/auto-download/auto-download' })
}

async function saveRule() {
  if (!canSave.value) return
  saving.value = true
  const name = form.name.trim()
  try {
    const result = await api.setAutoDownloadingRule(name, {
      ...original.value,
      mustContain: form.mustContain.trim(),
      mustNotContain: form.mustNotContain.trim(),
      assignedCategory: form.category,
      savePath: form.customPath ? form.path.trim() : '',
      enabled: form.enabled,
      useRegex: form.useRegex,
      affectedFeeds: form.urls,
      tags: form.tags.trim()
    })
    if (!result.success) {
      uni.showToast({ title: result.message, icon: 'none' })
      return
    }
    uni.showToast({ title: '规则已保存', icon: 'none' })
    preview.value = name
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <view class="subscriptions">
    <view class="sub-toolbar">
      <text class="sub-heading">{{ editingName ? '编辑规则' : '新建规则' }}</text>
      <view class="sub-actions">
        <button class="sub-btn" :disabled="saving" @click="close">取消</button>
        <button class="sub-btn primary" :disabled="!canSave" @click="saveRule">{{ saving ? '保存中…' : '保存规则' }}</button>
      </view>
    </view>
    <view v-if="loading" class="sub-state">正在读取设置…</view>
    <view v-else-if="error" class="sub-state">
      <text>{{ error }}</text>
      <button class="sub-btn" @click="loadData">重试</button>
    </view>
    <view v-else class="editor">
      <view class="field-group">
        <view class="section-heading full"><ListFilter :size="17" /> 匹配设置</view>
        <view class="field full">
          <text class="label required">规则名称</text>
          <view class="name-line">
            <input v-model="form.name" aria-label="规则名称" class="sub-field" placeholder="输入规则名称" :disabled="saving" :maxlength="-1" />
            <button class="toggle" role="switch" :aria-checked="form.enabled" :disabled="saving" @click="form.enabled = !form.enabled">
              <view class="track" :class="{ active: form.enabled }"></view>启用规则
            </button>
          </view>
        </view>
        <view class="field">
          <view class="keyword-line">
            <text class="label">包含关键词</text>
            <button class="toggle" role="checkbox" :aria-checked="form.useRegex" :disabled="saving" @click="form.useRegex = !form.useRegex">
              <view class="tick" :class="{ active: form.useRegex }"><Check v-if="form.useRegex" :size="12" :stroke-width="3" /></view>
              正则表达式
            </button>
          </view>
          <input v-model="form.mustContain" aria-label="包含关键词" class="sub-field" :disabled="saving" :maxlength="-1"
            :placeholder="form.useRegex ? '输入匹配表达式' : '多个关键词用空格分隔'" />
        </view>
        <view class="field">
          <text class="label">排除关键词</text>
          <input v-model="form.mustNotContain" aria-label="排除关键词" class="sub-field" :disabled="saving" :maxlength="-1"
            :placeholder="form.useRegex ? '输入排除表达式' : '多个关键词用空格分隔'" />
        </view>
      </view>
      <view class="field-group target">
        <view class="section-heading full"><FolderDown :size="17" /> 下载设置</view>
        <view class="field">
          <text class="label">下载分类</text>
          <view class="select">
            <select v-model="form.category" class="sub-field" aria-label="下载分类" :disabled="saving">
              <option value="">无分类</option>
              <option v-for="name in categoryNames" :key="name" :value="name">{{ name }}</option>
            </select>
            <ChevronDown :size="15" class="select-arrow" />
          </view>
        </view>
        <view class="field">
          <text class="label">标签</text>
          <input v-model="form.tags" aria-label="标签" class="sub-field" :disabled="saving" :maxlength="-1" placeholder="多个标签用英文逗号分隔" />
        </view>
        <view class="field full">
          <button class="toggle" role="checkbox" :aria-checked="form.customPath" :disabled="saving" @click="form.customPath = !form.customPath">
            <view class="tick" :class="{ active: form.customPath }"><Check v-if="form.customPath" :size="12" :stroke-width="3" /></view>
            自定义保存目录
          </button>
          <view v-if="form.customPath" class="name-line path-line">
            <input v-model="form.path" aria-label="自定义保存目录" class="sub-field" :disabled="saving" :maxlength="-1" placeholder="输入 qBittorrent 可访问的保存路径" />
            <select v-if="paths.length" class="sub-field paths" aria-label="选择分类路径" :disabled="saving"
              :value="paths.includes(form.path) ? form.path : ''" @change="form.path = $event.target.value">
              <option value="">手动输入</option>
              <option v-for="path in paths" :key="path" :value="path">{{ path }}</option>
            </select>
          </view>
        </view>
      </view>
      <view class="field-group sources">
        <view class="field full">
          <view class="keyword-line">
            <view class="section-heading required"><Rss :size="17" /> RSS 订阅</view>
            <text class="sub-muted">已选 {{ form.urls.length }} 项</text>
          </view>
          <view class="feed-choices">
            <button v-for="feed in feeds" :key="feed.path" class="toggle feed-choice" role="checkbox"
              :aria-checked="form.urls.includes(feed.url)" :disabled="saving" @click="toggleFeed(feed.url)">
              <view class="tick" :class="{ active: form.urls.includes(feed.url) }">
                <Check v-if="form.urls.includes(feed.url)" :size="12" :stroke-width="3" />
              </view>
              <text class="sub-elide" :title="feed.name">{{ feed.name }}</text>
            </button>
            <view v-if="!feeds.length" class="no-feeds">
              <text class="sub-muted">添加 RSS 订阅后，就可以为规则选择匹配来源。</text>
              <button class="sub-btn" :disabled="saving" @click="addFeed"><Plus :size="15" /> 添加订阅</button>
            </view>
          </view>
        </view>
      </view>
    </view>
    <RulePreview v-if="preview" :name="preview" :api="api" @close="close" />
  </view>
</template>

<style scoped lang="scss">
@import '../rss-management/subscriptions.scss';
.editor {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(230px, 1fr);
  grid-template-rows: auto 1fr;
  gap: 0 18px;
}
.field-group {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-content: start;
  gap: 14px 18px;
  padding: 18px 20px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 14px 14px 0 0;
}
.section-heading {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 15px;
  font-weight: 600;
}
.section-heading :deep(svg) { color: var(--accent); }
.target { grid-column: 1; border-top: 0; border-radius: 0 0 14px 14px; }
.sources { grid-column: 2; grid-row: 1 / 3; border-radius: 14px; }
.field { min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.full { grid-column: 1 / -1; }
.name-line, .keyword-line { display: flex; align-items: center; justify-content: space-between; gap: 14px; }
.label { display: block; font-weight: 500; line-height: 20px; }
.required::after { content: ' *'; color: var(--accent); }
.select { position: relative; }
.select .sub-field { appearance: none; padding-right: 28px; }
.select-arrow { pointer-events: none; position: absolute; right: 12px; top: 11px; color: var(--muted); }
.paths { width: 34%; }
.toggle {
  display: flex;
  width: fit-content;
  max-width: 100%;
  flex-shrink: 0;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 0;
  background: none;
  color: var(--muted);
  border: none;
  border-radius: 0;
  font-size: 13px;
  line-height: 20px;
  cursor: pointer;
  &::after { border: none; }
  &:hover { color: var(--ink); }
  &[disabled] { opacity: .65; cursor: default; }
}
.track, .tick { box-sizing: border-box; flex-shrink: 0; }
.track {
  width: 32px;
  height: 18px;
  border-radius: 9px;
  background: var(--raised);
  display: flex;
  align-items: center;
  padding: 2px;
  &::after { content: ''; width: 14px; height: 14px; border-radius: 50%; background: var(--muted); }
  &.active {
    justify-content: flex-end;
    background: var(--action);
    &::after { background: var(--surface); }
  }
}
.tick {
  display: grid;
  place-items: center;
  width: 15px;
  height: 15px;
  border: 1px solid color-mix(in srgb, var(--muted) 75%, var(--surface));
  border-radius: 4px;
  color: var(--surface);
  &.active { background: var(--action); border-color: var(--action); }
}
.feed-choices { padding-top: 8px; }
.feed-choice {
  text-align: left;
  width: 100%;
  padding: 10px 0;
  border-top: 1px solid var(--line);
  &:has(.active) { color: var(--ink); }
}
.no-feeds { display: flex; align-items: start; flex-direction: column; gap: 16px; }
.no-feeds .sub-btn { background: var(--raised); }
@media (max-width: 820px) {
  .editor { grid-template-columns: minmax(0, 1fr); }
  .sources { grid-row: auto; grid-column: 1; margin-top: 14px; }
}
@media (max-width: 700px) {
  .sub-toolbar {
    position: sticky;
    z-index: 2;
    top: calc(var(--safe-top, 0px) + 44px);
    background: var(--bg);
    padding-block: 10px 14px;
  }
  .sub-heading { font-size: 20px; }
  .sub-field { scroll-margin-top: calc(var(--safe-top, 0px) + 122px); }
  .editor { gap: 14px; }
  .field-group {
    grid-template-columns: minmax(0, 1fr);
    padding: 16px;
    border-radius: 16px;
    gap: 16px;
  }
  .sources { margin: 0; }
  .target { border-top: 1px solid var(--line); }
  .section-heading { font-size: 16px; }
  .section-heading :deep(svg) { width: 19px; height: 19px; }
  .name-line { display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .path-line { gap: 10px; }
  .paths { width: 100%; }
  .name-line .toggle { width: 100%; flex-direction: row-reverse; justify-content: space-between; }
  .select-arrow { top: 14px; }
  .toggle {
    min-height: 44px;
    padding: 0;
    font-size: 14px;
    color: var(--ink);
    touch-action: manipulation;
    white-space: normal;
  }
  .keyword-line { gap: 8px; }
  .keyword-line .toggle { color: var(--muted); margin-block: -10px; }
  .track { width: 43px; height: 26px; padding: 3px; border-radius: 13px; }
  .track::after { height: 20px; width: 20px; }
  .tick { width: 19px; height: 19px; border-radius: 6px; }
  .feed-choices { padding-top: 6px; }
  .feed-choice { min-height: 48px; padding-block: 10px; gap: 12px; }
  .feed-choice .sub-elide { white-space: normal; overflow-wrap: anywhere; }
  .no-feeds .sub-btn { width: 100%; }
}
</style>
