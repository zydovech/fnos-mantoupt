<script setup>
import { Download, Film, CalendarDays, HardDrive, Rss } from 'lucide-vue-next'
import { formatDate, articleSize } from './format.js'

defineProps({
  articles: { type: Array, required: true },
  downloadable: Boolean,
  submitting: Boolean
})
const emit = defineEmits(['download'])
</script>

<template>
  <view v-for="(article, i) in articles" :key="article.id || article.guid || i" class="article-row">
    <view class="article-icon"><Film :size="20" :stroke-width="1.6" /></view>
    <view class="article-data">
      <view class="article-title">{{ article.title || '无标题' }}</view>
      <view class="article-meta">
        <view v-if="article.feed"><Rss :size="13" /> {{ article.feed }}</view>
        <view v-if="article.date"><CalendarDays :size="13" /> {{ formatDate(article.date) }}</view>
        <view><HardDrive :size="13" /> {{ articleSize(article) }}</view>
      </view>
      <details v-if="article.description" class="article-notes">
        <summary>查看简介</summary>
        <view>{{ article.description }}</view>
      </details>
    </view>
    <button v-if="downloadable && (article.torrentURL || article.link)" class="sub-btn" :disabled="submitting"
      @click="emit('download', article)">
      <Download :size="15" /> 下载
    </button>
    <text v-else-if="downloadable" class="no-link">无链接</text>
  </view>
</template>

<style scoped>
.article-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 20px;
  border-top: 1px solid var(--line);
  transition: background .15s;
}
.article-row:hover { background: color-mix(in srgb, var(--raised) 65%, var(--surface)); }
.article-icon {
  width: 38px;
  height: 46px;
  flex: none;
  display: grid;
  place-items: center;
  border-radius: 8px;
  color: var(--blue);
  background: var(--raised);
}
.article-data { min-width: 0; flex: 1; overflow-wrap: anywhere; }
.article-title { font-size: 14px; font-weight: 500; color: var(--ink); }
.article-meta {
  display: flex;
  gap: 5px 18px;
  flex-wrap: wrap;
  margin-top: 7px;
  color: var(--muted);
  font-size: 12px;
}
.article-meta > * { display: flex; align-items: center; gap: 6px; }
.article-notes { margin-top: 7px; font-size: 12px; color: var(--muted); }
.article-notes summary { cursor: pointer; width: fit-content; }
.article-notes[open] summary { color: var(--accent); margin-bottom: 6px; }
.no-link { flex: none; color: var(--muted); min-width: 66px; text-align: center; }
.sub-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  line-height: 1;
  height: 32px;
  border-radius: 8px;
  flex-shrink: 0;
  margin: 0;
  color: var(--accent);
  background: var(--tint);
  padding: 0 12px;
  cursor: pointer;
}
.sub-btn::after { border: none; }
.sub-btn:hover { background: var(--action); color: var(--surface); }
.sub-btn[disabled] { background: var(--raised); color: var(--muted); pointer-events: none; }
@media (max-width: 700px) {
  .article-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    padding: 14px;
    gap: 10px 8px;
  }
  .article-data { display: contents; }
  .article-icon { display: none; }
  .article-title {
    grid-column: 1 / -1;
    font-size: 15px;
    font-weight: 600;
    overflow-wrap: anywhere;
    line-height: 1.5;
  }
  .article-meta {
    grid-column: 1;
    margin: 0;
    gap: 6px 12px;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .article-meta > * { min-width: 0; }
  .article-meta :deep(svg) { flex: none; }
  .article-notes {
    grid-column: 1 / -1;
    grid-row: 3;
    margin: -6px 0 -8px;
    overflow-wrap: anywhere;
    font-size: 14px;
    line-height: 1.65;
  }
  .article-notes summary { min-height: 44px; line-height: 44px; width: 100%; touch-action: manipulation; }
  .article-notes[open] summary { margin: 0; }
  .article-notes[open] { margin-bottom: 0; }
  .sub-btn, .no-link { grid-column: 2; grid-row: 2; }
  .sub-btn {
    height: 44px;
    min-width: 76px;
    justify-content: center;
    font-size: 14px;
    border-radius: 12px;
    touch-action: manipulation;
  }
  .sub-btn :deep(svg) { width: 17px; height: 17px; }
  .sub-btn:active { background: var(--action); color: var(--surface); }
}
</style>
