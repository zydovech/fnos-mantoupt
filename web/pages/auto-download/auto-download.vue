<script setup>
import { computed, shallowRef } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { Eye, Workflow, Pencil, Plus, Rss, Trash2 } from 'lucide-vue-next'
import { QBAPI } from '@/utils/qb-api.js'
import RulePreview from './RulePreview.vue'

const api = new QBAPI()
const loading = shallowRef(false)
const error = shallowRef('')
const rules = shallowRef([])
const preview = shallowRef('')

const enabledCount = computed(() => rules.value.filter(rule => rule.enabled).length)

onShow(loadRules)

async function loadRules() {
  loading.value = true
  error.value = ''
  try {
    const [sources, result] = await Promise.all([api.getRSSFeeds(), api.getAutoDownloadingRules()])
    if (!result.success) {
      error.value = result.message
      return
    }
    const names = new Map(Object.values(sources.data || {}).map(feed => [feed.url, feed.name]))
    rules.value = Object.entries(result.data).map(([name, rule]) => ({
      name,
      enabled: rule.enabled !== false,
      conditions: [
        rule.mustContain && '包含 ' + rule.mustContain,
        rule.mustNotContain && '排除 ' + rule.mustNotContain
      ].filter(Boolean),
      category: rule.assignedCategory || '无分类',
      path: rule.customSavePath || rule.savePath,
      feeds: (rule.affectedFeeds || []).map(url => names.get(url) || '未关联订阅').join('、')
    }))
  } finally {
    loading.value = false
  }
}

function editRule(name) {
  const query = name ? '?editingRuleName=' + encodeURIComponent(name) : ''
  uni.navigateTo({ url: '/pages/rule-edit/rule-edit' + query })
}

async function deleteRule(name) {
  const { confirm } = await uni.showModal({
    title: '删除规则',
    content: '确定要删除「' + name + '」吗？',
    confirmText: '删除',
    confirmColor: '#b5353f'
  })
  if (!confirm) return
  const result = await api.removeAutoDownloadingRule(name)
  uni.showToast({ title: result.success ? '规则已删除' : result.message, icon: 'none' })
  if (result.success) await loadRules()
}

function manageFeeds() {
  uni.navigateTo({ url: '/pages/rss-management/rss-management' })
}
</script>

<template>
  <view class="subscriptions">
    <view class="sub-toolbar list-toolbar">
      <text class="sub-heading">自动下载</text>
      <text v-if="rules.length && !error" class="sub-count">已启用 {{ enabledCount }} / {{ rules.length }}</text>
      <view class="sub-actions">
        <button class="sub-btn source" aria-label="RSS 订阅" @click="manageFeeds"><Rss :size="15" /><text class="source-caption">RSS 订阅</text></button>
        <button class="sub-btn primary" @click="editRule()"><Plus :size="16" /> 新建规则</button>
      </view>
    </view>
    <view v-if="error" class="sub-state">
      <text>{{ error }}</text>
      <button class="sub-btn" @click="loadRules">重试</button>
    </view>
    <view v-else-if="loading" class="sub-state">正在读取规则…</view>
    <view v-else-if="!rules.length" class="sub-state">
      <view class="sub-state-art"><Workflow :size="34" :stroke-width="1.6" /></view>
      <text class="sub-state-title">暂无自动下载规则</text>
      <text>设置匹配条件，让 qBittorrent 自动下载订阅内容。</text>
    </view>
    <view v-else class="sub-collection sub-groups">
      <view class="sub-row labels">
        <text>规则名称</text>
        <text>状态</text>
        <text class="conditions">匹配条件</text>
        <text class="category">分类与路径</text>
        <text class="sub-row-actions">操作</text>
      </view>
      <view v-for="rule in rules" :key="rule.name" class="sub-group sub-row">
        <button class="rule-name" @click="editRule(rule.name)">
          <view class="rule-symbol"><Workflow :size="18" /></view>
          <view class="sub-elide">
            <view class="sub-row-title sub-elide" :title="rule.name">{{ rule.name }}</view>
            <view class="sub-muted sub-elide" :title="rule.feeds">{{ rule.feeds || '未选择订阅' }}</view>
          </view>
        </button>
        <view class="status" :class="{ enabled: rule.enabled }">{{ rule.enabled ? '已启用' : '已停用' }}</view>
        <view class="conditions sub-elide">
          <view v-for="condition in rule.conditions" :key="condition" :title="condition" class="sub-elide">{{ condition }}</view>
          <text v-if="!rule.conditions.length" class="sub-muted">全部文章</text>
        </view>
        <view class="category sub-elide">
          <view class="sub-elide" :title="rule.category">{{ rule.category }}</view>
          <view v-if="rule.path" class="sub-muted sub-elide" :title="rule.path">{{ rule.path }}</view>
        </view>
        <view class="sub-row-actions">
          <button class="sub-icon" title="预览匹配" aria-label="预览匹配" @click="preview = rule.name"><Eye :size="17" /><text class="sub-action-label">预览</text></button>
          <button class="sub-icon" title="编辑规则" aria-label="编辑规则" @click="editRule(rule.name)"><Pencil :size="16" /><text class="sub-action-label">编辑</text></button>
          <button class="sub-icon remove" title="删除规则" aria-label="删除规则" @click="deleteRule(rule.name)"><Trash2 :size="16" /><text class="sub-action-label">删除</text></button>
        </view>
      </view>
    </view>
    <RulePreview v-if="preview" :api="api" :name="preview" @close="preview = ''" />
  </view>
</template>

<style scoped lang="scss">
@import '../rss-management/subscriptions.scss';
.sub-row { grid-template-columns: minmax(0, 1.4fr) 80px minmax(0, 1fr) minmax(0, 1fr) 104px; }
.rule-name {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  min-width: 0;
  padding: 0;
  text-align: left;
  margin: 0;
  color: inherit;
  line-height: 1.5;
  background: transparent;
  &::after { border: none; }
}
.rule-symbol {
  display: grid;
  place-items: center;
  flex: none;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  color: var(--blue);
  background: var(--raised);
}
.rule-name:hover .sub-row-title { color: var(--accent); }
.sub-muted { font-size: 12px; margin-top: 3px; }
.status {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--muted);
  background: var(--raised);
  padding: 3px 9px;
  width: fit-content;
  white-space: nowrap;
  border-radius: 20px;
}
.status::before { content: ''; width: 6px; height: 6px; background: currentColor; border-radius: 50%; }
.status.enabled { color: var(--good); background: color-mix(in srgb, var(--good) 8%, var(--surface)); }
.conditions { line-height: 1.75; }
@media (max-width: 820px) {
  .sub-row { grid-template-columns: minmax(0, 1.15fr) 70px minmax(0, 1fr) 104px; }
  .category { display: none; }
}
@media (max-width: 700px) {
  .rule-name { min-height: 44px; touch-action: manipulation; }
  .rule-name .sub-muted { font-size: 13px; margin-top: 5px; }
  .rule-symbol { height: 38px; width: 38px; border-radius: 12px; }
  .status { align-self: start; margin-top: 1px; }
  .conditions, .category {
    grid-column: 1 / -1;
    display: block;
    font-size: 13px;
    color: var(--muted);
    line-height: 1.5;
  }
  .conditions .sub-elide { white-space: normal; overflow-wrap: anywhere; }
  .conditions .sub-elide + .sub-elide { margin-top: 3px; }
  .category { display: flex; gap: 8px; align-items: baseline; }
  .category .sub-muted { margin: 0; flex: 1; }
}
@media (max-width: 490px) {
  .source-caption { display: none; }
  .source { padding: 0; }
}
@media (max-width: 359px) {
  .rule-symbol { display: none; }
}
</style>
