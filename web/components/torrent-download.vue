<script setup lang="ts">
import { shallowRef } from 'vue'
import type PTAPI from '../utils/pt-api.js'

const props = defineProps<{
	api: PTAPI
	torrent: { id: string | number, category: string, name: string, formattedSize: string }
}>()
const pending = shallowRef(false)

async function submit() {
	if (pending.value) return
	pending.value = true
	try {
		const item = props.torrent
		const category = props.api.normalizeCategory(item.category)
		const decision = await uni.showModal({
			title: '添加到 qBittorrent',
			content: [item.name, [item.formattedSize, category].filter(Boolean).join(' · ')].join('\n'),
			confirmText: '添加下载',
			confirmColor: '#2764e7'
		})
		if (!decision.confirm) return
		const result = await props.api.downloadTorrent(item)
		if (!result.success) {
			uni.showToast({ title: result.message || '添加下载任务失败', icon: 'none' })
			return
		}
		const { confirm } = await uni.showModal({
			title: '已添加到下载队列',
			content: '是否前往下载列表查看下载进度？',
			confirmText: '去下载列表',
			cancelText: '留在本页'
		})
		if (confirm) {
      uni.setStorageSync('showNewestDownload', true)
      uni.switchTab({ url: '/pages/download/download' })
    }
	} finally {
		pending.value = false
	}
}
</script>

<template>
	<button title="添加到 qBittorrent" aria-label="添加到 qBittorrent" :loading="pending" :disabled="pending" @click.stop="submit">
		<slot />
	</button>
</template>
