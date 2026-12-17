<template>
	<view class="media-view movie-detail-container">
		<view v-if="loading" class="loading">
			<text>正在加载…</text>
		</view>
		<view v-else-if="error" class="error">
			<text>{{ error }}</text>
			<button class="retry-btn" @tap="loadMovieDetail">重试</button>
		</view>
		<view v-else-if="movieDetail" class="movie-content">
			<view class="movie-header">
				<img v-if="movieDetail.backdrop" class="movie-backdrop" :src="movieDetail.backdrop" alt="" decoding="async" @error="$event.target.hidden = true" />
				<view class="movie-poster-container">
					<img class="movie-poster" :src="movieDetail.poster" alt="" decoding="async" @error.once="$event.target.src = '/app/mantoupt/static/placeholder.svg'" />
					<view class="rating-overlay" v-if="movieDetail.rating">
						<view class="rating-badge">
							<text class="rating-value">{{ movieDetail.rating }}</text>
						</view>
					</view>
				</view>
				<view class="movie-info">
					<text class="movie-title" @longpress="copyTitle(movieDetail.title)">{{ movieDetail.title }}</text>
					<text v-if="movieDetail.originalTitle && movieDetail.originalTitle !== movieDetail.title" class="movie-original">{{ movieDetail.originalTitle }}</text>
					<view class="date-info">
						<text class="date-label" v-if="movieDetail.firstAirDate">
							{{ contentType === 'tv' ? '首播' : '上映' }} {{ movieDetail.firstAirDate }}
						</text>
						<text class="date-label last-air" v-if="movieDetail.lastAirDate">
							最近播出 {{ movieDetail.lastAirDate }}
						</text>
					</view>
					<view class="item-genres" v-if="getGenreNamesForTags(movieDetail.genreIds).length > 0">
						<view
							class="genre-tag"
							:class="getGenreTagClass(genreName)"
							v-for="genreName in getGenreNamesForTags(movieDetail.genreIds)"
							:key="genreName"
						>{{ genreName }}</view>
					</view>
					<view class="item-stats" v-if="(movieDetail.voteCount > 0) || (movieDetail.popularity && parseFloat(movieDetail.popularity) > 0)">
						<view class="stat-item" v-if="movieDetail.voteCount > 0">
							<text class="stat-value">{{ formatVoteCount(movieDetail.voteCount) }}人评分</text>
						</view>
						<view class="stat-item" v-if="movieDetail.popularity && parseFloat(movieDetail.popularity) > 0">
							<text class="stat-value">热度 {{ movieDetail.popularity }}</text>
						</view>
					</view>
					<text class="movie-runtime" v-if="movieDetail.runtime">{{ movieDetail.runtime }}分钟</text>
				</view>
			</view>
			<view class="section">
				<text class="section-title">剧情简介</text>
				<text class="movie-description">{{ movieDetail.description || '暂无简介' }}</text>
			</view>
			<view class="section next-episode-card episode-clickable" v-if="contentType === 'tv' && movieDetail.nextEpisodeToAir" @tap="onEpisodeTap(movieDetail.nextEpisodeToAir)">
				<text class="section-title">下一集播出</text>
				<view class="episode-info">
					<view class="episode-header">
						<text class="episode-title">{{ movieDetail.nextEpisodeToAir.name }}</text>
						<text class="episode-number next-badge">S{{ movieDetail.nextEpisodeToAir.seasonNumber }} E{{ movieDetail.nextEpisodeToAir.episodeNumber }}</text>
					</view>
					<view class="episode-meta">
						<text class="episode-date next-date" v-if="movieDetail.nextEpisodeToAir.airDate">
							{{ movieDetail.nextEpisodeToAir.airDate }}
						</text>
						<text class="episode-runtime" v-if="movieDetail.nextEpisodeToAir.runtime > 0">
							{{ movieDetail.nextEpisodeToAir.runtime }}分钟
						</text>
					</view>
					<text class="episode-overview" v-if="movieDetail.nextEpisodeToAir.overview">
						{{ movieDetail.nextEpisodeToAir.overview }}
					</text>
				</view>
			</view>
			<view class="section episode-card episode-clickable" v-if="contentType === 'tv' && movieDetail.lastEpisodeToAir" @tap="onEpisodeTap(movieDetail.lastEpisodeToAir)">
				<text class="section-title">最近播出剧集</text>
				<view class="episode-info">
					<view class="episode-header">
						<text class="episode-title">{{ movieDetail.lastEpisodeToAir.name }}</text>
						<text class="episode-number">S{{ movieDetail.lastEpisodeToAir.seasonNumber }} E{{ movieDetail.lastEpisodeToAir.episodeNumber }}</text>
					</view>
					<view class="episode-meta">
						<text class="episode-date" v-if="movieDetail.lastEpisodeToAir.airDate">
							{{ movieDetail.lastEpisodeToAir.airDate }}
						</text>
						<text class="episode-runtime" v-if="movieDetail.lastEpisodeToAir.runtime > 0">
							{{ movieDetail.lastEpisodeToAir.runtime }}分钟
						</text>
					</view>
					<text class="episode-overview" v-if="movieDetail.lastEpisodeToAir.overview">
						{{ movieDetail.lastEpisodeToAir.overview }}
					</text>
				</view>
			</view>
			<view class="section seasons-card" v-if="contentType === 'tv' && movieDetail.seasons && movieDetail.seasons.length > 0">
				<text class="section-title">季度信息</text>
				<view class="seasons-list">
					<view
						v-for="season in movieDetail.seasons"
						:key="season.id"
						class="season-item season-clickable"
						@tap="onSeasonTap(season)"
					>
						<view class="season-poster" v-if="season.posterPath">
							<img
								class="season-poster-img"
								:src="'https://image.tmdb.org/t/p/w185' + season.posterPath" alt="" decoding="async" loading="lazy" @error.once="$event.target.src = '/app/mantoupt/static/placeholder.svg'" />
						</view>
						<view class="season-info">
							<text class="season-name">{{ season.name }}</text>
							<view class="season-meta">
								<text class="season-episode-count">共 {{ season.episodeCount }} 集</text>
								<text class="season-air-date" v-if="season.airDate">{{ season.airDate }}</text>
							</view>
							<text class="season-overview" v-if="season.overview">{{ season.overview }}</text>
						</view>
						<view class="season-arrow">
							<text class="arrow-icon">›</text>
						</view>
					</view>
				</view>
			</view>
			<view class="section" v-if="movieDetail.cast && movieDetail.cast.length > 0">
				<text class="section-title">演员阵容</text>
				<scroll-view class="cast-scroll" scroll-x="true" show-scrollbar="false">
					<view class="cast-list">
						<view
							v-for="actor in movieDetail.cast"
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
			<view class="section" v-if="movieDetail.productionInfo">
				<text class="section-title">制作信息</text>
				<view class="production-info">
					<view class="info-item" v-if="movieDetail.productionInfo.director">
						<text class="info-label">导演</text>
						<text class="info-value">{{ movieDetail.productionInfo.director }}</text>
					</view>
					<view class="info-item" v-if="movieDetail.productionInfo.writer">
						<text class="info-label">编剧</text>
						<text class="info-value">{{ movieDetail.productionInfo.writer }}</text>
					</view>
					<view class="info-item" v-if="movieDetail.productionInfo.producer">
						<text class="info-label">制片人</text>
						<text class="info-value">{{ movieDetail.productionInfo.producer }}</text>
					</view>
					<view class="info-item" v-if="movieDetail.productionInfo.genres">
						<text class="info-label">类型</text>
						<text class="info-value">{{ movieDetail.productionInfo.genres }}</text>
					</view>
				</view>
			</view>
			<view class="section videos-section" v-if="videos && videos.length > 0">
				<text class="section-title">预告片 & 花絮</text>
				<scroll-view class="videos-scroll" scroll-x="true" show-scrollbar="false">
					<view class="videos-list">
						<view
							v-for="video in videos"
							:key="video.id"
							class="video-item"
							@tap="onVideoTap(video)"
						>
							<view class="video-thumbnail-container">
								<img class="video-thumbnail" :src="video.thumbnail" alt="" decoding="async" loading="lazy" @error.once="$event.target.src = '/app/mantoupt/static/placeholder.svg'" />
								<view class="video-play-overlay">
									<view class="video-play-icon"></view>
								</view>
								<view class="video-type-badge" v-if="video.type">
									<text class="video-type-text">{{ video.type }}</text>
								</view>
							</view>
							<text class="video-title">{{ video.name }}</text>
						</view>
					</view>
				</scroll-view>
			</view>
			<view class="section similar-section" v-if="similar && similar.length > 0">
				<text class="section-title">相似内容</text>
				<scroll-view class="recommendations-scroll" scroll-x="true" show-scrollbar="false">
					<view class="recommendations-list">
						<view
							v-for="item in similar"
							:key="item.id"
							class="recommendation-item"
							@tap="onRecommendationTap(item)"
						>
							<view class="recommendation-poster-container">
								<img class="recommendation-poster" :src="item.poster" alt="" decoding="async" loading="lazy" @error.once="$event.target.src = '/app/mantoupt/static/placeholder.svg'" />
								<view class="recommendation-rating-overlay" v-if="item.rating">
									<view class="recommendation-rating-badge">
										<text class="recommendation-rating-value">{{ item.rating }}</text>
									</view>
								</view>
							</view>
							<text class="recommendation-title">{{ item.title }}</text>
						</view>
					</view>
				</scroll-view>
			</view>
			<view class="section recommendations-section" v-if="recommendations && recommendations.length > 0">
				<text class="section-title">相关推荐</text>
				<scroll-view class="recommendations-scroll" scroll-x="true" show-scrollbar="false">
					<view class="recommendations-list">
						<view
							v-for="item in recommendations"
							:key="item.id"
							class="recommendation-item"
							@tap="onRecommendationTap(item)"
						>
							<view class="recommendation-poster-container">
								<img class="recommendation-poster" :src="item.poster" alt="" decoding="async" loading="lazy" @error.once="$event.target.src = '/app/mantoupt/static/placeholder.svg'" />
								<view class="recommendation-rating-overlay" v-if="item.rating">
									<view class="recommendation-rating-badge">
										<text class="recommendation-rating-value">{{ item.rating }}</text>
									</view>
								</view>
							</view>
							<text class="recommendation-title">{{ item.title }}</text>
						</view>
					</view>
				</scroll-view>
			</view>
			<view class="section release-dates-section" v-if="contentType === 'movie' && releaseDates && releaseDates.length > 0">
				<text class="section-title">发行信息</text>
				<text class="section-subtitle">不同国家/地区的上映日期和分级</text>
				<view class="release-dates-container">
					<view
						v-for="release in releaseDates"
						:key="release.country"
						class="release-date-card"
					>
						<view class="release-header">
							<text class="release-country">{{ release.countryName }}</text>
							<text class="release-certification" :class="getCertificationClass(release.certification)">
								{{ release.certification }}
							</text>
						</view>
						<view class="release-info">
							<text class="release-date" v-if="release.releaseDate">{{ release.releaseDate }}</text>
							<text class="release-type">{{ getReleaseTypeName(release.releaseType) }}</text>
						</view>
					</view>
				</view>
			</view>
			<view class="section lists-section" v-if="movieLists && movieLists.length > 0">
				<text class="section-title">所属列表</text>
				<text class="section-subtitle">这部{{ contentType === 'tv' ? '电视剧' : '电影' }}被收录在以下列表中</text>
				<view class="lists-container">
					<view
						v-for="list in movieLists"
						:key="list.id"
						class="list-card"
						@tap="onListTap(list)"
					>
						<view class="list-header">
							<text class="list-name">{{ list.name }}</text>
							<view class="list-stats">
								<text class="list-stat">{{ list.itemCount }}部</text>
								<text class="list-stat" v-if="list.favoriteCount > 0">收藏 {{ list.favoriteCount }}</text>
							</view>
						</view>
						<text class="list-description" v-if="list.description">{{ list.description }}</text>
						<view class="list-footer">
							<text class="list-language">{{ list.language === 'zh' ? '中文' : list.language === 'en' ? '英文' : list.language.toUpperCase() }}</text>
							<text class="list-arrow">›</text>
						</view>
					</view>
				</view>
			</view>
		</view>
	</view>
</template>

<script>
/**
 * @page MovieDetailPage
 * @description 影视详情页 - 展示电影/电视剧/韩剧的详细信息
 *
 * 功能特性：
 * 1. 基本信息：标题、评分、简介、上映日期等
 * 2. 演员阵容：主演列表（横向滚动）
 * 3. 制作信息：导演、编剧、国家、语言等
 * 4. 电视剧专属：下一集播出、最近播出剧集、季度信息
 * 5. 推荐内容：相似内容、相关推荐（带评分）
 * 6. 搜索跳转：快速跳转到PT站搜索
 *
 * @author 系统自动生成
 * @version 1.0.0
 */
import { TMDBAPI } from '../../utils/api.js'
import { GenresManager } from '../../utils/genres.js'

export default {
	name: 'MovieDetailPage',

	data() {
		return {
			// ============ 页面参数 ============
			movieId: null,              // 影视ID（TMDB ID）
			contentType: 'movie',       // 内容类型：'movie'(电影) | 'tv'(电视剧/韩剧)

		// ============ 页面数据 ============
		movieDetail: null,          // 影视详情数据对象
		recommendations: [],        // 相关推荐列表
		similar: [],                // 相似内容列表
		videos: [],                 // 预告片/视频列表
		currentVideo: null,         // 当前播放的视频对象
		showVideoPlayer: false,     // 是否显示视频播放器
		movieLists: [],             // 电影所属的列表
		releaseDates: [],           // 发行信息（上映日期和分级）
		genres: [],                 // 类型列表（从API动态加载）

		// ============ 页面状态 ============
		loading: false,             // 是否正在加载
		error: ''                   // 错误信息
		}
	},

	/**
	 * 生命周期钩子：页面加载时执行
	 * 从URL参数获取影视ID和类型，然后加载详情数据
	 *
	 * @param {Object} options - URL参数对象
	 * @param {String} options.id - 影视ID
	 * @param {String} options.type - 内容类型（movie/tv）
	 */
	onLoad(options) {
		this.movieId = options.id
		this.contentType = options.type || 'movie'

		// 加载类型列表
		this.loadGenres()

		// 验证ID有效性
		if (this.movieId && !isNaN(parseInt(this.movieId))) {
			this.loadMovieDetail()
		} else {
			this.error = '无效的影视ID'
		}
	},

	methods: {
		/**
		 * 加载类型列表（使用全局管理器）
		 */
		async loadGenres() {
			try {
				this.genres = await GenresManager.getAllGenres()
			} catch (error) {
				console.error('详情页加载类型列表失败:', error)
				this.genres = []
			}
		},

		/**
		 * 复制影视标题到剪贴板
		 * 用于在其他平台搜索该影视作品
		 *
		 * @param {String} title - 要复制的标题
		 */
		copyTitle(title) {
			// 使用uni.setClipboardData复制到剪贴板
			uni.setClipboardData({
				data: title,
				success: () => {
					uni.showToast({
						title: '标题已复制',
						icon: 'success',
						duration: 1500
					});
				},
				fail: () => {
					uni.showToast({
						title: '复制失败',
						icon: 'none',
						duration: 1500
					});
				}
			});
		},

		/**
		 * 【核心方法】加载影视详情数据
		 * 根据内容类型（电影/电视剧）调用不同的TMDB API
		 * 并行加载详情和推荐数据，提高加载速度
		 *
		 * @description
		 * 加载流程：
		 * 1. 根据contentType决定调用电影或电视剧API
		 * 2. 并行请求详情数据和推荐数据（Promise.all）
		 * 3. 转换API数据为页面展示格式
		 * 4. 提取相似内容和推荐内容
		 * 5. 更新页面数据
		 *
		 * 数据处理：
		 * - 电影：使用 getMovieDetails() 和 getMovieRecommendations()
		 * - 电视剧：使用 getTVShowDetails() 和 getTVShowRecommendations()
		 * - 提取 credits（演员）、videos（视频）、similar（相似）、recommendations（推荐）
		 *
		 * @async
		 * @throws {Error} 网络请求失败时抛出错误
		 */
		async loadMovieDetail() {
			if (!this.movieId) return

			this.loading = true
			this.error = ''

			try {
				let detailResponse, recommendationsResponse, listsResponse, releaseDatesResponse

				// 根据内容类型调用不同的API
				// 使用Promise.all并行请求，提高加载速度
				if (this.contentType === 'tv') {
					// 电视剧/韩剧：获取电视剧详情 + 推荐 + 列表
					[detailResponse, recommendationsResponse, listsResponse] = await Promise.all([
						TMDBAPI.getTVShowDetails(this.movieId),
						TMDBAPI.getTVShowRecommendations(this.movieId),
						TMDBAPI.getTVLists(this.movieId)
					])
				} else {
					// 电影：获取电影详情 + 推荐 + 列表 + 发行信息
					[detailResponse, recommendationsResponse, listsResponse, releaseDatesResponse] = await Promise.all([
						TMDBAPI.getMovieDetails(this.movieId),
						TMDBAPI.getMovieRecommendations(this.movieId),
						TMDBAPI.getMovieLists(this.movieId),
						TMDBAPI.getMovieReleaseDates(this.movieId)
					])
				}

				if (detailResponse) {

				this.movieDetail = this.transformMovieDetail(detailResponse)

				// 处理similar数据（从详情响应中获取）
				if (detailResponse.similar && detailResponse.similar.results) {
					this.similar = this.transformRecommendations(detailResponse.similar.results)
				}

				// 处理videos数据（预告片/花絮）
				if (detailResponse.videos && detailResponse.videos.results) {
					this.videos = this.transformVideos(detailResponse.videos.results)
				}

				// 设置页面标题
					uni.setNavigationBarTitle({
						title: this.movieDetail.title || (this.contentType === 'tv' ? '电视剧详情' : '电影详情')
					})
				} else {
					this.error = '获取影视详情失败'
					this.movieDetail = null
				}

				if (recommendationsResponse && recommendationsResponse.results) {
					this.recommendations = this.transformRecommendations(recommendationsResponse.results)
				}

				// 处理列表数据
				if (listsResponse && listsResponse.results) {
					this.movieLists = this.transformLists(listsResponse.results)
				}

				// 处理发行信息数据（仅电影）
				if (releaseDatesResponse && releaseDatesResponse.results) {
					this.releaseDates = this.transformReleaseDates(releaseDatesResponse.results)
				}

			} catch (error) {
				console.error('加载电影详情失败:', error)
				this.error = '网络请求失败，请重试'
				this.movieDetail = null
			} finally {
				this.loading = false
			}
		},

		/**
		 * 转换影视详情数据为页面展示格式
		 * 将TMDB API返回的原始数据转换为统一的展示格式
		 *
		 * @param {Object} data - TMDB API返回的详情数据
		 * @returns {Object} 转换后的详情对象
		 *
		 * @description
		 * 数据转换包括：
		 * 1. 基本信息：标题、年份、评分、简介等
		 * 2. 日期信息：首播日期、最近播出日期（仅电视剧）
		 * 3. 剧集信息：下一集播出、最近播出剧集（仅电视剧）
		 * 4. 季度信息：所有季度列表（仅电视剧）
		 * 5. 演员信息：主演列表（前10位）
		 * 6. 制作信息：导演、编剧、国家、语言等
		 * 7. 图片URL：海报、背景图
		 *
		 * 电视剧专属数据：
		 * - next_episode_to_air：下一集播出信息
		 * - last_episode_to_air：最近播出剧集
		 * - seasons：季度列表
		 * - first_air_date / last_air_date：首播/最近播出日期
		 *
		 * @example
		 * const detail = this.transformMovieDetail(apiResponse)
		 * // detail = {
		 * //   title: "搏击俱乐部",
		 * //   year: "1999",
		 * //   rating: "8.4",
		 * //   cast: [...],
		 * //   ...
		 * // }
		 */
		transformMovieDetail(data) {
			// ========== 提取基本日期信息 ==========
			var releaseDate = data.release_date || data.first_air_date
			var year = releaseDate ? new Date(releaseDate).getFullYear() : ''

			// ========== 提取首播/上映日期 ==========
			var firstAirDate = ''
			if (this.contentType === 'tv') {
				// 电视剧：使用首播日期
				firstAirDate = data.first_air_date || ''
			} else {
				// 电影：使用上映日期
				firstAirDate = data.release_date || ''
			}

			// ========== 提取最近播出日期（仅电视剧） ==========
			var lastAirDate = ''
			if (this.contentType === 'tv' && data.last_air_date) {
				// 电视剧的最近播出日期（最新一集的播出日期）
				lastAirDate = data.last_air_date
			}

			// ========== 提取最近播出剧集信息（仅电视剧） ==========
			var lastEpisodeToAir = null
			if (this.contentType === 'tv' && data.last_episode_to_air) {
				var episode = data.last_episode_to_air
				lastEpisodeToAir = {
					name: episode.name || '未知',                    // 剧集名称
					episodeNumber: episode.episode_number || 0,     // 集数
					seasonNumber: episode.season_number || 0,       // 季数
					airDate: episode.air_date || '',                // 播出日期
					overview: episode.overview || '暂无简介',       // 剧集简介
					runtime: episode.runtime || 0,                  // 时长（分钟）
					stillPath: episode.still_path || ''             // 剧照路径
				}
			}

			// ========== 提取下一集播出信息（仅电视剧） ==========
			var nextEpisodeToAir = null
			if (this.contentType === 'tv' && data.next_episode_to_air) {
				var nextEp = data.next_episode_to_air
				nextEpisodeToAir = {
					name: nextEp.name || '未知',                    // 剧集名称
					episodeNumber: nextEp.episode_number || 0,     // 集数
					seasonNumber: nextEp.season_number || 0,       // 季数
					airDate: nextEp.air_date || '',                // 预计播出日期
					overview: nextEp.overview || '暂无简介',       // 剧集简介
					runtime: nextEp.runtime || 0,                  // 预计时长（分钟）
					stillPath: nextEp.still_path || ''             // 剧照路径
				}
			}

			// ========== 提取季度信息（仅电视剧） ==========
			var seasons = []
			if (this.contentType === 'tv' && data.seasons && data.seasons.length > 0) {
				seasons = data.seasons.map(function(season) {
					return {
						id: season.id,                              // 季度ID
						name: season.name || '未知',                 // 季度名称（如"第一季"）
						seasonNumber: season.season_number || 0,    // 季度编号
						episodeCount: season.episode_count || 0,    // 该季集数
						airDate: season.air_date || '',             // 该季首播日期
						overview: season.overview || '',            // 季度简介
						posterPath: season.poster_path || ''        // 季度海报
					}
				})

				// 按季数降序排序，最新季（季数最大的）显示在最前面
				seasons.sort(function(a, b) {
					return b.seasonNumber - a.seasonNumber
				})
			}

			// ========== 返回转换后的详情对象 ==========
			return {
				// 基本信息
				id: data.id,                                        // TMDB ID
				title: data.title || data.name || '未知标题',        // 标题（电影用title，电视剧用name）
				originalTitle: data.original_title || data.original_name,
				year: year || '',                                   // 年份

				// 日期信息
				firstAirDate: firstAirDate,                         // 首播/上映日期
				lastAirDate: lastAirDate,                           // 最近播出日期（仅电视剧）

				// 剧集信息（仅电视剧）
				lastEpisodeToAir: lastEpisodeToAir,                 // 最近播出剧集
				nextEpisodeToAir: nextEpisodeToAir,                 // 下一集播出
				seasons: seasons,                                   // 季度列表

				// 评分和热度
				rating: data.vote_average ? data.vote_average.toFixed(1) : '',  // 评分（保留1位小数）
				voteCount: data.vote_count || 0,                    // 评分人数
				popularity: data.popularity ? data.popularity.toFixed(1) : '0.0',  // 热度值

				// 类别和时长
				genreIds: data.genres ? data.genres.map(genre => genre.id) : [],  // 类别ID列表
				runtime: data.runtime || data.episode_run_time?.[0] || '',        // 时长（电影）或单集时长（电视剧）

				// 简介
				description: data.overview || '',                   // 剧情简介

				// 图片URL
				poster: data.poster_path ?                          // 海报图片
					`https://image.tmdb.org/t/p/w500${data.poster_path}` :
					'/app/mantoupt/static/placeholder.svg',
				backdrop: data.backdrop_path ?                      // 背景图片
					`https://image.tmdb.org/t/p/w1280${data.backdrop_path}` : '',

				// 演员阵容
				cast: this.transformCast(data.credits?.cast || []),  // 演员列表（前10位）
				productionInfo: {
					director: this.getDirector(data.credits?.crew || []),
					writer: this.getWriter(data.credits?.crew || []),
					producer: this.getProducer(data.credits?.crew || []),
					genres: this.getGenreNames(data.genres || [])
				},
				isFavorite: this.checkIsFavorite(data.id)
			}
		},

		/**
		 * 转换演员信息为展示格式
		 * 提取演员的基本信息和角色名称
		 *
		 * @param {Array} cast - TMDB返回的演员数组
		 * @returns {Array} 转换后的演员列表（最多10位）
		 *
		 * @description
		 * 提取演员的ID、姓名、角色、头像
		 * 只取前10位主要演员，优化页面性能
		 *
		 * @example
		 * const actors = this.transformCast(credits.cast)
		 * // [{id: 287, name: "Brad Pitt", character: "Tyler Durden", photo: "..."}]
		 */
		transformCast(cast) {
			return cast.slice(0, 10).map(actor => ({
				id: actor.id,                                       // 演员ID
				name: actor.name,                                   // 演员姓名
				character: actor.character,                         // 角色名称
				photo: actor.profile_path ?                         // 演员头像（w185尺寸）
					`https://image.tmdb.org/t/p/w185${actor.profile_path}` :
					'/app/mantoupt/static/placeholder.svg'
			}))
		},

		/**
		 * 转换推荐/相似内容为展示格式
		 * 提取推荐影视的基本信息
		 *
		 * @param {Array} data - TMDB返回的推荐/相似内容数组
		 * @returns {Array} 转换后的推荐列表（最多10个）
		 *
		 * @description
		 * 提取ID、标题、评分、海报
		 * 用于"相似内容"和"相关推荐"横向滚动列表
		 *
		 * @example
		 * const recommendations = this.transformRecommendations(apiData)
		 * // [{id: 600, title: "低俗小说", rating: "8.5", poster: "..."}]
		 */
		transformRecommendations(data) {
			return data.slice(0, 10).map(item => ({
				id: item.id,                                        // 影视ID
				title: item.title || item.name || '未知标题',       // 标题
				rating: item.vote_average ? item.vote_average.toFixed(1) : '',  // 评分
				poster: item.poster_path ?                          // 海报（w342尺寸）
					`https://image.tmdb.org/t/p/w342${item.poster_path}` :
					'/app/mantoupt/static/placeholder.svg'
		}))
	},

	/**
	 * 转换视频数据为页面展示格式
	 *
	 * @param {Array} data - TMDB API返回的videos.results数组
	 * @returns {Array} 转换后的视频对象数组
	 *
	 * @description
	 * 提取视频的key、name、type、site等信息
	 * 主要用于YouTube视频预告片
	 * 优先展示Trailer类型的视频
	 *
	 * @example
	 * const videos = this.transformVideos(apiData.videos.results)
	 * // [{id: "abc123", name: "Official Trailer", type: "Trailer", site: "YouTube", key: "dQw4w9WgXcQ"}]
	 */
	transformVideos(data) {
		// 过滤出YouTube视频，并优先展示预告片（Trailer）
		var youtubeVideos = data.filter(function(item) {
			return item.site === 'YouTube'
		})

		// 按类型排序：Trailer > Teaser > Clip > 其他
		var sortedVideos = youtubeVideos.sort(function(a, b) {
			var typeOrder = {
				'Trailer': 1,
				'Teaser': 2,
				'Clip': 3
			}
			var orderA = typeOrder[a.type] || 999
			var orderB = typeOrder[b.type] || 999
			return orderA - orderB
		})

		// 最多返回10个视频
		return sortedVideos.slice(0, 10).map(function(item) {
			return {
				id: item.id,
				name: item.name || '未知标题',
				type: item.type || '',
				site: item.site || 'YouTube',
				key: item.key || '',  // YouTube视频ID
				// YouTube缩略图URL
				thumbnail: 'https://img.youtube.com/vi/' + item.key + '/mqdefault.jpg'
			}
		})
	},

	/**
	 * 获取导演姓名
		 * 从制作人员列表中提取导演信息
		 *
		 * @param {Array} crew - 制作人员数组
		 * @returns {String} 导演姓名，如果没有则返回空字符串
		 *
		 * @description
		 * 从crew数组中查找job为'Director'的人员
		 *
		 * @example
		 * const director = this.getDirector(credits.crew)
		 * // "克里斯托弗·诺兰"
		 */
		getDirector(crew) {
			if (!crew || !Array.isArray(crew)) {
				return ''
			}

			const director = crew.find(person => person.job === 'Director')
			return director ? director.name : ''
		},

		/**
		 * 获取编剧姓名列表
		 * 从制作人员列表中提取所有编剧
		 *
		 * @param {Array} crew - 制作人员数组
		 * @returns {String} 编剧姓名列表，用逗号分隔
		 *
		 * @description
		 * 从crew数组中查找job为Writer/Screenplay/Story的人员
		 * 多个编剧用", "连接
		 *
		 * @example
		 * const writers = this.getWriter(credits.crew)
		 * // "昆汀·塔伦蒂诺, 罗杰·艾弗里"
		 */
		getWriter(crew) {
			const writers = crew.filter(person =>
				person.job === 'Writer' ||      // 编剧
				person.job === 'Screenplay' ||  // 剧本
				person.job === 'Story'          // 故事
			)
			return writers.map(writer => writer.name).join(', ')
		},

		/**
		 * 获取制片人姓名列表
		 * 从制作人员列表中提取制片人（最多3位）
		 *
		 * @param {Array} crew - 制作人员数组
		 * @returns {String} 制片人姓名列表，用逗号分隔
		 *
		 * @description
		 * 从crew数组中查找job为Producer的人员
		 * 只取前3位，避免列表过长
		 *
		 * @example
		 * const producers = this.getProducer(credits.crew)
		 * // "艾玛·托马斯, 克里斯托弗·诺兰"
		 */
		getProducer(crew) {
			const producers = crew.filter(person => person.job === 'Producer')
			return producers.slice(0, 3).map(producer => producer.name).join(', ')
		},

		/**
		 * 获取类别名称列表
		 * 将类别对象数组转换为名称字符串
		 *
		 * @param {Array} genres - 类别对象数组
		 * @returns {String} 类别名称列表，用逗号分隔
		 *
		 * @example
		 * const genreNames = this.getGenreNames([{id: 28, name: "动作"}, {id: 35, name: "喜剧"}])
		 * // "动作, 喜剧"
		 */
		getGenreNames(genres) {
			return genres.map(genre => genre.name).join(', ')
		},

		/**
		 * 格式化投票数量（评分人数）
		 * 将数字转换为K/M单位格式
		 *
		 * @param {Number} count - 投票数量
		 * @returns {String} 格式化后的字符串
		 *
		 * @description
		 * - >= 1,000,000：显示为"X.XM"（百万）
		 * - >= 1,000：显示为"X.XK"（千）
		 * - < 1,000：直接显示数字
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
		 * 根据类别ID获取类别名称
		 * 用于标签显示
		 *
		 * @param {Number} genreId - 类别ID
		 * @returns {String} 类别中文名称
		 *
		 * @description
		 * TMDB官方类别ID和中文名称映射表
		 * 包含电影和电视剧的所有标准类别
		 *
		 * @example
		 * getGenreName(28)  // "动作"
		 * getGenreName(35)  // "喜剧"
		 */
		getGenreName(genreId) {
			if (!this.genres || this.genres.length === 0) {
				return '未知'
			}

			var genre = null
			for (var i = 0; i < this.genres.length; i++) {
				if (this.genres[i].id === genreId) {
					genre = this.genres[i]
					break
				}
			}

			return genre ? genre.name : '未知'
		},

		/**
		 * 批量获取类别名称列表
		 * 将类别ID数组转换为名称数组
		 *
		 * @param {Array} genreIds - 类别ID数组
		 * @returns {Array} 类别名称数组，过滤掉"未知"
		 *
		 * @example
		 * getGenreNamesForTags([28, 35])  // ["动作", "喜剧"]
		 */
		getGenreNamesForTags(genreIds) {
			if (!genreIds || genreIds.length === 0) return []
			return genreIds.map(id => this.getGenreName(id)).filter(name => name !== '未知')
		},

		/**
		 * 获取类别标签的CSS类名
		 * 根据类别名称返回对应的样式类
		 *
		 * @param {String} genreName - 类别名称
		 * @returns {String} CSS类名
		 *
		 * @description
		 * 为不同类别分配不同颜色主题
		 * 常见类别有特定样式，其他使用默认样式
		 */
		getGenreTagClass(genreName) {
			const colorMap = {
				'动作': 'genre-action',
				'冒险': 'genre-adventure',
				'动画': 'genre-animation',
				'喜剧': 'genre-comedy',
				'犯罪': 'genre-crime',
				'纪录片': 'genre-documentary',
				'剧情': 'genre-drama',
				'家庭': 'genre-family',
				'奇幻': 'genre-fantasy',
				'历史': 'genre-history',
				'恐怖': 'genre-horror',
				'音乐': 'genre-music',
				'悬疑': 'genre-mystery',
				'爱情': 'genre-romance',
				'科幻': 'genre-scifi',
				'电视电影': 'genre-tv-movie',
				'惊悚': 'genre-thriller',
				'战争': 'genre-war',
				'西部': 'genre-western'
			}
			return colorMap[genreName] || 'genre-default'
		},

		// 检查是否收藏
		checkIsFavorite(id) {
			const favorites = uni.getStorageSync('movieFavorites') || []
			return favorites.includes(id.toString())
		},

		// 切换收藏状态
		toggleFavorite() {
			if (!this.movieDetail) return

			let favorites = uni.getStorageSync('movieFavorites') || []
			const movieId = this.movieDetail.id.toString()

			if (this.movieDetail.isFavorite) {
				favorites = favorites.filter(id => id !== movieId)
				this.movieDetail.isFavorite = false
				uni.showToast({
					title: '已取消收藏',
					icon: 'success',
					duration: 1500
				})
			} else {
				favorites.push(movieId)
				this.movieDetail.isFavorite = true
				uni.showToast({
					title: '已添加收藏',
					icon: 'success',
					duration: 1500
				})
			}

			uni.setStorageSync('movieFavorites', favorites)
		},

		// 分享电影
		shareMovie() {
			if (!this.movieDetail) return

			uni.showShareMenu({
				withShareTicket: true,
				success: () => {
				},
				fail: (error) => {
					console.error('分享菜单显示失败:', error)
					uni.showToast({
						title: '分享功能暂不可用',
						icon: 'none',
						duration: 2000
					})
				}
			})
		},

		// 点击推荐项
		/**
		 * 点击推荐/相似内容时跳转到详情页
		 *
		 * @param {Object} item - 推荐/相似内容对象
		 */
		onRecommendationTap(item) {
			uni.navigateTo({
				url: `/pages/movie-detail/movie-detail?id=${item.id}&type=${this.contentType}`
			})
		},

		/**
		 * 点击季度卡片时跳转到季度详情页
		 *
		 * @param {Object} season - 季度对象
		 * @param {Number} season.seasonNumber - 季度编号
		 * @param {String} season.name - 季度名称
		 *
		 * @description
		 * 跳转到季度详情页查看该季的所有剧集
		 * - 传递电视剧ID（seriesId）
		 * - 传递季度编号（season）
		 * - 传递电视剧标题（title）用于页面标题
		 */
		onSeasonTap(season) {
			uni.navigateTo({
				url: `/pages/season-detail/season-detail?seriesId=${this.movieId}&season=${season.seasonNumber}&title=${encodeURIComponent(this.movieDetail.title)}`
			})
		},

		/**
		 * 点击剧集卡片时跳转到剧集详情页
		 *
		 * @param {Object} episode - 剧集对象
		 * @param {Number} episode.seasonNumber - 季度号
		 * @param {Number} episode.episodeNumber - 集数号
		 * @param {String} episode.name - 剧集标题
		 */
		onEpisodeTap(episode) {
			if (!episode || !episode.seasonNumber || !episode.episodeNumber) {
				uni.showToast({
					title: '剧集信息不完整',
					icon: 'none',
					duration: 2000
				})
				return
			}

			uni.navigateTo({
				url: `/pages/episode-detail/episode-detail?seriesId=${this.movieId}&season=${episode.seasonNumber}&episode=${episode.episodeNumber}&title=${encodeURIComponent(this.movieDetail.title)}`
			})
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
	 * 返回上一页
	 */
	goBack() {
		uni.navigateBack()
	},

	/**
	 * 转换列表数据为页面展示格式
	 *
	 * @param {Array} listsData - TMDB API返回的列表数据
	 * @returns {Array} 转换后的列表数组
	 *
	 * @description
	 * 将TMDB Lists API返回的数据转换为页面展示格式：
	 * - 只保留前10个列表
	 * - 提取列表名称、描述、电影数量、收藏数等信息
	 *
	 * @example
	 * const lists = this.transformLists(apiResponse.results)
	 * // [{id: 1234, name: "Best Movies", itemCount: 25, ...}]
	 */
	transformLists(listsData) {
		return listsData.slice(0, 10).map(function(list) {
			return {
				id: list.id,
				name: list.name || '未命名列表',
				description: list.description || '',
				itemCount: list.item_count || 0,
				favoriteCount: list.favorite_count || 0,
				listType: list.list_type || 'movie',
				language: list.iso_639_1 || 'en'
			}
		})
	},

	/**
	 * 点击列表卡片，跳转到列表详情页
	 *
	 * @param {Object} list - 列表对象
	 * @description 跳转到专门的列表详情页，展示列表中的所有电影
	 */
	onListTap(list) {
		uni.navigateTo({
			url: `/pages/list-detail/list-detail?id=${list.id}&name=${encodeURIComponent(list.name)}`
		})
	},

	/**
	 * 转换发行信息数据为页面展示格式
	 *
	 * @param {Array} releaseDatesData - TMDB API返回的发行信息数据
	 * @returns {Array} 转换后的发行信息数组
	 *
	 * @description
	 * 将TMDB Release Dates API返回的数据转换为页面展示格式：
	 * - 优先展示主要国家/地区（中国、美国、日本、韩国、英国）
	 * - 只保留院线上映（type=3）的信息
	 * - 提取分级和上映日期
	 *
	 * @example
	 * const releases = this.transformReleaseDates(apiResponse.results)
	 * // [{country: "US", countryName: "美国", certification: "R", releaseDate: "1999-10-15", ...}]
	 */
	transformReleaseDates(releaseDatesData) {
		// 定义主要国家/地区及其中文名称
		var countryNames = {
			'CN': '中国',
			'US': '美国',
			'JP': '日本',
			'KR': '韩国',
			'GB': '英国',
			'FR': '法国',
			'DE': '德国',
			'IT': '意大利',
			'ES': '西班牙',
			'CA': '加拿大',
			'AU': '澳大利亚',
			'HK': '香港',
			'TW': '台湾'
		}

		// 优先展示的国家顺序
		var priorityCountries = ['CN', 'US', 'JP', 'KR', 'GB', 'HK', 'TW']

		var releases = []

		// 遍历所有国家的发行信息
		releaseDatesData.forEach(function(countryData) {
			var country = countryData.iso_3166_1
			var countryName = countryNames[country] || country

			// 查找院线上映信息（type=3）
			var theatricalRelease = null
			if (countryData.release_dates && countryData.release_dates.length > 0) {
				// 优先找type=3（院线上映）
				theatricalRelease = countryData.release_dates.find(function(r) {
					return r.type === 3
				})
				// 如果没有院线上映，找其他类型
				if (!theatricalRelease) {
					theatricalRelease = countryData.release_dates[0]
				}
			}

			if (theatricalRelease) {
				releases.push({
					country: country,
					countryName: countryName,
					certification: theatricalRelease.certification || '未分级',
					releaseDate: theatricalRelease.release_date || '',
					releaseType: theatricalRelease.type || 3,
					isPriority: priorityCountries.indexOf(country) !== -1
				})
			}
		})

		// 排序：优先国家在前，其他按字母顺序
		releases.sort(function(a, b) {
			if (a.isPriority && !b.isPriority) return -1
			if (!a.isPriority && b.isPriority) return 1
			if (a.isPriority && b.isPriority) {
				return priorityCountries.indexOf(a.country) - priorityCountries.indexOf(b.country)
			}
			return a.country.localeCompare(b.country)
		})

		// 只返回前10个
		return releases.slice(0, 10)
	},

	/**
	 * 获取发行类型的中文名称
	 *
	 * @param {Number} type - 发行类型
	 * @returns {String} 中文名称
	 */
	getReleaseTypeName(type) {
		var typeNames = {
			1: '首映',
			2: '限定上映',
			3: '院线上映',
			4: '数字发行',
			5: '实体发行',
			6: '电视播出'
		}
		return typeNames[type] || '未知'
	},

	/**
	 * 获取分级徽章的CSS类名
	 *
	 * @param {String} certification - 分级信息
	 * @returns {String} CSS类名
	 *
	 * @description
	 * 根据分级信息返回对应的颜色类名：
	 * - R、NC-17、18+等：红色（限制级）
	 * - PG-13、15+等：橙色（青少年）
	 * - PG、G、6+等：绿色（普通级）
	 * - 未分级：灰色
	 */
	getCertificationClass(certification) {
		var cert = certification.toUpperCase()

		// 限制级（红色）
		if (cert.indexOf('R') === 0 || cert.indexOf('NC-17') !== -1 ||
		    cert.indexOf('18') !== -1 || cert === 'X') {
			return 'cert-restricted'
		}

		// 青少年级（橙色）
		if (cert.indexOf('PG-13') !== -1 || cert.indexOf('13') !== -1 ||
		    cert.indexOf('15') !== -1 || cert.indexOf('16') !== -1) {
			return 'cert-teen'
		}

		// 普通级（绿色）
		if (cert.indexOf('PG') !== -1 || cert === 'G' ||
		    cert.indexOf('6') !== -1 || cert.indexOf('7') !== -1 ||
		    cert.indexOf('12') !== -1) {
			return 'cert-general'
		}

		// 未分级（灰色）
		return 'cert-unrated'
	},

	onVideoTap(video) {
		const youtubeUrl = 'https://www.youtube.com/watch?v=' + encodeURIComponent(video.key)
		uni.showActionSheet({
			itemList: ['在应用内观看', '复制链接'],
			success: ({ tapIndex }) => {
				if (tapIndex === 0) {
					uni.navigateTo({
						url: `/pages/video-player/video-player?type=webview&url=${encodeURIComponent(youtubeUrl)}&title=${encodeURIComponent(video.name)}`
					})
				} else if (tapIndex === 1) {
					uni.setClipboardData({
						data: youtubeUrl,
						success: () => uni.showToast({ title: '链接已复制', icon: 'success' }),
						fail: () => uni.showToast({ title: '复制失败', icon: 'none' })
					})
				}
			}
		})
	}
}
}
</script>

<style src="../media-detail.css"></style>
