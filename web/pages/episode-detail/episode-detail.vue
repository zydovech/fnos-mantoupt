<template>
	<view class="media-view episode-detail-container">
		<view v-if="loading" class="loading-container">
			<text class="loading-text">正在加载…</text>
		</view>
		<view v-if="error && !loading" class="error-container">
			<text class="error-text">{{ error }}</text>
			<button class="retry-btn" @tap="loadEpisodeDetail">重试</button>
		</view>
		<view v-if="episodeDetail && !loading" class="episode-content">
			<view class="episode-still-large" v-if="episodeDetail.stillPath">
				<img class="still-image" :src="episodeDetail.stillPath" alt="" decoding="async" @error.once="$event.target.src = '/app/mantoupt/static/placeholder.svg'" />
				<view class="episode-badge">
					<text class="badge-text" v-if="episodeDetail.seasonNumber === 0">
						特别篇 E{{ episodeDetail.episodeNumber }}
					</text>
					<text class="badge-text" v-else>
						S{{ episodeDetail.seasonNumber }} E{{ episodeDetail.episodeNumber }}
					</text>
				</view>
			</view>
			<view class="episode-info-card">
				<text v-if="seriesTitle" class="season-air-date">{{ seriesTitle }}</text>
				<text class="episode-title">{{ episodeDetail.name }}</text>
				<view class="episode-meta">
					<text class="meta-item air-date" v-if="episodeDetail.airDate">
						{{ episodeDetail.airDate }}
					</text>
					<text class="meta-item runtime" v-if="episodeDetail.runtime > 0">
						{{ episodeDetail.runtime }}分钟
					</text>
					<text class="meta-item rating" v-if="episodeDetail.rating">
						评分 {{ episodeDetail.rating }}
					</text>
					<text class="meta-item vote-count" v-if="episodeDetail.voteCount > 0">
						{{ formatVoteCount(episodeDetail.voteCount) }}人评分
					</text>
				</view>
				<view class="episode-overview-section">
					<text class="section-title">剧情简介</text>
					<text class="episode-overview">{{ episodeDetail.overview || '暂无简介' }}</text>
				</view>
			</view>
			<view class="section guest-stars-section" v-if="episodeDetail.guestStars && episodeDetail.guestStars.length > 0">
				<text class="section-title">嘉宾演员</text>
				<scroll-view class="cast-scroll" scroll-x="true" show-scrollbar="false">
					<view class="cast-list">
						<view
							v-for="actor in episodeDetail.guestStars"
							:key="actor.id"
							class="cast-item cast-clickable"
							@tap="onActorTap(actor)"
						>
							<img class="actor-photo" :src="actor.photo" alt="" decoding="async" loading="lazy" @error.once="$event.target.src = '/app/mantoupt/static/placeholder.svg'" />
							<text class="actor-name">{{ actor.name }}</text>
							<text class="actor-character">{{ actor.character }}</text>
						</view>
					</view>
				</scroll-view>
			</view>
			<view class="section cast-section" v-if="episodeDetail.cast && episodeDetail.cast.length > 0">
				<text class="section-title">主演阵容</text>
				<scroll-view class="cast-scroll" scroll-x="true" show-scrollbar="false">
					<view class="cast-list">
						<view
							v-for="actor in episodeDetail.cast"
							:key="actor.id"
							class="cast-item cast-clickable"
							@tap="onActorTap(actor)"
						>
							<img class="actor-photo" :src="actor.photo" alt="" decoding="async" loading="lazy" @error.once="$event.target.src = '/app/mantoupt/static/placeholder.svg'" />
							<text class="actor-name">{{ actor.name }}</text>
							<text class="actor-character">{{ actor.character }}</text>
						</view>
					</view>
				</scroll-view>
			</view>
			<view class="section production-section" v-if="hasProductionInfo">
				<text class="section-title">制作信息</text>
				<view class="production-info">
					<view class="info-item" v-if="episodeDetail.director">
						<text class="info-label">导演</text>
						<text class="info-value">{{ episodeDetail.director }}</text>
					</view>
					<view class="info-item" v-if="episodeDetail.writer">
						<text class="info-label">编剧</text>
						<text class="info-value">{{ episodeDetail.writer }}</text>
					</view>
				</view>
			</view>
			<view class="section images-section" v-if="episodeDetail.stills && episodeDetail.stills.length > 0">
				<text class="section-title">剧照图集</text>
				<text class="section-subtitle">共 {{ episodeDetail.stills.length }} 张</text>
				<scroll-view class="images-scroll" scroll-x="true" show-scrollbar="false">
					<view class="images-list">
						<view
							v-for="(image, index) in episodeDetail.stills"
							:key="index"
							class="image-item"
							@tap="previewImage(index)"
						>
							<img class="still-thumbnail" :src="image" alt="" decoding="async" loading="lazy" @error.once="$event.target.src = '/app/mantoupt/static/placeholder.svg'" />
						</view>
					</view>
				</scroll-view>
			</view>
		</view>
	</view>
</template>

<script>
/**
 * @page EpisodeDetailPage
 * @description 剧集详情页 - 展示电视剧单个剧集的详细信息
 *
 * 功能特性：
 * 1. 剧集剧照：高清场景截图（大图展示）
 * 2. 剧集信息：名称、编号、播出日期、时长、评分
 * 3. 剧情简介：完整的剧情简介（不截断）
 * 4. 嘉宾演员：该集的特邀演员（与整季主演区分）
 * 5. 主演阵容：该集的主要演员
 * 6. 制作信息：该集的导演、编剧
 * 7. 剧照图集：该集的所有剧照（横向滚动）
 *
 * 页面来源：
 * - 从季度详情页点击剧集卡片跳转而来
 * - 携带seriesId、season、episode、title参数
 *
 * 页面层级：
 * - 一级：影视详情页（movie-detail）
 * - 二级：季度详情页（season-detail）
 * - 三级：剧集详情页（episode-detail）← 当前页面
 *
 * @author 系统自动生成
 * @version 1.0.0
 */
import { TMDBAPI } from '../../utils/api.js'

export default {
	name: 'EpisodeDetailPage',

	data() {
		return {
			// ============ 页面参数 ============
			seriesId: null,           // 电视剧ID
			seasonNumber: null,       // 季度编号
			episodeNumber: null,      // 剧集编号
			seriesTitle: '',          // 电视剧标题（用于页面标题）

			// ============ 页面数据 ============
			episodeDetail: null,      // 剧集详情数据对象

			// ============ 页面状态 ============
			loading: false,           // 是否正在加载
			error: ''                 // 错误信息
		}
	},

	computed: {
		/**
		 * 计算属性：是否有制作信息
		 * 检查是否有导演或编剧信息
		 *
		 * @returns {Boolean} true-有制作信息，false-无
		 */
		hasProductionInfo() {
			return this.episodeDetail && (this.episodeDetail.director || this.episodeDetail.writer)
		}
	},

	/**
	 * 生命周期钩子：页面加载时执行
	 * 从URL参数获取电视剧ID、季度编号、剧集编号，然后加载剧集详情
	 *
	 * @param {Object} options - URL参数对象
	 * @param {String} options.seriesId - 电视剧ID
	 * @param {String} options.season - 季度编号
	 * @param {String} options.episode - 剧集编号
	 * @param {String} options.title - 电视剧标题（可选）
	 */
	onLoad(options) {
		this.seriesId = parseInt(options.seriesId)
		this.seasonNumber = parseInt(options.season)
		this.episodeNumber = parseInt(options.episode)
		this.seriesTitle = options.title || ''

		// 设置页面标题
		// 特别篇显示为"特别篇"而不是"S0"
		var seasonText = this.seasonNumber === 0 ? '特别篇' : 'S' + this.seasonNumber
		var title = this.seriesTitle ?
			this.seriesTitle + ' - ' + seasonText + 'E' + this.episodeNumber :
			'剧集详情'
		uni.setNavigationBarTitle({
			title: title
		})

		// 验证参数有效性
		// 注意：seasonNumber可以是0（特别篇），所以要用 >= 0 判断
		if (!isNaN(this.seriesId) && this.seriesId > 0 &&
		    !isNaN(this.seasonNumber) && this.seasonNumber >= 0 &&
		    !isNaN(this.episodeNumber) && this.episodeNumber > 0) {
			this.loadEpisodeDetail()
		} else {
			this.error = '无效的参数'
			console.error('参数验证失败:', {
				seriesId: this.seriesId,
				seasonNumber: this.seasonNumber,
				episodeNumber: this.episodeNumber
			})
		}
	},

	methods: {
		/**
		 * 【核心方法】加载剧集详情数据
		 *
		 * @description
		 * 调用TMDB API获取指定剧集的详细信息
		 * - 获取剧集基本信息
		 * - 获取演员信息（主演+嘉宾）
		 * - 获取制作信息（导演、编剧）
		 * - 获取剧照图集
		 * - 转换数据为页面展示格式
		 *
		 * @async
		 */
		async loadEpisodeDetail() {
			// 验证参数：seriesId和episodeNumber必须有效，seasonNumber可以是0（特别篇）
			if (!this.seriesId || isNaN(this.seasonNumber) || this.seasonNumber < 0 || !this.episodeNumber) return

			this.loading = true
			this.error = ''

			try {
				// 调用TMDB API获取剧集详情
				var response = await TMDBAPI.getEpisodeDetails(
					this.seriesId,
					this.seasonNumber,
					this.episodeNumber
				)

				if (response) {
					// 转换数据为展示格式
					this.episodeDetail = this.transformEpisodeDetail(response)
				} else {
					this.error = '获取剧集详情失败'
					this.episodeDetail = null
				}
			} catch (error) {
				console.error('加载剧集详情失败:', error)
				this.error = '网络请求失败，请重试'
				this.episodeDetail = null
			} finally {
				this.loading = false
			}
		},

		/**
		 * 转换剧集详情数据为页面展示格式
		 *
		 * @param {Object} data - TMDB API返回的剧集详情数据
		 * @returns {Object} 转换后的剧集详情对象
		 *
		 * @description
		 * 数据转换包括：
		 * 1. 剧集基本信息：名称、编号、日期、时长、评分
		 * 2. 剧集简介：完整的剧情简介
		 * 3. 剧集剧照：高清场景截图
		 * 4. 嘉宾演员：该集的特邀演员（guest_stars）
		 * 5. 主演阵容：该集的主要演员（cast）
		 * 6. 制作信息：导演、编剧
		 * 7. 剧照图集：该集的所有剧照
		 *
		 * @example
		 * const detail = this.transformEpisodeDetail(apiResponse)
		 */
		transformEpisodeDetail(data) {
			// ========== 提取基本信息 ==========
			var episodeInfo = {
				id: data.id,
				name: data.name || '未知剧集',
				episodeNumber: data.episode_number || 0,
				seasonNumber: data.season_number || 0,
				airDate: data.air_date || '',
				runtime: data.runtime || 0,
				rating: data.vote_average ? data.vote_average.toFixed(1) : '',
				voteCount: data.vote_count || 0,
				overview: data.overview || '暂无简介',
				stillPath: data.still_path ?
					'https://image.tmdb.org/t/p/original' + data.still_path :
					''
			}

			// ========== 提取嘉宾演员（guest_stars）- 该集特有 ==========
			var guestStars = []
			if (data.credits && data.credits.guest_stars && data.credits.guest_stars.length > 0) {
				guestStars = data.credits.guest_stars.slice(0, 10).map(function(actor) {
					return {
						id: actor.id,
						name: actor.name,
						character: actor.character || '',
						photo: actor.profile_path ?
							'https://image.tmdb.org/t/p/w185' + actor.profile_path :
							'/app/mantoupt/static/placeholder.svg'
					}
				})
			}

			// ========== 提取主演阵容（cast） ==========
			var cast = []
			if (data.credits && data.credits.cast && data.credits.cast.length > 0) {
				cast = data.credits.cast.slice(0, 10).map(function(actor) {
					return {
						id: actor.id,
						name: actor.name,
						character: actor.character || '',
						photo: actor.profile_path ?
							'https://image.tmdb.org/t/p/w185' + actor.profile_path :
							'/app/mantoupt/static/placeholder.svg'
					}
				})
			}

			// ========== 提取制作信息 ==========
			var director = ''
			var writer = ''
			if (data.credits && data.credits.crew) {
				// 查找导演
				var directorObj = data.credits.crew.find(function(person) {
					return person.job === 'Director'
				})
				if (directorObj) {
					director = directorObj.name
				}

				// 查找编剧
				var writers = data.credits.crew.filter(function(person) {
					return person.job === 'Writer' || person.job === 'Screenplay'
				})
				if (writers.length > 0) {
					writer = writers.map(function(w) { return w.name }).join(', ')
				}
			}

			// ========== 提取剧照图集 ==========
			var stills = []
			if (data.images && data.images.stills && data.images.stills.length > 0) {
				stills = data.images.stills.slice(0, 10).map(function(image) {
					return 'https://image.tmdb.org/t/p/w500' + image.file_path
				})
			}

			// ========== 返回完整的剧集详情对象 ==========
			return {
				...episodeInfo,
				guestStars: guestStars,   // 嘉宾演员
				cast: cast,               // 主演
				director: director,       // 导演
				writer: writer,           // 编剧
				stills: stills            // 剧照图集
			}
		},

		/**
		 * 格式化投票数量（评分人数）
		 * 将数字转换为K/M单位格式
		 *
		 * @param {Number} count - 投票数量
		 * @returns {String} 格式化后的字符串
		 *
		 * @example
		 * formatVoteCount(1234567)  // "1.2M"
		 * formatVoteCount(12345)    // "12.3K"
		 * formatVoteCount(123)      // "123"
		 */
		formatVoteCount(count) {
			if (!count || count === 0) return '0'

			if (count >= 1000000) {
				return (count / 1000000).toFixed(1) + 'M'
			} else if (count >= 1000) {
				return (count / 1000).toFixed(1) + 'K'
			} else {
				return count.toString()
			}
		},

		/**
		 * 点击演员头像时跳转到演员详情页
		 *
		 * @param {Object} actor - 演员对象
		 * @param {Number} actor.id - 演员ID
		 * @param {String} actor.name - 演员姓名
		 *
		 * @description
		 * 跳转到演员详情页查看演员的详细信息和作品列表
		 * - 传递演员ID（id）
		 * - 传递演员姓名（name）用于页面标题
		 */
		onActorTap(actor) {
			uni.navigateTo({
				url: `/pages/person-detail/person-detail?id=${actor.id}&name=${encodeURIComponent(actor.name)}`
			})
		},

		/**
		 * 预览剧照图片（全屏查看）
		 *
		 * @param {Number} index - 点击的图片索引
		 *
		 * @description
		 * 使用uni.previewImage打开图片预览
		 * - 支持左右滑动切换
		 * - 支持缩放
		 * - 显示当前图片位置（x/总数）
		 */
		previewImage(index) {
			if (!this.episodeDetail.stills || this.episodeDetail.stills.length === 0) return

			uni.previewImage({
				urls: this.episodeDetail.stills,  // 所有图片URL数组
				current: this.episodeDetail.stills[index]  // 当前显示的图片
			})
		}
	}
}
</script>

<style src="../media-detail.css"></style>
