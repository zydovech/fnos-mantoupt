<script setup>
import { onMounted, shallowRef } from 'vue'
import { X, ListFilter } from 'lucide-vue-next'
import ArticleList from '../rss-detail/ArticleList.vue'

const props = defineProps({
  name: { type: String, required: true },
  api: { type: Object, required: true }
})
const emit = defineEmits(['close'])
const result = shallowRef(null)

onMounted(async () => {
  result.value = await props.api.getAllArticlesMatchingRule(props.name)
})
</script>

<template>
  <view class="sub-mask" @click.self="emit('close')" @keydown.esc="emit('close')">
    <view role="dialog" aria-modal="true" aria-label="规则匹配预览" class="sub-modal preview">
      <view class="sub-modal-head">
        <text class="sub-elide">匹配预览 · {{ name }}</text>
        <button class="sub-icon" aria-label="关闭" @click="emit('close')"><X :size="18" /></button>
      </view>
      <view class="sub-modal-content">
        <view v-if="!result" class="sub-state">正在匹配…</view>
        <view v-else-if="!result.success" class="sub-state sub-error">{{ result.message }}</view>
        <view v-else-if="!result.data.length" class="sub-state">
          <view class="sub-state-art"><ListFilter :size="30" /></view>
          <text class="sub-state-title">暂无匹配的文章</text>
        </view>
        <ArticleList v-else :articles="result.data" />
      </view>
      <view class="sub-modal-foot">
        <text v-if="result?.success" class="sub-muted">共匹配 {{ result.data.length }} 篇文章</text>
        <button class="sub-btn primary" @click="emit('close')">关闭</button>
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
@import '../rss-management/subscriptions.scss';
.preview { width: 690px; }
.sub-modal-foot { display: flex; align-items: center; padding-top: 16px; border-top: 1px solid var(--line); }
.sub-modal-foot .sub-btn { margin-left: auto; }
.preview .sub-state { min-height: 210px; padding: 12px 18px; }
@media (max-width: 700px) {
  .sub-modal-head .sub-elide {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    font-size: 16px;
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .preview .sub-modal-foot { padding-top: 12px; }
  .preview .sub-state { min-height: 170px; }
}
</style>
