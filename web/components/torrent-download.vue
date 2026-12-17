<script setup lang="ts">
import type PTAPI from '../utils/pt-api.js'
import { downloads } from '../utils/download-flow.js'

const props = defineProps<{
  api: PTAPI
  torrent: { id: string | number, category: string, name: string, formattedSize: string }
  movie?: { translatedName?: string, coverUrl?: string, year?: string | number } | null
}>()

function choose() {
  const { api, torrent, movie } = props
  downloads.open(torrent, api.normalizeCategory(torrent.category), movie, () => api.downloadTorrent(torrent))
}
</script>

<template>
  <button title="添加到 qBittorrent" aria-label="添加到 qBittorrent" role="button" aria-haspopup="dialog" tabindex="0"
    @click.stop="choose" @keydown.enter.stop.prevent="choose" @keydown.space.stop.prevent="choose">
    <slot />
  </button>
</template>
