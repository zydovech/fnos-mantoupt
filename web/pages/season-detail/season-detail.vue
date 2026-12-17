<template>
	<view class="media-view season-detail-container">
		<view v-if="loading" class="loading-container">
			<text class="loading-text">正在加载…</text>
		</view>
		<view v-if="error && !loading" class="error-container">
			<text class="error-text">{{ error }}</text>
			<button class="retry-btn" @tap="loadSeasonDetail">重试</button>
		</view>
		<view v-if="seasonDetail && !loading" class="season-content">
			<view class="season-info-card">
				<view class="season-poster-container" v-if="seasonDetail.poster">
					<img class="season-poster" :src="seasonDetail.poster" alt="" decoding="async" @error.once="$event.target.src = '/app/mantoupt/static/placeholder.svg'" />
				</view>
				<view class="season-info">
				<text v-if="seriesTitle" class="season-air-date">{{ seriesTitle }}</text>
					<text class="season-name">{{ seasonDetail.name }}</text>
					<text class="season-meta" v-if="seasonDetail.seasonNumber === 0">
						特别篇 · 共 {{ seasonDetail.episodeCount }} 集
					</text>
					<text class="season-meta" v-else>
						第 {{ seasonDetail.seasonNumber }} 季 · 共 {{ seasonDetail.episodeCount }} 集
					</text>
					<text class="season-air-date" v-if="seasonDetail.airDate">首播 {{ seasonDetail.airDate }}</text>
					<text class="season-rating" v-if="seasonDetail.rating">评分 {{ seasonDetail.rating }}</text>
					<text class="season-overview" v-if="seasonDetail.overview">{{ seasonDetail.overview }}</text>
				</view>
			</view>
			<view class="episodes-section" v-if="seasonDetail && seasonDetail.episodes.length > 0">
				<text class="section-title">剧集列表</text>
				<view class="episode-stats">
					<view class="stat-item">
						<text class="stat-number">{{ airedEpisodesCount }}</text>
						<text class="stat-label">已播出</text>
					</view>
					<view class="stat-item">
						<text class="stat-number">{{ upcomingEpisodesCount }}</text>
						<text class="stat-label">待播出</text>
					</view>
					<view class="stat-item" v-if="nextEpisodeDays > 0">
						<text class="stat-number">{{ nextEpisodeDays }}</text>
						<text class="stat-label">天后播出</text>
					</view>
				</view>
				<view class="episodes-list">
					<view
						v-for="episode in seasonDetail.episodes"
						:key="episode.id"
						class="episode-card episode-clickable"
						:class="getEpisodeCardClass(episode)"
						@tap="onEpisodeTap(episode)"
					>
						<view class="episode-still-container" v-if="episode.stillPath">
							<img class="episode-still" :src="episode.stillPath" alt="" decoding="async" loading="lazy" @error.once="$event.target.src = '/app/mantoupt/static/placeholder.svg'" />
							<view class="episode-number-badge">
								<text class="episode-number-text">E{{ episode.episodeNumber }}</text>
							</view>
							<view class="episode-status-badge" :class="getStatusBadgeClass(episode)">
								<text class="status-text">{{ getEpisodeStatusText(episode) }}</text>
							</view>
						</view>
						<view class="episode-info">
							<view class="episode-header">
								<text class="episode-title">{{ episode.name }}</text>
								<text class="episode-meta">第 {{ episode.episodeNumber }} 集</text>
							</view>
							<view class="episode-details">
								<text class="episode-air-date" v-if="episode.airDate">
									{{ episode.airDate }}
								</text>
								<text class="episode-runtime" v-if="episode.runtime > 0">
									{{ episode.runtime }}分钟
								</text>
								<text class="episode-rating" v-if="episode.rating">
									评分 {{ episode.rating }}
								</text>
							</view>
							<text class="episode-overview" v-if="episode.overview">
								{{ episode.overview }}
							</text>
						</view>
					</view>
				</view>
			</view>
		</view>
	</view>
</template>

<script>
/**
 * @page SeasonDetailPage
 * @description 电视剧季度详情页 - 展示某一季的所有剧集信息
 *
 * 功能特性：
 * 1. 季度信息：名称、编号、首播日期、评分、简介
 * 2. 季度海报：展示该季的专属海报
 * 3. 剧集列表：该季所有剧集的详细信息
 * 4. 剧集信息：每集的名称、编号、播出日期、时长、评分、简介
 * 5. 剧集剧照：每集的场景截图
 *
 * 页面来源：
 * - 从影视详情页点击季度卡片跳转而来
 * - 携带seriesId（电视剧ID）和season（季度编号）参数
 *
 * @author 系统自动生成
 * @version 1.0.0
 */
import { TMDBAPI } from '../../utils/api.js'

export default {
	name: 'SeasonDetailPage',

	data() {
		return {
			// ============ 页面参数 ============
			seriesId: null,           // 电视剧ID（TMDB ID）
			seasonNumber: null,       // 季度编号（1、2、3...）
			seriesTitle: '',          // 电视剧标题（用于页面标题）

			// ============ 页面数据 ============
			seasonDetail: null,       // 季度详情数据对象

			// ============ 页面状态 ============
			loading: false,           // 是否正在加载
			error: ''                 // 错误信息
		}
	},

	/**
	 * 计算属性：时间轴相关数据
	 */
	computed: {
		/**
		 * 时间轴剧集列表（按播出日期排序）
		 */
		timelineEpisodes() {
			if (!this.seasonDetail || !this.seasonDetail.episodes) return []

			// 按剧集编号排序
			return this.seasonDetail.episodes.slice().sort(function(a, b) {
				return a.episodeNumber - b.episodeNumber
			})
		},

		/**
		 * 已播出的剧集数量
		 */
		airedEpisodesCount() {
			if (!this.timelineEpisodes) return 0

			var today = this.getTodayDate()
			return this.timelineEpisodes.filter(function(episode) {
				return episode.airDate && episode.airDate < today
			}).length
		},

		/**
		 * 待播出的剧集数量
		 */
		upcomingEpisodesCount() {
			if (!this.timelineEpisodes) return 0

			var today = this.getTodayDate()
			return this.timelineEpisodes.filter(function(episode) {
				return !episode.airDate || episode.airDate >= today
			}).length
		},

		/**
		 * 距离下次播出的天数
		 */
		nextEpisodeDays() {
			if (!this.timelineEpisodes) return 0

			var today = new Date()
			var nextEpisode = this.timelineEpisodes.find(function(episode) {
				return episode.airDate && episode.airDate > today.toISOString().split('T')[0]
			})

			if (!nextEpisode) return 0

			var nextDate = new Date(nextEpisode.airDate)
			var diffTime = nextDate.getTime() - today.getTime()
			var diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

			return diffDays > 0 ? diffDays : 0
		}
	},

	/**
	 * 生命周期钩子：页面加载时执行
	 * 从URL参数获取电视剧ID和季度编号，然后加载季度详情数据
	 *
	 * @param {Object} options - URL参数对象
	 * @param {String} options.seriesId - 电视剧ID
	 * @param {String} options.season - 季度编号
	 * @param {String} options.title - 电视剧标题（可选）
	 */
	onLoad(options) {
		this.seriesId = parseInt(options.seriesId)
		this.seasonNumber = parseInt(options.season)
		this.seriesTitle = options.title || ''

		// 设置页面标题
		// 特别篇（season 0）显示为"特别篇"
		var seasonText = this.seasonNumber === 0 ? '特别篇' : '第' + this.seasonNumber + '季'
		uni.setNavigationBarTitle({
			title: this.seriesTitle ? this.seriesTitle + ' - ' + seasonText : '季度详情'
		})

		// 验证参数有效性
		// 注意：seasonNumber可以是0（特别篇），所以要用 >= 0 判断
		if (!isNaN(this.seriesId) && this.seriesId > 0 &&
		    !isNaN(this.seasonNumber) && this.seasonNumber >= 0) {
			this.loadSeasonDetail()
		} else {
			this.error = '无效的参数'
			console.error('参数验证失败:', {
				seriesId: this.seriesId,
				seasonNumber: this.seasonNumber
			})
		}
	},

	methods: {
		/**
		 * 【核心方法】加载季度详情数据
		 *
		 * @description
		 * 调用TMDB API获取指定季度的详细信息
		 * - 获取季度基本信息
		 * - 获取该季所有剧集列表
		 * - 转换数据为页面展示格式
		 *
		 * @async
		 */
		async loadSeasonDetail() {
			// 验证参数：seriesId必须有效，seasonNumber可以是0（特别篇）
			if (!this.seriesId || isNaN(this.seasonNumber) || this.seasonNumber < 0) return

			this.loading = true
			this.error = ''

			try {
				// 调用TMDB API获取季度详情
				var response = await TMDBAPI.getSeasonDetails(this.seriesId, this.seasonNumber)

				if (response) {
					// 转换数据为展示格式
					this.seasonDetail = this.transformSeasonDetail(response)
				} else {
					this.error = '获取季度详情失败'
					this.seasonDetail = null
				}
			} catch (error) {
				console.error('加载季度详情失败:', error)
				this.error = '网络请求失败，请重试'
				this.seasonDetail = null
			} finally {
				this.loading = false
			}
		},

		/**
		 * 转换季度详情数据为页面展示格式
		 *
		 * @param {Object} data - TMDB API返回的季度详情数据
		 * @returns {Object} 转换后的季度详情对象
		 *
		 * @description
		 * 数据转换包括：
		 * 1. 季度基本信息：名称、编号、首播日期、简介、海报
		 * 2. 剧集列表：转换episodes数组
		 * 3. 每集信息：名称、编号、日期、时长、评分、简介、剧照
		 *
		 * @example
		 * const detail = this.transformSeasonDetail(apiResponse)
		 */
		transformSeasonDetail(data) {
			// ========== 提取季度基本信息 ==========
			var seasonInfo = {
				id: data.id,
				name: data.name || '未知季度',
				seasonNumber: data.season_number || 0,
				airDate: data.air_date || '',
				overview: data.overview || '',
				poster: data.poster_path ?
					'https://image.tmdb.org/t/p/w500' + data.poster_path :
					'/app/mantoupt/static/placeholder.svg',
				rating: data.vote_average ? data.vote_average.toFixed(1) : '',
				episodeCount: data.episodes ? data.episodes.length : 0
			}

			// ========== 转换剧集列表 ==========
			var episodes = []
			if (data.episodes && Array.isArray(data.episodes)) {
				episodes = data.episodes.map(function(ep) {
					return {
						id: ep.id,
						episodeNumber: ep.episode_number || 0,
						seasonNumber: ep.season_number || 0,
						name: ep.name || '未知',
						airDate: ep.air_date || '',
						runtime: ep.runtime || 0,
						overview: ep.overview || '暂无简介',
						stillPath: ep.still_path ?
							'https://image.tmdb.org/t/p/w500' + ep.still_path : '',
						rating: ep.vote_average ? ep.vote_average.toFixed(1) : ''
					}
				})
			}

			// ========== 返回完整的季度详情对象 ==========
			return {
				...seasonInfo,
				episodes: episodes
			}
		},

		/**
		 * 点击剧集卡片时跳转到剧集详情页
		 *
		 * @param {Object} episode - 剧集对象
		 * @param {Number} episode.episodeNumber - 剧集编号
		 * @param {Number} episode.seasonNumber - 季度编号
		 * @param {String} episode.name - 剧集名称
		 *
		 * @description
		 * 跳转到剧集详情页查看该集的完整信息
		 * - 传递电视剧ID（seriesId）
		 * - 传递季度编号（season）
		 * - 传递剧集编号（episode）
		 * - 传递电视剧标题（title）
		 */
		onEpisodeTap(episode) {
			uni.navigateTo({
				url: `/pages/episode-detail/episode-detail?seriesId=${this.seriesId}&season=${episode.seasonNumber}&episode=${episode.episodeNumber}&title=${encodeURIComponent(this.seriesTitle)}`
			})
		},


		/**
		 * ========== 时间轴相关方法 ==========
		 */

		/**
		 * 获取今天的日期（YYYY-MM-DD格式）
		 *
		 * @returns {String} 今天的日期，例如：2024-01-15
		 * @example
		 * getTodayDate() // 返回: "2024-01-15"
		 */
		getTodayDate() {
			var today = new Date()
			var year = today.getFullYear()
			var month = String(today.getMonth() + 1).padStart(2, '0')
			var day = String(today.getDate()).padStart(2, '0')
			return year + '-' + month + '-' + day
		},

		/**
		 * 获取剧集状态文本
		 *
		 * @param {Object} episode - 剧集对象
		 * @returns {String} 状态文本
		 */
		getEpisodeStatusText(episode) {
			if (!episode.airDate) {
				return '待定'
			}

			var today = this.getTodayDate()
			var airDate = episode.airDate

			if (airDate < today) {
				return '已播出'
			} else if (airDate === today) {
				return '今天播出'
			} else {
				return '未播出'
			}
		},

		/**
		 * 获取时间轴项目样式类
		 *
		 * @param {Object} episode - 剧集对象
		 * @returns {String} CSS类名
		 */
		getTimelineItemClass(episode) {
			if (!episode.airDate) {
				return 'timeline-item-pending'
			}

			var today = this.getTodayDate()
			var airDate = episode.airDate

			if (airDate < today) {
				return 'timeline-item-aired'
			} else if (airDate === today) {
				return 'timeline-item-today'
			} else {
				return 'timeline-item-upcoming'
			}
		},

		/**
		 * 获取时间轴节点样式类
		 *
		 * @param {Object} episode - 剧集对象
		 * @returns {String} CSS类名
		 */
		getTimelineNodeClass(episode) {
			if (!episode.airDate) {
				return 'timeline-node-pending'
			}

			var today = this.getTodayDate()
			var airDate = episode.airDate

			if (airDate < today) {
				return 'timeline-node-aired'
			} else if (airDate === today) {
				return 'timeline-node-today'
			} else {
				return 'timeline-node-upcoming'
			}
		},

		/**
		 * 获取状态徽章样式类
		 *
		 * @param {Object} episode - 剧集对象
		 * @returns {String} CSS类名
		 */
		getStatusBadgeClass(episode) {
			if (!episode.airDate) {
				return 'status-badge-pending'
			}

			var today = this.getTodayDate()
			var airDate = episode.airDate

			if (airDate < today) {
				return 'status-badge-aired'
			} else if (airDate === today) {
				return 'status-badge-today'
			} else {
				return 'status-badge-upcoming'
			}
		},

		/**
		 * 获取剧集卡片样式类（用于边框颜色区分）
		 *
		 * @param {Object} episode - 剧集对象
		 * @returns {String} CSS类名
		 */
		getEpisodeCardClass(episode) {
			if (!episode.airDate) {
				return 'episode-card-pending'
			}

			var today = this.getTodayDate()
			var airDate = episode.airDate

			if (airDate < today) {
				return 'episode-card-aired'
			} else if (airDate === today) {
				return 'episode-card-today'
			} else {
				return 'episode-card-upcoming'
			}
		}
	}
}
</script>

<style src="../media-detail.css"></style>
