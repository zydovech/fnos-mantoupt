<template>
	<view class="media-view video-player-container">
		<view v-if="videoType === 'native' && videoUrl" class="native-player">
			<video
				:src="videoUrl"
				:title="videoTitle"
				:poster="videoPoster"
				:controls="true"
				:autoplay="false"
				:show-center-play-btn="true"
				:show-fullscreen-btn="true"
				:enable-progress-gesture="true"
				object-fit="contain"
				class="video-element"
				@error="onVideoError"
				@play="onVideoPlay"
				@pause="onVideoPause"
				@ended="onVideoEnded"
			></video>
			<view class="video-info">
				<text class="video-info-title">{{ videoTitle }}</text>
			</view>
		</view>
		<view v-else-if="embedUrl" class="webview-player">
			<view class="webview-tips">
				<text class="tips-text">{{ videoTitle }}</text>
				<button class="copy-link-btn" @tap="copyVideoLink">复制链接</button>
			</view>
			<iframe class="trailer" :title="videoTitle" :src="embedUrl" allowfullscreen></iframe>
		</view>
		<view v-else class="error-container">
			<text class="error-text">{{ errorMessage }}</text>
			<button class="retry-btn" @tap="goBack">返回</button>
		</view>
	</view>
</template>

<script>
export default {
	data() {
		return {
			videoType: 'native',
			embedUrl: '',
			videoUrl: '',              // 视频URL
			videoTitle: '视频播放',    // 视频标题
			videoPoster: '',           // 视频封面
			errorMessage: '',          // 错误信息
			isPlaying: false           // 是否正在播放
		}
	},

	onLoad(options) {
		const { type = 'native', url = '', title = '视频播放', poster = '' } = options
		if (type === 'webview') {
			const match = /^https:\/\/www\.youtube\.com\/watch\?v=([\w-]+)$/.exec(url)
			if (!match) {
				this.errorMessage = '无效的预告片链接'
				return
			}
			this.embedUrl = 'https://www.youtube.com/embed/' + match[1]
		} else if (type !== 'native' || !/^https?:\/\//i.test(url)) {
			this.errorMessage = '无效的视频地址'
			return
		}

		// 设置数据
		this.videoType = type
		this.videoUrl = url
		this.videoTitle = title
		this.videoPoster = /^https?:\/\//i.test(poster) ? poster : ''

		// 设置页面标题
		uni.setNavigationBarTitle({
			title: title
		})
	},

	methods: {
		/**
		 * 视频加载出错
		 */
		onVideoError(e) {
			console.error('视频加载失败:', e)
			uni.showToast({
				title: '视频加载失败',
				icon: 'none',
				duration: 2000
			})
		},

		/**
		 * 视频开始播放
		 */
		onVideoPlay() {
			this.isPlaying = true
			console.log('视频开始播放')
		},

		/**
		 * 视频暂停
		 */
		onVideoPause() {
			this.isPlaying = false
			console.log('视频暂停')
		},

		/**
		 * 视频播放结束
		 */
		onVideoEnded() {
			this.isPlaying = false
			console.log('视频播放结束')

			uni.showModal({
				title: '播放完成',
				content: '是否返回上一页？',
				confirmText: '返回',
				cancelText: '重播',
				success: (res) => {
					if (res.confirm) {
						this.goBack()
					}
				}
			})
		},

		/**
		 * 返回上一页
		 */
		goBack() {
			uni.navigateBack()
		},

		/**
		 * 复制视频链接到剪贴板
		 */
		copyVideoLink() {
			uni.setClipboardData({
				data: this.videoUrl,
				success: function() {
					uni.showToast({
						title: '链接已复制',
						icon: 'success'
					})
				}
			})
		},

	}
}
</script>

<style src="../media-detail.css"></style>
