<script>
import { TMDBAPI } from '../../utils/api.js'
import { GenresManager } from '../../utils/genres.js'
import LoadingMore from '../../components/loading-more.vue'
import ListItem from '../../components/list-item.vue'
import OptionPicker from '../../components/OptionPicker.vue'
import { Search, X } from 'lucide-vue-next'

export default {
	name: 'RankingPage',
	components: {
		LoadingMore,
		ListItem,
		OptionPicker,
		Search, X
	},
	data() {
		return {
            requestNumber: 0,

			searchKeyword: '',  // 搜索关键词

			currentContentType: 'movie',  // 当前内容类型: 'movie'(电影) | 'tv'(电视剧) | 'korean'(韩剧)
			currentCategory: 'popular',   // 当前分类: 'popular'(热门) | 'top_rated'(高分) | 'airing_today'(今日播出) 等
			currentGenre: null,           // 当前类别ID: null(全部类别) | 28(动作) | 35(喜剧) 等，来自TMDB genre API
			currentCountry: null,         // 当前国家代码: null(全部国家) | 'CN'(中国) | 'US'(美国) | 'KR'(韩国) 等
			currentYear: new Date().getFullYear(),  // 当前年份: 用于年份筛选
			yearIndex: 0,                 // 年份索引: 0(当前年) | 1(去年) | 2(前年) 等

			page: 1,          // 当前页码: 从1开始
			hasMore: true,    // 是否还有更多数据: true(可继续加载) | false(已加载完)
			loading: false,   // 是否正在加载: true(加载中) | false(空闲)
			error: '',        // 错误信息: 空字符串(无错误) | 错误提示文本

			rankingData: [],  // 排行数据列表: 存储转换后的影视数据，用于页面展示

			contentTypes: [
				{ key: 'movie', name: '电影', icon: 'movie' },
				{ key: 'chinese', name: '国产剧', icon: 'chinese' },
				{ key: 'japanese', name: '日剧', icon: 'japanese' },
				{ key: 'korean', name: '韩剧', icon: 'korean' },
				{ key: 'tv', name: '电视剧', icon: 'tv' }
			],

			allCategories: {

				movie: [
					{ key: 'popular', name: '热门' },              // 按热度排序
					{ key: 'trending_day', name: '今日热门' },   // 今天热度飙升的电影（Trending）
					{ key: 'trending_week', name: '本周热门' }, // 本周热度飙升的电影（Trending）
					{ key: 'top_rated', name: '高分' },            // 按评分排序，需要足够投票数
					{ key: 'now_playing', name: '正在热映' },      // 近30天上映的电影
					{ key: 'upcoming', name: '即将上映' }          // 明天及之后上映的电影
				],

				tv: [
					{ key: 'popular', name: '热门' },              // 按热度排序
					{ key: 'trending_day', name: '今日热门' },   // 今天热度飙升的电视剧（Trending）
					{ key: 'trending_week', name: '本周热门' }, // 本周热度飙升的电视剧（Trending）
					{ key: 'top_rated', name: '高分' },            // 按评分排序
					{ key: 'airing_today', name: '今日播出' },     // 今天有新集播出的剧集
					{ key: 'on_the_air', name: '正在更新' },       // 未来7天内有新集的剧集
					{ key: 'upcoming', name: '即将上映' }          // 还未首播的剧集（明天及之后）
				],

				chinese: [
					{ key: 'popular', name: '热门' },
					{ key: 'top_rated', name: '高分' },
					{ key: 'airing_today', name: '今日播出' },
					{ key: 'on_the_air', name: '正在更新' },
					{ key: 'upcoming', name: '即将上映' }
				],

				japanese: [
					{ key: 'popular', name: '热门' },
					{ key: 'top_rated', name: '高分' },
					{ key: 'airing_today', name: '今日播出' },
					{ key: 'on_the_air', name: '正在更新' },
					{ key: 'upcoming', name: '即将上映' }
				],

				korean: [
					{ key: 'popular', name: '热门' },
					{ key: 'top_rated', name: '高分' },
					{ key: 'airing_today', name: '今日播出' },
					{ key: 'on_the_air', name: '正在更新' },
					{ key: 'upcoming', name: '即将上映' }
				]
			},

			years: [],  // 年份列表: ['全部', 2024, 2023, 2022, ...] 用于年份筛选下拉

			genres: [],     // 类别列表: [{id: 28, name: '动作'}, {id: 35, name: '喜剧'}, ...]
			countries: []   // 国家列表: [{iso_3166_1: 'CN', native_name: '中国'}, ...]
		}
	},

	computed: {

		categories() {
			return this.allCategories[this.currentContentType] || this.allCategories.movie
		},
		categoryOptions() {
			return this.categories.map(item => ({ value: item.key, label: item.name }))
		},
		genreOptions() {
			return [{ value: '', label: '全部类型' }, ...this.genres.map(item => ({ value: item.id, label: item.name }))]
		},
		countryOptions() {
			return [{ value: '', label: '全部地区' }, ...this.countries.map(item => ({ value: item.iso_3166_1, label: item.native_name }))]
		}
	},

	onLoad() {
		this.initYears()        // 初始化年份选择器（从当前年到15年前）
		this.loadGenres()       // 从TMDB加载电影/电视剧类别列表
		this.loadCountries()    // 从TMDB加载国家列表
		this.loadRankingData()  // 加载初始排行数据
	},

	onReachBottom() {
		if (this.hasMore && !this.loading) {
			this.loadMore()
		}
	},

	onPullDownRefresh() {
		this.refreshData()
	},

	methods: {

		copyTitle(title) {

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

		initYears() {
			var currentYear = new Date().getFullYear()
			var years = []

			years.push({
				value: 'all',
				name: '全部年份'
			})

			for (let year = currentYear + 1; year >= 1900; year--) {
				years.push({
					value: year,
					name: year + '年'
				})
			}

			this.years = years

			this.yearIndex = years.findIndex(item => item.value === currentYear)
		},

		async loadGenres() {
			try {

				if (this.currentContentType === 'movie') {
					this.genres = await GenresManager.getMovieGenres()
				} else if (this.currentContentType === 'tv' || this.currentContentType === 'chinese' || this.currentContentType === 'japanese' || this.currentContentType === 'korean') {
					this.genres = await GenresManager.getTVGenres()
				}

				console.log('排行榜页面加载类别列表，共', this.genres.length, '个类别')
			} catch (error) {
				console.error('加载类型列表失败:', error)
				this.genres = []
			}
		},

		async loadCountries() {
			try {
				console.log('正在加载国家列表...')
				var response = await TMDBAPI.getCountries()
				console.log('国家列表响应:', response)

				if (response && Array.isArray(response)) {

					var commonCountries = []

					if (this.currentContentType === 'tv') {

						commonCountries = [
							{ iso_3166_1: 'US', english_name: 'United States of America', native_name: '美国' },
							{ iso_3166_1: 'GB', english_name: 'United Kingdom', native_name: '英国' },
							{ iso_3166_1: 'HK', english_name: 'Hong Kong', native_name: '中国香港特别行政区' },
							{ iso_3166_1: 'TW', english_name: 'Taiwan', native_name: '台湾' },
							{ iso_3166_1: 'FR', english_name: 'France', native_name: '法国' }
						]
					} else {

						commonCountries = [
							{ iso_3166_1: 'CN', english_name: 'China', native_name: '中国' },
							{ iso_3166_1: 'KR', english_name: 'South Korea', native_name: '韩国' },
							{ iso_3166_1: 'JP', english_name: 'Japan', native_name: '日本' },
							{ iso_3166_1: 'US', english_name: 'United States of America', native_name: '美国' },
							{ iso_3166_1: 'GB', english_name: 'United Kingdom', native_name: '英国' },
							{ iso_3166_1: 'HK', english_name: 'Hong Kong', native_name: '中国香港特别行政区' },
							{ iso_3166_1: 'TW', english_name: 'Taiwan', native_name: '台湾' },
							{ iso_3166_1: 'FR', english_name: 'France', native_name: '法国' }
						]
					}

					var otherCountries = response.filter(function(country) {
						var isCommon = false
						for (var i = 0; i < commonCountries.length; i++) {
							if (commonCountries[i].iso_3166_1 === country.iso_3166_1) {
								isCommon = true
								break
							}
						}
						return !isCommon
					})

					if (this.currentContentType === 'tv') {
						otherCountries = otherCountries.filter(function(country) {
							return country.iso_3166_1 !== 'CN' && country.iso_3166_1 !== 'KR' && country.iso_3166_1 !== 'JP'
						})
					}

					this.countries = commonCountries.concat(otherCountries)
					console.log('成功加载国家列表，共', this.countries.length, '个国家')
				} else {
					this.countries = []
					console.log('国家列表为空')
				}
			} catch (error) {
				console.error('加载国家列表失败:', error)
				this.countries = []
			}
		},

		selectContentType(type) {
			if (this.currentContentType !== type) {
				this.currentContentType = type
				this.currentGenre = null // 重置类型选择
				this.currentCountry = null // 重置国家选择

				var newCategories = this.allCategories[type] || []
				var categoryExists = false
				for (var i = 0; i < newCategories.length; i++) {
					if (newCategories[i].key === this.currentCategory) {
						categoryExists = true
						break
					}
				}

				if (!categoryExists) {
					this.currentCategory = 'popular'
				}

				this.resetData()
				this.loadGenres() // 重新加载类型列表
				this.loadCountries() // 重新加载国家列表（电视剧需要排除中日韩）
				this.loadRankingData()
			}
		},

		selectCategory(category) {
			if (this.currentCategory !== category) {
				this.currentCategory = category
				this.resetData()
				this.loadRankingData()
			}
		},

		selectGenre(genreId) {
			if (this.currentGenre !== genreId) {
				this.currentGenre = genreId
				this.resetData()
				this.loadRankingData()
			}
		},

		selectCountry(countryCode) {
			if (this.currentCountry !== countryCode) {
				this.currentCountry = countryCode
				this.resetData()
				this.loadRankingData()
			}
		},

		onYearChange(val) {
			var index = this.years.findIndex(item => String(item.value) === String(val))
			if (index < 0) return
			var selectedYear = this.years[index].value
			if (this.currentYear !== selectedYear) {
				this.currentYear = selectedYear
				this.yearIndex = index
				this.resetData()
				this.loadRankingData()
			}
		},

		resetData() {
			this.page = 1
			this.hasMore = true
			this.rankingData = []
			this.error = ''
		},

		async loadRankingData() {

			const current = ++this.requestNumber

			this.loading = true
			this.error = ''

			try {
				let response

				if (this.currentGenre) {

					if (this.currentContentType === 'movie') {
						response = await TMDBAPI.discoverMoviesByGenre(this.currentGenre, this.page, 'popularity.desc', this.currentCountry, this.currentYear)
					} else if (this.currentContentType === 'tv') {
						response = await TMDBAPI.discoverTVShowsByGenre(this.currentGenre, this.page, 'popularity.desc', this.currentCountry, this.currentYear)
					} else if (this.currentContentType === 'chinese') {
						response = await TMDBAPI.discoverChineseDramasByGenre(this.currentGenre, this.page)
					} else if (this.currentContentType === 'japanese') {
						response = await TMDBAPI.discoverJapaneseDramasByGenre(this.currentGenre, this.page)
					} else if (this.currentContentType === 'korean') {
						response = await TMDBAPI.discoverKoreanDramasByGenre(this.currentGenre, this.page)
					}
				} else {

					if (this.currentContentType === 'movie') {
						switch (this.currentCategory) {
							case 'popular':
								if (this.currentCountry) {

									var extraParams = ''
									if (this.currentYear !== 'all') {
										extraParams = '&primary_release_year=' + this.currentYear
									}
									response = await TMDBAPI.discoverMoviesByCountry(this.currentCountry, this.page, 'popularity.desc', extraParams)
								} else if (this.currentYear === 'all') {
									response = await TMDBAPI.getPopularMovies(this.page)
								} else {
									response = await TMDBAPI.getPopularMoviesByYear(this.currentYear, this.page)
								}
								break
							case 'top_rated':
								if (this.currentCountry) {

									var extraParams = '&vote_count.gte=100'
									if (this.currentYear !== 'all') {
										extraParams += '&primary_release_year=' + this.currentYear
									}
									response = await TMDBAPI.discoverMoviesByCountry(this.currentCountry, this.page, 'vote_average.desc', extraParams)
								} else if (this.currentYear === 'all') {
									response = await TMDBAPI.getTopRatedMovies(this.page)
								} else {
									response = await TMDBAPI.getTopRatedMoviesByYear(this.currentYear, this.page)
								}
								break
							case 'trending_day':

								response = await TMDBAPI.getTrendingMoviesDay(this.page)
								break
							case 'trending_week':

								response = await TMDBAPI.getTrendingMoviesWeek(this.page)
								break
							case 'now_playing':

								response = await TMDBAPI.getNowPlayingMovies(this.page)
								break
							case 'upcoming':
								if (this.currentCountry) {

									var tomorrow = this.getDateDaysAfter(1)
									var extraParams = '&primary_release_date.gte=' + tomorrow
									response = await TMDBAPI.discoverMoviesByCountry(this.currentCountry, this.page, 'primary_release_date.asc', extraParams)
								} else {
									response = await TMDBAPI.getUpcomingMovies(this.page)
								}
								break
							default:
								if (this.currentCountry) {
									var extraParams = ''
									if (this.currentYear !== 'all') {
										extraParams = '&primary_release_year=' + this.currentYear
									}
									response = await TMDBAPI.discoverMoviesByCountry(this.currentCountry, this.page, 'popularity.desc', extraParams)
								} else if (this.currentYear === 'all') {
									response = await TMDBAPI.getPopularMovies(this.page)
								} else {
									response = await TMDBAPI.getPopularMoviesByYear(this.currentYear, this.page)
								}
						}
					} else if (this.currentContentType === 'tv') {
						switch (this.currentCategory) {
							case 'popular':
								if (this.currentCountry) {

									var extraParams = '&without_original_language=zh,ja,ko'
									if (this.currentYear !== 'all') {
										extraParams += '&first_air_date_year=' + this.currentYear
									}
									response = await TMDBAPI.discoverTVShowsByCountry(this.currentCountry, this.page, 'popularity.desc', extraParams)
								} else if (this.currentYear === 'all') {
									response = await TMDBAPI.getPopularTVShows(this.page)
								} else {
									response = await TMDBAPI.getPopularTVShowsByYear(this.currentYear, this.page)
								}
								break
							case 'top_rated':
								if (this.currentCountry) {

									var extraParams = '&vote_count.gte=100&without_original_language=zh,ja,ko'
									if (this.currentYear !== 'all') {
										extraParams += '&first_air_date_year=' + this.currentYear
									}
									response = await TMDBAPI.discoverTVShowsByCountry(this.currentCountry, this.page, 'vote_average.desc', extraParams)
								} else if (this.currentYear === 'all') {
									response = await TMDBAPI.getTopRatedTVShows(this.page)
								} else {
									response = await TMDBAPI.getTopRatedTVShowsByYear(this.currentYear, this.page)
								}
								break
							case 'trending_day':

								response = await TMDBAPI.getTrendingTVDay(this.page)
								break
							case 'trending_week':

								response = await TMDBAPI.getTrendingTVWeek(this.page)
								break
							case 'airing_today':
								if (this.currentCountry) {

									var today = this.getTodayDate()
									var extraParams = '&air_date.gte=' + today + '&air_date.lte=' + today + '&without_original_language=zh,ja,ko'
									response = await TMDBAPI.discoverTVShowsByCountry(this.currentCountry, this.page, 'popularity.desc', extraParams)
								} else {
									response = await TMDBAPI.getAiringTodayTVShows(this.page)
								}
								break
							case 'on_the_air':
								if (this.currentCountry) {

									var todayDate = this.getTodayDate()
									var sevenDaysLater = this.getDateDaysAfter(7)
									var extraParams = '&air_date.gte=' + todayDate + '&air_date.lte=' + sevenDaysLater + '&without_original_language=zh,ja,ko'
									response = await TMDBAPI.discoverTVShowsByCountry(this.currentCountry, this.page, 'popularity.desc', extraParams)
								} else {

									response = await TMDBAPI.getOnTheAirTVShows(this.page)
								}
								break
							case 'upcoming':
								if (this.currentCountry) {

									var tomorrow = this.getDateDaysAfter(1)
									var extraParams = '&first_air_date.gte=' + tomorrow + '&without_original_language=zh,ja,ko'
									response = await TMDBAPI.discoverTVShowsByCountry(this.currentCountry, this.page, 'first_air_date.asc', extraParams)
								} else {
									response = await TMDBAPI.getUpcomingTVShows(this.page)
								}
								break
							default:
								if (this.currentCountry) {
									var extraParams = '&without_original_language=zh,ja,ko'
									if (this.currentYear !== 'all') {
										extraParams += '&first_air_date_year=' + this.currentYear
									}
									response = await TMDBAPI.discoverTVShowsByCountry(this.currentCountry, this.page, 'popularity.desc', extraParams)
								} else if (this.currentYear === 'all') {
									response = await TMDBAPI.getPopularTVShows(this.page)
								} else {
									response = await TMDBAPI.getPopularTVShowsByYear(this.currentYear, this.page)
								}
						}
					} else if (this.currentContentType === 'chinese') {
						switch (this.currentCategory) {
							case 'popular':
								if (this.currentYear === 'all') {
									response = await TMDBAPI.getChineseDramas(this.page)
								} else {
									response = await TMDBAPI.getChineseDramasByYear(this.currentYear, this.page)
								}
								break
							case 'top_rated':
								if (this.currentYear === 'all') {
									response = await TMDBAPI.getTopRatedChineseDramas(this.page)
								} else {
									response = await TMDBAPI.getTopRatedChineseDramasByYear(this.currentYear, this.page)
								}
								break
							case 'airing_today':
								response = await TMDBAPI.getAiringTodayChineseDramas(this.page)
								break
							case 'on_the_air':
								response = await TMDBAPI.getOnTheAirChineseDramas(this.page)
								break
							case 'upcoming':
								response = await TMDBAPI.getUpcomingChineseDramas(this.page)
								break
							default:
								if (this.currentYear === 'all') {
									response = await TMDBAPI.getChineseDramas(this.page)
								} else {
									response = await TMDBAPI.getChineseDramasByYear(this.currentYear, this.page)
								}
						}
					} else if (this.currentContentType === 'japanese') {
						switch (this.currentCategory) {
							case 'popular':
								if (this.currentYear === 'all') {
									response = await TMDBAPI.getJapaneseDramas(this.page)
								} else {
									response = await TMDBAPI.getJapaneseDramasByYear(this.currentYear, this.page)
								}
								break
							case 'top_rated':
								if (this.currentYear === 'all') {
									response = await TMDBAPI.getTopRatedJapaneseDramas(this.page)
								} else {
									response = await TMDBAPI.getTopRatedJapaneseDramasByYear(this.currentYear, this.page)
								}
								break
							case 'airing_today':
								response = await TMDBAPI.getAiringTodayJapaneseDramas(this.page)
								break
							case 'on_the_air':
								response = await TMDBAPI.getOnTheAirJapaneseDramas(this.page)
								break
							case 'upcoming':
								response = await TMDBAPI.getUpcomingJapaneseDramas(this.page)
								break
							default:
								if (this.currentYear === 'all') {
									response = await TMDBAPI.getJapaneseDramas(this.page)
								} else {
									response = await TMDBAPI.getJapaneseDramasByYear(this.currentYear, this.page)
								}
						}
					} else if (this.currentContentType === 'korean') {
						switch (this.currentCategory) {
							case 'popular':
								if (this.currentYear === 'all') {
									response = await TMDBAPI.getKoreanDramas(this.page)
								} else {
									response = await TMDBAPI.getKoreanDramasByYear(this.currentYear, this.page)
								}
								break
							case 'top_rated':
								if (this.currentYear === 'all') {
									response = await TMDBAPI.getTopRatedKoreanDramas(this.page)
								} else {
									response = await TMDBAPI.getTopRatedKoreanDramasByYear(this.currentYear, this.page)
								}
								break
							case 'airing_today':
								response = await TMDBAPI.getAiringTodayKoreanDramas(this.page)
								break
							case 'on_the_air':
								response = await TMDBAPI.getOnTheAirKoreanDramas(this.page)
								break
							case 'upcoming':
								response = await TMDBAPI.getUpcomingKoreanDramas(this.page)
								break
							default:
								if (this.currentYear === 'all') {
									response = await TMDBAPI.getKoreanDramas(this.page)
								} else {
									response = await TMDBAPI.getKoreanDramasByYear(this.currentYear, this.page)
								}
						}
					}
				}

				if (current !== this.requestNumber) return
    if (response && response.results) {
					var transformedData = this.transformApiData(response.results)

					if (this.page === 1) {
						this.rankingData = transformedData
					} else {
						this.rankingData = [...this.rankingData, ...transformedData]
					}

					this.hasMore = transformedData.length >= 20
				} else {
					this.error = '获取数据失败'
				}
			} catch (error) {
                if (current !== this.requestNumber) return
				console.error('加载排行数据失败:', error)
				this.error = '网络请求失败，请重试'
			} finally {
                if (current === this.requestNumber) this.loading = false

				uni.stopPullDownRefresh()
			}
		},

		transformApiData(data) {
			return data.map((item, index) => {

				var isMovie = this.currentContentType === 'movie'
				var isKorean = this.currentContentType === 'korean'

				var title = isMovie ? item.title : item.name
				var originalTitle = isMovie ? item.original_title : item.original_name
				var releaseDate = isMovie ? item.release_date : item.first_air_date
				var year = releaseDate ? new Date(releaseDate).getFullYear() : ''

				if (index === 0) {
					console.log('=== 数据转换调试 ===')
					console.log('分类:', this.currentCategory)
					console.log('内容类型:', this.currentContentType)
					console.log('原始数据:', item)
					console.log('releaseDate:', releaseDate)
				}

				var airDate = ''
				if (this.currentCategory === 'airing_today') {

					airDate = this.getTodayDate()
				} else if (this.currentCategory === 'now_playing') {

					airDate = releaseDate || ''
				} else {

					airDate = releaseDate || ''
				}

				if (index === 0) {
					console.log('计算后的 airDate:', airDate)
				}

				return {
					id: `${this.currentCategory}_${this.page}_${index}`,
					tmdbId: item.id,
					mediaType: isMovie ? 'movie' : 'tv',
					title: title || '未知标题',
					original_title: originalTitle || '',
					year: year || '',
					airDate: airDate,
					rating: item.vote_average ? item.vote_average.toFixed(1) : '',
					voteCount: item.vote_count || 0,
					popularity: item.popularity ? item.popularity.toFixed(1) : '0.0',
					genreIds: item.genre_ids || [],
					description: item.overview || '暂无简介',
					poster: item.poster_path ?
						`https://image.tmdb.org/t/p/w500${item.poster_path}` :
						'/app/mantoupt/static/placeholder.svg',
					status: item.status || '',
					contentType: this.currentContentType
				}
			})
		},

		loadMore() {
			this.page++
			this.loadRankingData()
		},

		refreshData() {
			this.resetData()
			this.loadRankingData()
		},

		onItemTap(item) {
			var movieId = item.tmdbId || item.id
			if (isNaN(parseInt(movieId))) {
				uni.showToast({
					title: '无效的影视ID',
					icon: 'error',
					duration: 2000
				})
				return
			}

			var contentType = item.contentType
			if (contentType === 'korean') {
				contentType = 'tv'
			}

			uni.navigateTo({
				url: `/pages/movie-detail/movie-detail?id=${movieId}&type=${contentType}`
			})
		},

		clearSearch() {
			this.searchKeyword = ''
			this.resetData()
			this.loadRankingData()
		},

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

		performTMDBSearch() {
			if (!this.searchKeyword.trim()) {
				uni.showToast({
					title: '请输入搜索关键词',
					icon: 'none'
				})
				return
			}

			uni.navigateTo({
				url: '/pages/tmdb-search/tmdb-search?keyword=' + encodeURIComponent(this.searchKeyword)
			})
		},

		getTodayDate() {
			var date = new Date()
			var year = date.getFullYear()
			var month = (date.getMonth() + 1).toString()
			var day = date.getDate().toString()

			if (month.length === 1) month = '0' + month
			if (day.length === 1) day = '0' + day
			return year + '-' + month + '-' + day
		},

		getDateDaysAfter(days) {
			var date = new Date()
			date.setDate(date.getDate() + days)
			var year = date.getFullYear()
			var month = (date.getMonth() + 1).toString()
			var day = date.getDate().toString()

			if (month.length === 1) month = '0' + month
			if (day.length === 1) day = '0' + day
			return year + '-' + month + '-' + day
		},

		goToSchedule() {
			uni.navigateTo({
				url: '/pages/schedule/schedule'
			})
		}
	}
}
</script>

<template>
  <section class="library">
    <header class="library-head">
      <h1>影视排行</h1>
      <div class="library-query">
        <Search :size="16" />
        <input v-model="searchKeyword" placeholder="搜索影视、演员" confirm-type="search" @confirm="performTMDBSearch"/>
        <a v-if="searchKeyword" href="#" aria-label="清空搜索" @click.prevent="clearSearch"><X :size="14" /></a>
      </div>
    </header>
    <div class="library-tabs">
      <a v-for="item in contentTypes" :key="item.key" href="#" :class="{active:currentContentType===item.key}" @click.prevent="selectContentType(item.key)">{{ item.name }}</a>
    </div>
    <div class="library-filter">
      <OptionPicker :model-value="currentCategory" :options="categoryOptions" label="榜单" @change="selectCategory" />
      <OptionPicker :model-value="currentGenre || ''" :options="genreOptions" label="类型" @change="val => selectGenre(Number(val) || null)" />
      <OptionPicker v-if="['tv','movie'].includes(currentContentType)" :model-value="currentCountry || ''" :options="countryOptions" label="地区" @change="val => selectCountry(val || null)" />
      <OptionPicker v-if="['top_rated','popular'].includes(currentCategory)" :model-value="currentYear" :options="years" label="年份" @change="onYearChange" />
    </div>
    <div v-if="error" class="lib-state">{{ error }}<a href="#" class="secondary" @click.prevent="loadRankingData">重试</a></div>
    <div v-else-if="!rankingData.length" class="lib-state">{{ loading ? '正在加载…' : '暂无内容' }}</div>
    <div v-else class="cover-grid">
      <ListItem v-for="item in rankingData" :key="item.id" :item="item" @item-tap="onItemTap" @item-longpress="copyTitle" />
    </div>
    <LoadingMore :loading="loading" :has-more="hasMore" :data-length="rankingData.length" />
  </section>
</template>
