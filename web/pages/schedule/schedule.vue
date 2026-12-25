<script>
import { TMDBAPI } from '../../utils/api.js'
import ListItem from '../../components/list-item.vue'
import OptionPicker from '../../components/OptionPicker.vue'

export default {
	name: 'SchedulePage',
	components: {
		ListItem,
		OptionPicker
	},

	computed: {
    selectedDay() { return this.dateList.find(day => day.date === this.expandedDate) },
    entries() {
      const fields = { movie: 'movies', tv: 'tvShows', reality: 'reality', anime: 'anime' }
      return this.selectedDay?.[fields[this.currentContentType]] || []
    },
    countryOptions() {
      const list = [['CN', '中国'], ['JP', '日本']]
      if (this.currentContentType !== 'anime') list.push(['KR', '韩国'])
      return list
    }
  },
  data() {
		return {
			currentContentType: 'anime',  // 当前内容类型: anime | reality | tv | movie（默认动漫）
			selectedCountry: 'JP',  // 当前选中的国家（单选，动漫默认日本）
			loading: false,
			error: '',
			dateList: [],  // 日期列表
			expandedDate: null,  // 当前展开的日期
		}
	},

	onLoad(options) {

		if (options && options.type) {
			this.currentContentType = options.type

			if (options.type === 'anime') {
				this.selectedCountry = 'JP'
			} else if (options.type === 'reality') {
				this.selectedCountry = 'CN'
			}
		}

		this.updatePageTitle()

		this.initDateList()

		var today = this.getTodayDate()

		var todayExists = false
		for (var i = 0; i < this.dateList.length; i++) {
			if (this.dateList[i].date === today) {
				todayExists = true
				break
			}
		}
		if (todayExists) {
			this.expandedDate = today
			this.loadDateContent(today)
		}
	},

	onPullDownRefresh() {
		this.refreshData()
	},

	methods: {

		updatePageTitle() {
			var title = '📅 播放日程'
			if (this.currentContentType === 'anime') {
				title = '📅 新番日程'
			} else if (this.currentContentType === 'reality') {
				title = '📅 真人秀日程'
			}
			uni.setNavigationBarTitle({
				title: title
			})
		},

		initDateList() {
			var dateList = []
			var today = new Date()
			var currentDay = today.getDay() // 0(周日) - 6(周六)

			var diff = currentDay === 0 ? -6 : 1 - currentDay
			var monday = new Date(today)
			monday.setDate(today.getDate() + diff)

			for (var i = 0; i < 7; i++) {
				var date = new Date(monday)
				date.setDate(monday.getDate() + i)

				var dateStr = this.formatDate(date)
				var todayStr = this.formatDate(today)
				var isToday = dateStr === todayStr
				var isPast = date < today && !isToday

				dateList.push({
					date: dateStr,
					displayDate: this.getDisplayDate(date),
					weekday: this.getWeekday(date),
					isToday: isToday,
					isPast: isPast,
					loading: false,
					movies: [],
					tvShows: [],
					anime: [],
					reality: [],
					movieCount: 0,
					tvCount: 0,
					animeCount: 0,
					realityCount: 0
				})
			}

			this.dateList = dateList
		},

		formatDate(date) {
			var year = date.getFullYear()
			var month = (date.getMonth() + 1).toString()
			var day = date.getDate().toString()
			if (month.length === 1) month = '0' + month
			if (day.length === 1) day = '0' + day
			return year + '-' + month + '-' + day
		},

		getDisplayDate(date) {
			var month = date.getMonth() + 1
			var day = date.getDate()
			return month + '/' + day
		},

		getWeekday(date) {
			var weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
			return weekdays[date.getDay()]
		},

		getTodayDate() {
			return this.formatDate(new Date())
		},

		selectCountry(countryCode) {

			if (this.selectedCountry === countryCode) {
				return
			}

			this.selectedCountry = countryCode

			this.clearAllDateData()

			if (this.expandedDate) {
				this.loadDateContent(this.expandedDate)
			}
		},

		selectContentType(type) {

			if (this.currentContentType === type) {
				return
			}

			this.currentContentType = type

			this.updatePageTitle()

			if (type === 'anime') {

				this.selectedCountry = 'JP'
			} else if (type === 'reality') {

				this.selectedCountry = 'CN'
			}

			this.clearAllDateData()

			if (this.expandedDate) {
				this.loadDateContent(this.expandedDate)
			}
		},

		clearAllDateData() {
			for (var i = 0; i < this.dateList.length; i++) {
				this.dateList[i].movies = []
				this.dateList[i].tvShows = []
				this.dateList[i].anime = []
				this.dateList[i].reality = []
				this.dateList[i].movieCount = 0
				this.dateList[i].tvCount = 0
				this.dateList[i].animeCount = 0
				this.dateList[i].realityCount = 0
			}
		},

		toggleDate(date) {
			if (this.expandedDate === date) {

				this.expandedDate = null
			} else {

				this.expandedDate = date

				this.loadDateContent(date)
			}
		},

		async loadDateContent(date) {

			var dateItem = null
			for (var i = 0; i < this.dateList.length; i++) {
				if (this.dateList[i].date === date) {
					dateItem = this.dateList[i]
					break
				}
			}

			if (!dateItem) return

			if (this.currentContentType === 'movie' && dateItem.movies.length > 0) {
				return
			}
			if (this.currentContentType === 'tv' && dateItem.tvShows.length > 0) {
				return
			}
			if (this.currentContentType === 'anime' && dateItem.anime && dateItem.anime.length > 0) {
				return
			}
			if (this.currentContentType === 'reality' && dateItem.reality && dateItem.reality.length > 0) {
				return
			}

			dateItem.loading = true

			try {

				var movies = dateItem.movies || []
				var tvShows = dateItem.tvShows || []
				var animeList = dateItem.anime || []
				var realityList = dateItem.reality || []

				if (this.currentContentType === 'movie' && movies.length === 0) {
					movies = await this.loadMoviesForDate(date)
				}

				if (this.currentContentType === 'tv' && tvShows.length === 0) {
					tvShows = await this.loadTVShowsForDate(date)
				}

				if (this.currentContentType === 'anime' && animeList.length === 0) {
					animeList = await this.loadAnimeForDate(date)
				}

				if (this.currentContentType === 'reality' && realityList.length === 0) {
					realityList = await this.loadRealityForDate(date)
				}

				dateItem.movies = movies
				dateItem.tvShows = tvShows
				dateItem.anime = animeList
				dateItem.reality = realityList
				dateItem.movieCount = movies.length
				dateItem.tvCount = tvShows.length
				dateItem.animeCount = animeList.length
				dateItem.realityCount = realityList.length

			} catch (error) {
				console.error('加载日期内容失败:', error)
				uni.showToast({
					title: '加载失败',
					icon: 'none',
					duration: 2000
				})
			} finally {
				dateItem.loading = false
			}
		},

		async loadMoviesForDate(date) {
			try {
				var allResults = []
				var page = 1
				var totalPages = 1

				while (page <= totalPages && page <= 5) {  // 最多加载5页，避免请求过多
					var url = TMDBAPI.baseUrl + '/discover/movie?language=zh-CN' +
						'&region=CN' +
						'&primary_release_date.gte=' + date +
						'&primary_release_date.lte=' + date +
						'&with_origin_country=' + this.selectedCountry +
						'&sort_by=popularity.desc' +
						'&page=' + page

					var response = await TMDBAPI.request(url)

					if (response && response.results) {
						allResults = allResults.concat(response.results)
						totalPages = response.total_pages || 1
						page++
					} else {
						break
					}
				}

				return allResults.map(function(item) {
					return {
						id: 'movie_' + item.id + '_' + date,
						tmdbId: item.id,
						mediaType: 'movie',
						title: item.title || '未知标题',
						original_title: item.original_title || '',
						poster: item.poster_path ?
							'https://image.tmdb.org/t/p/w500' + item.poster_path :
							'/app/mantoupt/static/placeholder.svg',
						rating: item.vote_average ? item.vote_average.toFixed(1) : '',
						voteCount: item.vote_count || 0,
						popularity: item.popularity ? item.popularity.toFixed(1) : '0.0',
						genreIds: item.genre_ids || [],
						description: item.overview || '暂无简介',
						airDate: date,
						year: date ? date.split('-')[0] : '',
						contentType: 'movie'
					}
				})
			} catch (error) {
				console.error('加载电影失败:', error)
				return []
			}
		},

		async loadTVShowsForDate(date) {
			try {
				var allResults = []
				var page = 1
				var totalPages = 1

				while (page <= totalPages && page <= 5) {  // 最多加载5页，避免请求过多
					var url = TMDBAPI.baseUrl + '/discover/tv?language=zh-CN' +
						'&air_date.gte=' + date +
						'&air_date.lte=' + date +
						'&with_origin_country=' + this.selectedCountry +
						'&without_genres=16,10764' +
						'&sort_by=popularity.desc' +
						'&page=' + page

					var response = await TMDBAPI.request(url)

					if (response && response.results) {
						allResults = allResults.concat(response.results)
						totalPages = response.total_pages || 1
						page++
					} else {
						break
					}
				}

				return allResults.map(function(item) {
					return {
						id: 'tv_' + item.id + '_' + date,
						tmdbId: item.id,
						mediaType: 'tv',
						title: item.name || '未知标题',
						original_title: item.original_name || '',
						poster: item.poster_path ?
							'https://image.tmdb.org/t/p/w500' + item.poster_path :
							'/app/mantoupt/static/placeholder.svg',
						rating: item.vote_average ? item.vote_average.toFixed(1) : '',
						voteCount: item.vote_count || 0,
						popularity: item.popularity ? item.popularity.toFixed(1) : '0.0',
						genreIds: item.genre_ids || [],
						description: item.overview || '暂无简介',
						airDate: date,
						year: item.first_air_date ? item.first_air_date.split('-')[0] : '',
						contentType: 'tv'
					}
				})
			} catch (error) {
				console.error('加载电视剧失败:', error)
				return []
			}
		},

		async loadAnimeForDate(date) {
			try {
				var allResults = []
				var page = 1
				var totalPages = 1

				while (page <= totalPages && page <= 3) {  // 最多加载3页
					var url = TMDBAPI.baseUrl + '/discover/tv?language=zh-CN' +
						'&air_date.gte=' + date +
						'&air_date.lte=' + date +
						'&with_origin_country=' + this.selectedCountry +
						'&with_genres=16' +
						'&sort_by=popularity.desc' +
						'&page=' + page

					var response = await TMDBAPI.request(url)

					if (response && response.results) {
						allResults = allResults.concat(response.results)
						totalPages = response.total_pages || 1
						page++
					} else {
						break
					}
				}

				return allResults.map(function(item) {
					return {
						id: 'anime_' + item.id + '_' + date,
						tmdbId: item.id,
						mediaType: 'tv',
						title: item.name || '未知标题',
						original_title: item.original_name || '',
						poster: item.poster_path ?
							'https://image.tmdb.org/t/p/w500' + item.poster_path :
							'/app/mantoupt/static/placeholder.svg',
						rating: item.vote_average ? item.vote_average.toFixed(1) : '',
						voteCount: item.vote_count || 0,
						popularity: item.popularity ? item.popularity.toFixed(1) : '0.0',
						genreIds: item.genre_ids || [],
						description: item.overview || '暂无简介',
						airDate: date,
						year: item.first_air_date ? item.first_air_date.split('-')[0] : '',
						contentType: 'tv'
					}
				})
			} catch (error) {
				console.error('加载动漫失败:', error)
				return []
			}
		},

		async loadRealityForDate(date) {
			try {
				var allResults = []
				var page = 1
				var totalPages = 1

				while (page <= totalPages && page <= 3) {  // 最多加载3页
					var url = TMDBAPI.baseUrl + '/discover/tv?language=zh-CN' +
						'&air_date.gte=' + date +
						'&air_date.lte=' + date +
						'&with_origin_country=' + this.selectedCountry +
						'&with_genres=10764' +
						'&sort_by=popularity.desc' +
						'&page=' + page

					var response = await TMDBAPI.request(url)

					if (response && response.results) {
						allResults = allResults.concat(response.results)
						totalPages = response.total_pages || 1
						page++
					} else {
						break
					}
				}

				return allResults.map(function(item) {
					return {
						id: 'reality_' + item.id + '_' + date,
						tmdbId: item.id,
						mediaType: 'tv',
						title: item.name || '未知标题',
						original_title: item.original_name || '',
						poster: item.poster_path ?
							'https://image.tmdb.org/t/p/w500' + item.poster_path :
							'/app/mantoupt/static/placeholder.svg',
						rating: item.vote_average ? item.vote_average.toFixed(1) : '',
						voteCount: item.vote_count || 0,
						popularity: item.popularity ? item.popularity.toFixed(1) : '0.0',
						genreIds: item.genre_ids || [],
						description: item.overview || '暂无简介',
						airDate: date,
						year: item.first_air_date ? item.first_air_date.split('-')[0] : '',
						contentType: 'tv'
					}
				})
			} catch (error) {
				console.error('加载真人秀失败:', error)
				return []
			}
		},

		refreshData() {
			this.initDateList()
			if (this.expandedDate) {
				this.loadDateContent(this.expandedDate)
			}
			uni.stopPullDownRefresh()
		},

		loadScheduleData() {
			this.error = ''
			this.initDateList()
		},

		onItemTap(item) {
			var movieId = item.tmdbId || item.id
			var type = item.mediaType || 'movie'

			uni.navigateTo({
				url: '/pages/movie-detail/movie-detail?id=' + movieId + '&type=' + type
			})
		},

		copyTitle(title) {
			uni.setClipboardData({
				data: title,
				success: function() {
					uni.showToast({
						title: '标题已复制',
						icon: 'success',
						duration: 1500
					})
				},
				fail: function() {
					uni.showToast({
						title: '复制失败',
						icon: 'none',
						duration: 1500
					})
				}
			})
		},

		getDateItemCount(dateItem) {
			if (this.currentContentType === 'movie') {
				return dateItem.movieCount || 0
			} else if (this.currentContentType === 'tv') {
				return dateItem.tvCount || 0
			} else if (this.currentContentType === 'anime') {
				return dateItem.animeCount || 0
			} else if (this.currentContentType === 'reality') {
				return dateItem.realityCount || 0
			}
			return 0
		},

		shouldShowEmpty(dateItem) {

			if (this.currentContentType === 'movie') {

				return !dateItem.movies || dateItem.movies.length === 0
			} else if (this.currentContentType === 'tv') {

				return !dateItem.tvShows || dateItem.tvShows.length === 0
			} else if (this.currentContentType === 'anime') {

				return !dateItem.anime || dateItem.anime.length === 0
			} else if (this.currentContentType === 'reality') {

				return !dateItem.reality || dateItem.reality.length === 0
			}

			return false
		}
	}
}
</script>

<template>
  <section class="library">
    <header class="library-head">
      <h1>播放日程</h1>
      <OptionPicker :model-value="selectedCountry" :options="countryOptions" label="选择地区" @change="selectCountry" />
    </header>
    <div class="library-tabs">
      <a v-for="[key,name] in [['anime','动漫'],['reality','真人秀'],['tv','电视剧'],['movie','电影']]" :key="key" href="#"
        :class="{active:currentContentType===key}" @click.prevent="selectContentType(key)">{{ name }}</a>
    </div>
    <div class="week">
      <a v-for="day in dateList" :key="day.date" href="#" @click.prevent="toggleDate(day.date)"
        :class="{active:expandedDate===day.date,today:day.isToday}">
        {{ day.weekday }}<strong>{{ day.displayDate }}</strong>
      </a>
    </div>
    <div v-if="error" class="lib-state">{{ error }} <a href="#" @click.prevent="loadScheduleData">重试</a></div>
    <div v-else-if="selectedDay">
      <div v-if="selectedDay.loading || !entries.length" class="lib-state">{{ selectedDay.loading ? '正在加载…' : '当日暂无排期' }}</div>
      <div v-else class="cover-grid">
        <ListItem v-for="item in entries" :key="item.id" :item="item" @item-tap="onItemTap" @item-longpress="copyTitle" />
      </div>
    </div>
  </section>
</template>
