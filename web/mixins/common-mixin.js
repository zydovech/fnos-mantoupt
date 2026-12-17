// 通用混入，包含常用的方法和数据
export const commonMixin = {
	data() {
		return {
			searchKeyword: '',
			currentYear: new Date().getFullYear(),
			yearIndex: 0,
			page: 1,
			hasMore: true,
			loading: false,
			error: '',
			years: []
		}
	},

	methods: {
		// 初始化年份列表
		initYears() {
			const currentYear = new Date().getFullYear()
			const years = []

			// 添加"全部年份"选项
			years.push({
				value: 'all',
				name: '全部年份'
			})

			// 生成从1900年到当前年份+1年的年份列表
			for (let year = currentYear + 1; year >= 1900; year--) {
				years.push({
					value: year,
					name: year + '年'
				})
			}

			this.years = years
		},

		// 年份选择器变化
		onYearChange(e) {
			const index = e.detail.value
			const selectedYear = this.years[index].value
			if (this.currentYear !== selectedYear) {
				this.currentYear = selectedYear
				this.yearIndex = index
				this.resetData()
				this.loadData()
			}
		},

		// 清空搜索
		clearSearch() {
			this.searchKeyword = ''
			this.resetData()
			this.loadData()
		},

		// 重置数据
		resetData() {
			this.page = 1
			this.hasMore = true
			this.error = ''
		},

		// 格式化投票数量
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

		// 获取类型名称
		getGenreName(genreId) {
			if (!this.genres || !Array.isArray(this.genres)) return '未知'
			const genre = this.genres.find(g => g.id === genreId)
			return genre ? genre.name : '未知'
		},

		// 获取类型名称列表
		getGenreNames(genreIds) {
			if (!genreIds || genreIds.length === 0) return []
			return genreIds.map(id => this.getGenreName(id)).filter(name => name !== '未知')
		},

		// 获取类型标签的CSS类名
		getGenreTagClass(genreName) {
			const colorMap = {
				// 电影和电视剧通用类型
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
				'西部': 'genre-western',
				// 电视剧专属类型（从TMDB API动态获取的类型名称）
				'动作冒险': 'genre-action-adventure',
				'Action & Adventure': 'genre-action-adventure',
				'儿童': 'genre-kids',
				'Kids': 'genre-kids',
				'新闻': 'genre-news',
				'News': 'genre-news',
				'真人秀': 'genre-reality',
				'Reality': 'genre-reality',
				'科幻奇幻': 'genre-scifi-fantasy',
				'Sci-Fi & Fantasy': 'genre-scifi-fantasy',
				'肥皂剧': 'genre-soap',
				'Soap': 'genre-soap',
				'脱口秀': 'genre-talk',
				'Talk': 'genre-talk',
				'战争政治': 'genre-war-politics',
				'War & Politics': 'genre-war-politics'
			}
			return colorMap[genreName] || 'genre-default'
		}
	}
}
