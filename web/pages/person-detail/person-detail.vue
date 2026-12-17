<template>
	<view class="media-view person-detail-container">
		<view v-if="loading" class="loading-container">
			<text class="loading-text">正在加载…</text>
		</view>
		<view v-if="error && !loading" class="error-container">
			<text class="error-text">{{ error }}</text>
			<button class="retry-btn" @tap="loadPersonDetail">重试</button>
		</view>
		<view v-if="personDetail && !loading" class="person-content">
			<view class="person-info-card">
				<view class="person-photo-container">
					<img class="person-photo" :src="personDetail.photo" alt="" decoding="async" @error.once="$event.target.src = '/app/mantoupt/static/placeholder.svg'" />
				</view>
				<view class="person-info">
					<text class="person-name">{{ personDetail.name }}</text>
					<view class="person-meta">
						<text class="meta-item" v-if="personDetail.gender">
							{{ personDetail.gender === 1 ? '女性' : personDetail.gender === 2 ? '男性' : '其他' }}
						</text>
						<text class="meta-item" v-if="personDetail.knownFor">
							{{ personDetail.knownFor }}
						</text>
						<text class="meta-item popularity" v-if="personDetail.popularity">
							人气 {{ personDetail.popularity }}
						</text>
					</view>
					<view class="person-details">
						<view class="detail-item" v-if="personDetail.birthday">
							<text class="detail-label">生日</text>
							<text class="detail-value">{{ personDetail.birthday }}</text>
						</view>
						<view class="detail-item" v-if="personDetail.placeOfBirth">
							<text class="detail-label">出生地</text>
							<text class="detail-value">{{ personDetail.placeOfBirth }}</text>
						</view>
						<view class="detail-item" v-if="personDetail.deathday">
							<text class="detail-label">逝世</text>
							<text class="detail-value">{{ personDetail.deathday }}</text>
						</view>
					</view>
				</view>
			</view>
			<view class="section biography-section" v-if="personDetail.biography">
				<text class="section-title">个人简介</text>
				<text class="biography-text">{{ personDetail.biography }}</text>
			</view>
			<view class="section movies-section" v-if="personDetail.movieCredits && personDetail.movieCredits.length > 0">
				<text class="section-title">参演电影</text>
				<text class="section-subtitle">共 {{ personDetail.movieCredits.length }} 部</text>
				<scroll-view class="works-scroll" scroll-x="true" show-scrollbar="false">
					<view class="works-list">
						<view
							v-for="movie in personDetail.movieCredits"
							:key="movie.id"
							class="work-item"
							@tap="onMovieTap(movie)"
						>
							<view class="work-poster-container">
								<img class="work-poster" :src="movie.poster" alt="" decoding="async" loading="lazy" @error.once="$event.target.src = '/app/mantoupt/static/placeholder.svg'" />
								<view class="work-rating" v-if="movie.rating">
									<text class="rating-value">{{ movie.rating }}</text>
								</view>
							</view>
							<text class="work-title">{{ movie.title }}</text>
							<text class="work-character" v-if="movie.character">{{ movie.character }}</text>
							<text class="work-year" v-if="movie.year">({{ movie.year }})</text>
						</view>
					</view>
				</scroll-view>
			</view>
			<view class="section tv-shows-section" v-if="personDetail.tvCredits && personDetail.tvCredits.length > 0">
				<text class="section-title">参演电视剧</text>
				<text class="section-subtitle">共 {{ personDetail.tvCredits.length }} 部</text>
				<scroll-view class="works-scroll" scroll-x="true" show-scrollbar="false">
					<view class="works-list">
						<view
							v-for="show in personDetail.tvCredits"
							:key="show.id"
							class="work-item"
							@tap="onTVShowTap(show)"
						>
							<view class="work-poster-container">
								<img class="work-poster" :src="show.poster" alt="" decoding="async" loading="lazy" @error.once="$event.target.src = '/app/mantoupt/static/placeholder.svg'" />
								<view class="work-rating" v-if="show.rating">
									<text class="rating-value">{{ show.rating }}</text>
								</view>
							</view>
							<text class="work-title">{{ show.title }}</text>
							<text class="work-character" v-if="show.character">{{ show.character }}</text>
							<text class="work-year" v-if="show.year">({{ show.year }})</text>
						</view>
					</view>
				</scroll-view>
			</view>
			<view class="section photos-section" v-if="personDetail.photos && personDetail.photos.length > 0">
				<text class="section-title">照片集</text>
				<text class="section-subtitle">共 {{ personDetail.photos.length }} 张</text>
				<scroll-view class="photos-scroll" scroll-x="true" show-scrollbar="false">
					<view class="photos-list">
						<view
							v-for="(photo, index) in personDetail.photos"
							:key="index"
							class="photo-item"
							@tap="previewPhoto(index)"
						>
							<img class="photo-image" :src="photo" alt="" decoding="async" loading="lazy" @error.once="$event.target.src = '/app/mantoupt/static/placeholder.svg'" />
						</view>
					</view>
				</scroll-view>
			</view>
		</view>
	</view>
</template>

<script>
/**
 * @page PersonDetailPage
 * @description 演员/人物详情页 - 展示演员、导演等人物的详细信息
 *
 * 功能特性：
 * 1. 基本信息：姓名、照片、性别、生日、出生地
 * 2. 个人简介：完整的传记信息
 * 3. 职业信息：主要职业（演员/导演等）和人气值
 * 4. 参演电影：所有参演的电影作品列表（带角色名）
 * 5. 参演电视剧：所有参演的电视剧作品列表（带角色名）
 * 6. 照片集：人物的照片集（最多10张）
 * 7. 作品跳转：点击作品卡片跳转到影视详情页
 *
 * 页面来源：
 * - 从影视详情页点击演员头像跳转
 * - 从剧集详情页点击演员头像跳转
 * - 携带personId和name参数
 *
 * @author 系统自动生成
 * @version 1.0.0
 */
import { TMDBAPI } from '../../utils/api.js'

export default {
	name: 'PersonDetailPage',

	data() {
		return {
			// ============ 页面参数 ============
			personId: null,           // 人物ID（TMDB ID）
			personName: '',           // 人物姓名（用于页面标题）

			// ============ 页面数据 ============
			personDetail: null,       // 人物详情数据对象

			// ============ 页面状态 ============
			loading: false,           // 是否正在加载
			error: ''                 // 错误信息
		}
	},

	/**
	 * 生命周期钩子：页面加载时执行
	 * 从URL参数获取人物ID，然后加载人物详情
	 *
	 * @param {Object} options - URL参数对象
	 * @param {String} options.id - 人物ID
	 * @param {String} options.name - 人物姓名（可选）
	 */
	onLoad(options) {
		this.personId = parseInt(options.id)
		this.personName = options.name || ''

		// 设置页面标题
		uni.setNavigationBarTitle({
			title: this.personName || '演员详情'
		})

		// 验证参数有效性
		if (!isNaN(this.personId) && this.personId > 0) {
			this.loadPersonDetail()
		} else {
			this.error = '无效的人物ID'
		}
	},

	methods: {
		/**
		 * 【核心方法】加载人物详情数据
		 *
		 * @description
		 * 调用TMDB API获取人物的详细信息
		 * - 获取基本信息（姓名、照片、生日等）
		 * - 获取个人简介
		 * - 获取参演电影列表
		 * - 获取参演电视剧列表
		 * - 获取照片集
		 * - 转换数据为页面展示格式
		 *
		 * @async
		 */
		async loadPersonDetail() {
			if (!this.personId) return

			this.loading = true
			this.error = ''

			try {
				// 调用TMDB API获取人物详情
				var response = await TMDBAPI.getPersonDetails(this.personId)

				if (response) {
					// 转换数据为展示格式
					this.personDetail = this.transformPersonDetail(response)
				} else {
					this.error = '获取人物详情失败'
					this.personDetail = null
				}
			} catch (error) {
				console.error('加载人物详情失败:', error)
				this.error = '网络请求失败，请重试'
				this.personDetail = null
			} finally {
				this.loading = false
			}
		},

		/**
		 * 转换人物详情数据为页面展示格式
		 *
		 * @param {Object} data - TMDB API返回的人物详情数据
		 * @returns {Object} 转换后的人物详情对象
		 *
		 * @description
		 * 数据转换包括：
		 * 1. 基本信息：姓名、性别、生日、出生地、去世日期
		 * 2. 职业信息：主要职业、人气值
		 * 3. 个人简介：传记信息
		 * 4. 照片：头像和照片集
		 * 5. 参演电影：电影作品列表（按年份降序，最多20部）
		 * 6. 参演电视剧：电视剧作品列表（按年份降序，最多20部）
		 */
		transformPersonDetail(data) {
			// ========== 基本信息 ==========
			var personInfo = {
				id: data.id,
				name: data.name || '未知',
				gender: data.gender || 0,
				birthday: data.birthday || '',
				deathday: data.deathday || '',
				placeOfBirth: data.place_of_birth || '',
				biography: data.biography || '',
				knownFor: this.getKnownForText(data.known_for_department),
				popularity: data.popularity ? data.popularity.toFixed(1) : '',
				photo: data.profile_path ?
					'https://image.tmdb.org/t/p/w500' + data.profile_path :
					'/app/mantoupt/static/placeholder.svg'
			}

			// ========== 参演电影作品 ==========
			var movieCredits = []
			if (data.movie_credits && data.movie_credits.cast) {
				movieCredits = data.movie_credits.cast
					.filter(function(movie) {
						// 过滤掉没有海报的作品
						return movie.poster_path
					})
					.slice(0, 20)  // 最多显示20部
					.map(function(movie) {
						var year = movie.release_date ?
							new Date(movie.release_date).getFullYear() : ''
						return {
							id: movie.id,
							title: movie.title || '未知',
							character: movie.character || '',
							poster: movie.poster_path ?
								'https://image.tmdb.org/t/p/w300' + movie.poster_path :
								'/app/mantoupt/static/placeholder.svg',
							rating: movie.vote_average ? movie.vote_average.toFixed(1) : '',
							year: year,
							releaseDate: movie.release_date || ''
						}
					})
					// 按上映日期降序排序（最新的在前）
					.sort(function(a, b) {
						return b.releaseDate.localeCompare(a.releaseDate)
					})
			}

			// ========== 参演电视剧作品 ==========
			var tvCredits = []
			if (data.tv_credits && data.tv_credits.cast) {
				tvCredits = data.tv_credits.cast
					.filter(function(show) {
						return show.poster_path
					})
					.slice(0, 20)
					.map(function(show) {
						var year = show.first_air_date ?
							new Date(show.first_air_date).getFullYear() : ''
						return {
							id: show.id,
							title: show.name || '未知',
							character: show.character || '',
							poster: show.poster_path ?
								'https://image.tmdb.org/t/p/w300' + show.poster_path :
								'/app/mantoupt/static/placeholder.svg',
							rating: show.vote_average ? show.vote_average.toFixed(1) : '',
							year: year,
							firstAirDate: show.first_air_date || ''
						}
					})
					.sort(function(a, b) {
						return b.firstAirDate.localeCompare(a.firstAirDate)
					})
			}

			// ========== 照片集 ==========
			var photos = []
			if (data.images && data.images.profiles) {
				photos = data.images.profiles.slice(0, 10).map(function(image) {
					return 'https://image.tmdb.org/t/p/w500' + image.file_path
				})
			}

			// ========== 返回完整的人物详情对象 ==========
			return {
				...personInfo,
				movieCredits: movieCredits,
				tvCredits: tvCredits,
				photos: photos
			}
		},

		/**
		 * 获取职业文本
		 *
		 * @param {String} department - 职业代码
		 * @returns {String} 中文职业名称
		 */
		getKnownForText(department) {
			var departmentMap = {
				'Acting': '演员',
				'Directing': '导演',
				'Writing': '编剧',
				'Production': '制片人',
				'Camera': '摄影',
				'Editing': '剪辑',
				'Sound': '音效',
				'Art': '美术',
				'Costume & Make-Up': '服装化妆',
				'Visual Effects': '视觉特效'
			}
			return departmentMap[department] || department || ''
		},

		/**
		 * 点击电影作品卡片
		 * 跳转到电影详情页
		 *
		 * @param {Object} movie - 电影对象
		 */
		onMovieTap(movie) {
			uni.navigateTo({
				url: '/pages/movie-detail/movie-detail?id=' + movie.id + '&type=movie'
			})
		},

		/**
		 * 点击电视剧作品卡片
		 * 跳转到电视剧详情页
		 *
		 * @param {Object} show - 电视剧对象
		 */
		onTVShowTap(show) {
			uni.navigateTo({
				url: '/pages/movie-detail/movie-detail?id=' + show.id + '&type=tv'
			})
		},

		/**
		 * 预览人物照片（全屏查看）
		 *
		 * @param {Number} index - 点击的照片索引
		 *
		 * @description
		 * 使用uni.previewImage打开照片预览
		 * - 支持左右滑动切换
		 * - 支持缩放
		 * - 显示当前照片位置（x/总数）
		 */
		previewPhoto(index) {
			if (!this.personDetail.photos || this.personDetail.photos.length === 0) return

			uni.previewImage({
				urls: this.personDetail.photos,  // 所有照片URL数组
				current: this.personDetail.photos[index]  // 当前显示的照片
			})
		}
	}
}
</script>

<style src="../media-detail.css"></style>
