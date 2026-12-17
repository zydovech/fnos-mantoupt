<script setup>
import { computed, shallowRef } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { Star, Copy, Download, ListPlus, UserRound, FileVideo } from 'lucide-vue-next'
import PTAPI from '../../utils/pt-api.js'
import TorrentDownload from '../../components/torrent-download.vue'

const api = new PTAPI()
const torrent = shallowRef(null)
const id = shallowRef('')
const movie = shallowRef(null)
const history = shallowRef(null)
const error = shallowRef('')
const favorite = shallowRef(false)
const cast = computed(() => [...(movie.value?.directors || []), ...(movie.value?.actors || [])])
const intro = computed(() => movie.value?.intro || torrent.value?.movieInfo?.summary)
const sections = computed(() => {
  const t = torrent.value
  const m = movie.value || t.movieInfo || {}
  const h = history.value
  return [
    ['资源信息', [
      ['大小', t.formattedSize], ['分类', t.category], ['清晰度', t.standard], ['来源', t.source],
      ['视频编码', t.videoCodec], ['音频编码', t.audioCodec], ['文件数', t.numfiles],
      ['发布时间', dateLabel(t.createdDate)], ['做种数', t.status.seeders], ['下载数', t.status.leechers],
      ['完成数', t.status.timesCompleted], ['浏览数', t.status.views], ['评论数', t.status.comments],
      ['标签', t.labelsNew]
    ]],
    ['下载历史', h ? [
      ['已上传', api.formatFileSize(h.uploadedReal)], ['已下载', api.formatFileSize(h.downloadedReal)],
      ['完成次数', h.timesCompleted], ['最后完成', dateLabel(h.lastCompleteDate)]
    ] : []],
    ['影视详情', [
      ['译名', m.translatedName], ['片名', m.filmName], ['年代', m.year], ['产地', m.countries || m.country],
      ['类别', m.genres || m.category], ['语言', m.language], ['上映日期', m.releaseDate], ['片长', m.duration || m.runtime]
    ]]
  ].map(([title, values]) => ({
    title,
    fields: values.map(([label, value]) => [label, Array.isArray(value) ? value.join(' / ') : value])
      .filter(([, value]) => value === 0 || (value && value !== '未知'))
  })).filter(section => section.fields.length)
})

function dateLabel(value) {
  if (!value) return ''
  const date = new Date(/^\d{10,13}$/.test(value) ? Number(value) * (Number(value) < 1e12 ? 1000 : 1) : value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('zh-CN')
}

onLoad(options => {
  id.value = String(options.id || '')
  load()
})

async function load() {
  if (!/^\d+$/.test(id.value)) {
    error.value = '种子编号无效'
    return
  }
  error.value = ''
  try {
    const data = await api.getTorrentDetail(id.value)
    if (!data) {
      error.value = '未找到种子详情'
      return
    }
    torrent.value = data
    favorite.value = (uni.getStorageSync('torrentCollections') || []).includes(id.value)
    loadHistory()
    loadMovie(data)
  } catch (cause) {
    error.value = cause.message || '无法加载种子详情，请重试'
  }
}

async function loadMovie(item) {
  if (item.doubanLink) movie.value = await api.getDoubanInfo(item.doubanLink)
  if (!movie.value && item.imdbLink) movie.value = await api.getImdbInfo(item.imdbLink)
}

async function loadHistory() {
  const result = await api.queryHistory([id.value])
  if (result.success) history.value = result.data?.historyMap?.[id.value] || null
}

function toggleFavorite() {
  const ids = uni.getStorageSync('torrentCollections') || []
  const filtered = ids.filter(key => key !== id.value)
  uni.setStorageSync('torrentCollections', favorite.value ? filtered : [...filtered, id.value])
  favorite.value = !favorite.value
  uni.showToast({ title: favorite.value ? '已添加收藏' : '已取消收藏', icon: 'none' })
}

function copyName(name) {
  uni.setClipboardData({ data: name })
}

function addRule() {
  const { name, category } = torrent.value
  if (!name) return
  const params = [
    'ruleName=' + encodeURIComponent('自动下载-' + name.slice(0, 30) + (name.length > 30 ? '...' : '')),
    'mustContain=' + encodeURIComponent(name),
    'assignedCategory=' + encodeURIComponent(api.normalizeCategory(category)),
    'useRegex=true'
  ]
  uni.navigateTo({ url: '/pages/rule-edit/rule-edit?' + params.join('&') })
}
</script>

<template>
  <view class="pt-details">
    <view v-if="error" class="pt-state">{{ error }}<button class="pt-button" @click="load">重试</button></view>
    <view v-else-if="!torrent" class="pt-state">正在加载种子详情…</view>
    <template v-else>
      <view class="pt-overview">
        <image v-if="movie?.coverUrl" class="pt-cover" :src="movie.coverUrl" mode="aspectFill" />
        <view v-else class="pt-file"><FileVideo :size="26" /></view>
        <view class="pt-caption">
          <view v-if="movie?.translatedName && movie.translatedName !== '未知'" class="pt-title" @longpress="copyName(movie.translatedName)">
            {{ movie.translatedName }}
          </view>
          <view class="pt-filename" @longpress="copyName(torrent.name)">{{ torrent.name }}</view>
          <view v-if="torrent.smallDescr" class="pt-small">{{ torrent.smallDescr }}</view>
          <view class="pt-facts">
            <span>{{ torrent.formattedSize }}</span>
            <span v-if="torrent.standard && torrent.standard !== '未知'">{{ torrent.standard }}</span>
            <span v-if="torrent.doubanRating">豆瓣 {{ torrent.doubanRating }}</span>
            <span v-if="torrent.imdbRating">IMDb {{ torrent.imdbRating }}</span>
            <span class="pt-seeds">做种 {{ torrent.status.seeders }}</span>
          </view>
        </view>
      </view>
      <view class="pt-commands">
        <TorrentDownload class="pt-button pt-primary" :api="api" :torrent="torrent"><Download :size="15" />添加下载</TorrentDownload>
        <button class="pt-button" @click="addRule"><ListPlus :size="16" />创建自动下载规则</button>
        <button class="pt-button" :aria-pressed="favorite" @click="toggleFavorite">
          <Star :size="15" :fill="favorite ? '#f3b244' : 'none'" :color="favorite ? '#f3b244' : 'currentColor'" />
          {{ favorite ? '取消收藏' : '收藏' }}
        </button>
        <button class="pt-button" @click="copyName(torrent.name)"><Copy :size="15" />复制名称</button>
      </view>
      <view v-for="section in sections" :key="section.title" class="pt-section">
        <view class="pt-label">{{ section.title }}</view>
        <view class="pt-properties">
          <view v-for="[key, value] in section.fields" :key="key" class="pt-field">
            <span class="pt-key">{{ key }}</span><span>{{ value }}</span>
          </view>
        </view>
      </view>
      <view v-if="cast.length" class="pt-section">
        <view class="pt-label">演职人员</view>
        <view class="pt-credits">
          <view v-for="(person, index) in cast" :key="index" class="pt-person">
            <image v-if="person.coverUrl" class="pt-face" :src="person.coverUrl" mode="aspectFill" />
            <view v-else class="pt-face"><UserRound :size="17" /></view>
            <view>
              <view>{{ person.name }}</view>
              <view class="pt-role">{{ person.character || '演员' }}</view>
            </view>
          </view>
        </view>
      </view>
      <view v-if="intro" class="pt-section">
        <view class="pt-label">简介</view>
        <view class="pt-description">{{ intro }}</view>
      </view>
    </template>
  </view>
</template>

<style scoped>
.pt-details { background: #fff; padding: 0 22px 20px; color: #20242e; font-size: 13px; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
.pt-state { display: flex; align-items: center; justify-content: center; gap: 12px; min-height: 160px; color: #7a8291; }
.pt-overview { display: flex; align-items: flex-start; gap: 16px; padding: 22px 0 18px; }
.pt-cover { width: 86px; height: 124px; border-radius: 6px; flex-shrink: 0; }
.pt-file,.pt-face { display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.pt-file { width: 46px; height: 48px; background: #edf4ff; color: #2764e7; border-radius: 7px; }
.pt-caption { min-width: 0; }
.pt-title,.pt-filename:first-child { font-size: 18px; font-weight: 600; margin-bottom: 5px; }
.pt-filename { user-select: text; font-size: 14px; color: #333e51; }
.pt-small { color: #7a8291; margin-top: 5px; }
.pt-facts { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 16px; color: #5e6878; margin-top: 9px; }
.pt-seeds { color: #138957; }
.pt-commands { display: flex; flex-wrap: wrap; gap: 9px; padding-bottom: 20px; }
.pt-details .pt-button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; margin: 0; background: white; color: #354054; height: 32px; border: 1px solid #d9dde5; border-radius: 6px; padding: 0 12px; font-size: 13px; line-height: 1.4; cursor: pointer; }
.pt-details .pt-button:hover { color: #2764e7; border-color: #8eb3f7; }
.pt-details .pt-primary { background: #2764e7; border-color: #2764e7; color: #fff; }
.pt-details .pt-primary:hover { background: #1954d3; color: #fff; }
.pt-section { padding: 17px 0 20px; border-top: 1px solid #e8ebf0; }
.pt-label { font-size: 14px; font-weight: 600; margin-bottom: 14px; }
.pt-properties,.pt-credits { display: grid; gap: 13px 18px; grid-template-columns: repeat(auto-fit,minmax(min(100%,230px),1fr)); }
.pt-field { display: grid; grid-template-columns: 72px 1fr; gap: 7px; user-select: text; }
.pt-key,.pt-role { color: #7a8291; }
.pt-person { display: flex; gap: 10px; align-items: center; }
.pt-face { width: 36px; height: 36px; border-radius: 50%; color: #8894a8; background: #f1f4f8; }
.pt-role { font-size: 12px; }
.pt-description { line-height: 1.85; white-space: pre-line; color: #526074; user-select: text; }
@media (max-width: 600px) {
  .pt-details { padding-inline: 15px; }
  .pt-commands { gap: 7px; }
  .pt-file { display: none; }
  .pt-credits { grid-template-columns: repeat(2,minmax(0,1fr)); }
}
</style>
