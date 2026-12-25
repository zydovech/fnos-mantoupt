<script setup>
import { computed, shallowRef } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { Star, Copy, Download, ListPlus, UserRound, FileVideo, ArrowUp, ArrowDown } from 'lucide-vue-next'
import PTAPI from '../../utils/pt-api.js'
import TorrentDownload from '../../components/torrent-download.vue'

const api = new PTAPI()
const torrent = shallowRef(null)
const id = shallowRef('')
const movie = shallowRef(null)
const history = shallowRef(null)
const error = shallowRef('')
const favorite = shallowRef(false)
const posterMissing = shallowRef(false)
const mediaName = computed(() => {
  const media = movie.value || torrent.value?.movieInfo
  return [media?.translatedName, media?.filmName].find(name => name && name !== '未知')
})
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
      <view class="pt-overview" :class="{ compact: !movie?.coverUrl || posterMissing }">
        <view class="pt-art">
          <img v-if="movie?.coverUrl && !posterMissing" :src="movie.coverUrl" alt="" referrerpolicy="no-referrer"
            decoding="async" @error="posterMissing = true" />
          <view v-else class="pt-file">
            <FileVideo :size="36" :stroke-width="1.4" />
            <span v-if="torrent.standard !== '未知'">{{ torrent.standard }}</span>
          </view>
        </view>
        <view class="pt-caption">
          <view class="pt-kicker">
            <span>{{ torrent.category }}</span>
            <span v-if="torrent.source && torrent.source !== '未知'">{{ torrent.source }}</span>
            <span v-if="movie?.year && movie.year !== '未知'">{{ movie.year }}</span>
          </view>
          <view class="pt-title" :class="{ 'pt-release-title': !mediaName && torrent.name?.length > 34 }" @longpress="copyName(mediaName || torrent.name)">{{ mediaName || torrent.name }}</view>
          <view v-if="mediaName && torrent.name !== mediaName" class="pt-filename" @longpress="copyName(torrent.name)">{{ torrent.name }}</view>
          <view v-if="torrent.smallDescr" class="pt-small">{{ torrent.smallDescr }}</view>
          <view class="pt-facts">
            <span>{{ torrent.formattedSize }}</span>
            <span v-if="torrent.standard && torrent.standard !== '未知'" class="pt-quality">{{ torrent.standard }}</span>
            <span v-if="torrent.doubanRating > 0" class="pt-score">豆瓣 {{ torrent.doubanRating }}</span>
            <span v-if="torrent.imdbRating > 0" class="pt-score">IMDb {{ torrent.imdbRating }}</span>
            <span class="pt-seeds"><ArrowUp :size="14" />做种 {{ torrent.status.seeders }}</span>
            <span><ArrowDown :size="14" />下载 {{ torrent.status.leechers }}</span>
          </view>
        </view>
        <view class="pt-commands">
          <TorrentDownload class="pt-button pt-primary" :api="api" :torrent="torrent" :movie="movie"><Download :size="16" />添加下载</TorrentDownload>
          <button class="pt-button" aria-label="创建自动下载规则" @click="addRule">
            <ListPlus :size="17" />
            <span class="pt-full-action">创建自动下载规则</span><span class="pt-mobile-action">自动规则</span>
          </button>
          <button class="pt-button" :aria-pressed="favorite" @click="toggleFavorite">
            <Star :size="15" :fill="favorite ? 'currentColor' : 'none'" />
            {{ favorite ? '取消收藏' : '收藏' }}
          </button>
          <button class="pt-button" aria-label="复制名称" @click="copyName(torrent.name)">
            <Copy :size="15" />复制名称
          </button>
        </view>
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
            <view class="pt-face">
              <UserRound :size="18" />
              <img v-if="person.coverUrl" :src="person.coverUrl" alt="" referrerpolicy="no-referrer" loading="lazy"
                @error="$event.target.hidden = true" />
            </view>
            <view class="pt-credit-text">
              <view class="pt-person-name">{{ person.name }}</view>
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
.pt-details {
  padding: 6px var(--gutter) 26px;
  max-width: 1440px;
  margin: auto;
  box-sizing: border-box;
  background: var(--bg);
  color: var(--ink);
  font-size: 14px;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
.pt-state,.pt-commands,.pt-facts,.pt-kicker,.pt-person,.pt-facts span { display: flex; align-items: center; }
.pt-state {
  justify-content: center;
  gap: 12px;
  min-height: 220px;
  color: var(--muted);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--card-shadow);
}
.pt-overview {
  display: grid;
  grid-template-columns: clamp(132px,13.8vw,164px) minmax(0,1fr);
  grid-template-rows: auto auto;
  gap: 18px 24px;
  padding: 22px 24px;
  margin-bottom: 16px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--card-shadow);
  align-content: center;
}
.pt-art {
  grid-row: 1 / 3;
  overflow: hidden;
  border-radius: 11px;
  aspect-ratio: 2 / 3;
  align-self: center;
  width: 100%;
  background: var(--raised);
  border: 1px solid var(--line);
  box-shadow: var(--card-shadow);
}
.pt-art img,.pt-face img { width: 100%; height: 100%; object-fit: cover; object-position: center 35%; }
.pt-file {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 15px;
  color: var(--muted);
  font-size: 13px;
  font-weight: 550;
  letter-spacing: .05em;
  background: linear-gradient(145deg, var(--raised), var(--surface));
}
.pt-caption { align-self: end; }
.pt-kicker { gap: 9px; color: var(--muted); font-size: 13px; margin-bottom: 7px; flex-wrap: wrap; }
.pt-kicker span:first-child { color: var(--accent); font-weight: 600; }
.pt-kicker span + span::before { content: '·'; margin-right: 9px; color: var(--muted); }
.pt-title { user-select: text; font-size: clamp(20px,2.2vw,28px); line-height: 1.32; font-weight: 680; }
.pt-filename,.pt-small { user-select: text; font-size: 13px; margin-top: 6px; color: var(--muted); line-height: 1.55; }
.pt-filename { color: var(--ink-secondary); font-size: 13.5px; }
.pt-facts { flex-wrap: wrap; gap: 8px 16px; margin-top: 14px; font-size: 13px; }
.pt-facts span { gap: 3px; }
.pt-quality { color: var(--accent); background: var(--tint); font-size: 12px; font-weight: 600; padding: 2px 8px; border-radius: 6px; }
.pt-seeds { color: var(--good); font-weight: 560; }
.pt-score { color: var(--warn); font-weight: 600; }
.pt-mobile-action { display: none; }
.pt-commands { align-self: start; flex-wrap: wrap; gap: 9px; }
.pt-details .pt-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  margin: 0;
  background: var(--surface-soft);
  color: var(--ink);
  height: 36px;
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 0 14px;
  font-size: 13px;
  font-weight: 540;
  line-height: 1.4;
  cursor: pointer;
  transition: background .15s, border-color .15s, color .15s;
}
.pt-details .pt-button:hover { background: var(--raised); border-color: var(--line-strong); color: var(--accent); }
.pt-details .pt-button[aria-pressed=true] { color: var(--accent); background: var(--tint); border-color: transparent; }
.pt-details .pt-primary { background: var(--action); border-color: transparent; color: white; font-weight: 620; }
.pt-details .pt-primary:hover { background: var(--action-hover); color: white; border-color: transparent; }
.pt-section {
  padding: 20px 24px;
  margin-bottom: 16px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--card-shadow);
}
.pt-label { font-size: 16px; font-weight: 660; margin-bottom: 15px; }
.pt-properties,.pt-credits { display: grid; gap: 14px 24px; grid-template-columns: repeat(auto-fit,minmax(min(100%,226px),1fr)); }
.pt-field { display: grid; grid-template-columns: 64px minmax(0,1fr); gap: 10px; user-select: text; font-size: 13px; }
.pt-key,.pt-role { color: var(--muted); }
.pt-person { gap: 12px; }
.pt-face {
  position: relative;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  overflow: hidden;
  color: var(--muted);
  background: var(--raised);
}
.pt-face img { position: absolute; inset: 0; }
.pt-role { font-size: 12px; margin-top: 2px; }
.pt-description { line-height: 1.85; white-space: pre-line; color: var(--ink-secondary); user-select: text; }
@media (max-width: 740px) {
  .pt-overview { grid-template-columns: 102px minmax(0,1fr); gap: 18px; }
  .pt-commands { grid-column: 1 / -1; gap: 8px; }
  .pt-art { grid-row: auto; align-self: start; }
  .pt-caption { align-self: center; }
  .pt-facts { gap: 6px 10px; }
  .pt-credits { grid-template-columns: repeat(2,minmax(0,1fr)); }
}
@media (max-width: 700px) {
  .pt-details { padding-bottom: calc(76px + var(--safe-bottom, 0px)); }
  .pt-overview {
    grid-template-columns: clamp(96px, 28vw, 136px) minmax(0,1fr);
    grid-template-rows: auto auto auto;
    gap: 9px 15px;
    padding: 16px 0 20px;
    margin: 0;
    background: transparent;
    border: 0;
    border-radius: 0;
    box-shadow: none;
  }
  .pt-caption { display: contents; }
  .pt-art { grid-row: 1 / 4; grid-column: 1; }
  .pt-kicker { grid-area: 1 / 2; margin: 0; font-size: 12px; gap: 4px 8px; align-self: end; }
  .pt-title { grid-area: 2 / 2; font-size: clamp(19px,5.4vw,24px); }
  .pt-facts { grid-area: 3 / 2; align-self: start; margin: 0; gap: 6px 12px; }
  .pt-release-title,.pt-filename,.pt-small { grid-area: auto / 1 / auto / -1; margin: 0; }
  .pt-release-title { font-size: 16px; line-height: 1.5; }
  .pt-release-title,.pt-filename { padding-top: 5px; }
  .pt-overview.compact { display:block; padding-top:10px; }
  .compact .pt-art { display:none; }
  .compact .pt-title { padding-top:8px; overflow-wrap:anywhere; font-size:19px; }
  .compact .pt-facts,.compact .pt-small { margin-top:12px; }
  .compact .pt-filename { margin-top:4px; }
  .pt-overview:not(.compact) .pt-release-title { grid-area:2 / 2; font-size:15px; overflow-wrap:anywhere; }
  .pt-commands {
    position: fixed;
    inset: auto 0 0;
    z-index: 20;
    display: grid;
    grid-template-columns: repeat(3,clamp(48px,14vw,72px)) minmax(0,1fr);
    gap: clamp(4px,1.6vw,12px);
    padding: 9px var(--gutter) calc(9px + var(--safe-bottom, 0px));
    background: var(--surface);
    border-top: 1px solid var(--line);
    box-shadow: 0 -4px 16px rgba(15, 23, 42, 0.08);
  }
  .pt-details .pt-button { height: 46px; padding: 0 4px; touch-action: manipulation; }
  .pt-commands .pt-button:not(.pt-primary) {
    flex-direction: column;
    gap: 3px;
    font-size: 11px;
    padding: 0;
    background: transparent;
    border: 0;
    white-space: nowrap;
  }
  .pt-full-action { display: none; }
  .pt-mobile-action { display: inline; }
  .pt-button :deep(svg) { width: 20px; height: 20px; }
  .pt-commands .pt-primary { order: 1; font-size: 15px; border-radius: 12px; }
  .pt-commands .pt-button:active { background: var(--raised); }
  .pt-commands .pt-primary:active { background: var(--action-hover); }
  .pt-section {
    padding: 18px 0;
    margin: 0;
    background: transparent;
    border: 0;
    border-top: 1px solid var(--line);
    border-radius: 0;
    box-shadow: none;
  }
  .pt-label { margin-bottom: 13px; }
  .pt-properties { grid-template-columns: repeat(auto-fit,minmax(130px,1fr)); gap: 16px; }
  .pt-field { display: flex; flex-direction: column; gap: 3px; font-size: 14px; }
  .pt-key { font-size: 12px; }
  .pt-credits {
    display: flex;
    gap: 12px;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    margin-inline: calc(-1 * var(--gutter));
    padding-inline: var(--gutter);
    scroll-padding-inline: var(--gutter);
    scroll-snap-type: x proximity;
    scrollbar-width: none;
  }
  .pt-credits::-webkit-scrollbar { display: none; }
  .pt-person { flex: 0 0 78px; flex-direction: column; gap: 8px; text-align: center; font-size: 13px; scroll-snap-align: start; }
  .pt-face { width: 60px; height: 60px; }
  .pt-credit-text { width: 100%; }
  .pt-person-name,.pt-role {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }
}
</style>
