import { shallowRef } from 'vue'
import { describeRelease } from './release.js'

const videoCategory = /^(?:电影|電影|影剧|影劇|电视剧|電視劇|综艺|綜藝|动画|動畫|动漫|動漫|纪录|紀錄)/

export function createDownloadFlow() {
  const selection = shallowRef(null)
  const added = shallowRef(null)
  const pending = shallowRef(false)
  const error = shallowRef('')

  async function open(item, category, movie, send, loadPoster) {
    if (selection.value || pending.value) return
    added.value = null
    error.value = ''
    const release = item.release || describeRelease(item)
    const title = /[\u3400-\u9fff]/.test(movie?.translatedName) && movie.translatedName !== '未知'
      ? movie.translatedName : release.title
    const task = {
      title, category, release, send,
      name: item.name,
      size: item.formattedSize,
      poster: movie?.coverUrl,
      year: movie?.year && movie.year !== '未知' ? movie.year : release.year
    }
    selection.value = task
    if (!loadPoster || task.poster || !videoCategory.test(item.category) || !(item.doubanLink || item.imdbLink)) return

    try {
      const info = await loadPoster(item)
      if (selection.value === task && info?.coverUrl) {
        selection.value = { ...task, poster: info.coverUrl }
      }
    } catch {
      return
    }
  }

  function cancel() {
    if (pending.value) return
    selection.value = null
    error.value = ''
  }

  async function confirm() {
    const task = selection.value
    if (!task || pending.value) return
    pending.value = true
    error.value = ''
    try {
      const result = await task.send()
      if (!result.success) {
        error.value = result.message || '未能添加任务，请稍后重试'
        return
      }
      selection.value = null
      const { title, size, release } = task
      added.value = { title, size, episode: release.episode, quality: release.quality }
    } catch {
      error.value = '未收到下载器的响应，请先检查下载列表'
    } finally {
      pending.value = false
    }
  }

  function dismiss() {
    added.value = null
  }

  function viewDownloads() {
    if (!added.value) return
    dismiss()
    uni.setStorageSync('showNewestDownload', true)
    uni.switchTab({ url: '/pages/download/download' })
  }

  return { selection, added, pending, error, open, cancel, confirm, dismiss, viewDownloads }
}

export const downloads = createDownloadFlow()
