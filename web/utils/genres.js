/**
 * @file utils/genres.js
 * @description 影视类型全局管理模块
 *
 * 功能说明：
 * 1. 从 TMDB API 动态获取电影和电视剧的类型列表
 * 2. 全局缓存类型数据，避免重复请求
 * 3. 提供统一的类型查询接口
 * 4. 支持类型ID到名称的转换
 *
 * 使用方式：
 * import { GenresManager } from '@/utils/genres.js'
 *
 * // 获取所有类型
 * const allGenres = await GenresManager.getAllGenres()
 *
 * // 根据ID获取类型名称
 * const genreName = GenresManager.getGenreName(28)  // "动作"
 *
 * // 批量获取类型名称
 * const genreNames = GenresManager.getGenreNames([28, 35])  // ["动作", "喜剧"]
 *
 * @author 系统自动生成
 * @version 1.0.0
 */

import { TMDBAPI } from './api.js'

/**
 * 全局类型缓存
 * 存储电影、电视剧和合并后的所有类型
 */
var genresCache = {
	movie: null,      // 电影类型列表
	tv: null,         // 电视剧类型列表
	all: null,        // 合并后的所有类型
	loading: false,   // 是否正在加载
	loadPromise: null // 加载Promise，用于防止并发请求
}

/**
 * 类型管理器
 * 提供类型数据的加载、查询、转换等功能
 */
export var GenresManager = {
	/**
	 * 获取所有类型（电影 + 电视剧）
	 * 自动处理缓存和并发请求
	 *
	 * @returns {Promise<Array>} 类型列表数组
	 */
	async getAllGenres() {
		// 如果已有缓存，直接返回
		if (genresCache.all && genresCache.all.length > 0) {
			return genresCache.all
		}

		// 如果正在加载，等待当前的加载完成
		if (genresCache.loading && genresCache.loadPromise) {
			return genresCache.loadPromise
		}

		// 开始加载
		genresCache.loading = true
		genresCache.loadPromise = this._loadGenresFromAPI()

		try {
			var result = await genresCache.loadPromise
			return result
		} finally {
			genresCache.loading = false
			genresCache.loadPromise = null
		}
	},

	/**
	 * 从 TMDB API 加载类型列表（内部方法）
	 * @private
	 */
	async _loadGenresFromAPI() {
		try {
			console.log('开始加载影视类型列表...')

			// 并行请求电影和电视剧类型列表
			var movieGenresPromise = TMDBAPI.getMovieGenres()
			var tvGenresPromise = TMDBAPI.getTVGenres()

			var responses = await Promise.all([movieGenresPromise, tvGenresPromise])
			var movieGenresResponse = responses[0]
			var tvGenresResponse = responses[1]

			// 提取类型数组
			var movieGenres = movieGenresResponse && movieGenresResponse.genres ? movieGenresResponse.genres : []
			var tvGenres = tvGenresResponse && tvGenresResponse.genres ? tvGenresResponse.genres : []

			console.log('电影类型:', movieGenres.length, '个')
			console.log('电视剧类型:', tvGenres.length, '个')

			// 合并类型列表（使用 Map 去重）
			var genresMap = {}

			// 添加电影类型
			for (var i = 0; i < movieGenres.length; i++) {
				var genre = movieGenres[i]
				genresMap[genre.id] = genre
			}

			// 添加电视剧类型（可能有重复的ID，但TV的名称可能不同）
			for (var j = 0; j < tvGenres.length; j++) {
				var genre = tvGenres[j]
				// 如果ID已存在且是电视剧专属类型（ID >= 10759），优先使用电视剧的名称
				if (genresMap[genre.id] && genre.id >= 10759) {
					genresMap[genre.id] = genre
				} else if (!genresMap[genre.id]) {
					genresMap[genre.id] = genre
				}
			}

			// 转换为数组
			var allGenres = []
			for (var id in genresMap) {
				if (genresMap.hasOwnProperty(id)) {
					allGenres.push(genresMap[id])
				}
			}

			// 缓存结果
			genresCache.movie = movieGenres
			genresCache.tv = tvGenres
			genresCache.all = allGenres

			console.log('成功加载并缓存类型列表，共', allGenres.length, '个类型')
			console.log('类型列表:', allGenres.map(function(g) { return g.id + ':' + g.name }).join(', '))

			return allGenres
		} catch (error) {
			console.error('加载类型列表失败:', error)
			// 返回空数组，避免程序崩溃
			genresCache.all = []
			return []
		}
	},

	/**
	 * 获取电影类型列表
	 * @returns {Promise<Array>} 电影类型列表
	 */
	async getMovieGenres() {
		await this.getAllGenres()
		return genresCache.movie || []
	},

	/**
	 * 获取电视剧类型列表
	 * @returns {Promise<Array>} 电视剧类型列表
	 */
	async getTVGenres() {
		await this.getAllGenres()
		return genresCache.tv || []
	},

	/**
	 * 根据类型ID获取类型名称
	 *
	 * @param {Number} genreId - 类型ID
	 * @returns {String} 类型名称，找不到返回'未知'
	 *
	 * @example
	 * GenresManager.getGenreName(28)     // "动作"
	 * GenresManager.getGenreName(10764)  // "真人秀"
	 */
	getGenreName(genreId) {
		if (!genresCache.all || genresCache.all.length === 0) {
			return '未知'
		}

		var genre = null
		for (var i = 0; i < genresCache.all.length; i++) {
			if (genresCache.all[i].id === genreId) {
				genre = genresCache.all[i]
				break
			}
		}

		return genre ? genre.name : '未知'
	},

	/**
	 * 批量获取类型名称
	 *
	 * @param {Array} genreIds - 类型ID数组
	 * @returns {Array} 类型名称数组，过滤掉"未知"
	 *
	 * @example
	 * GenresManager.getGenreNames([28, 35, 10764])  // ["动作", "喜剧", "真人秀"]
	 */
	getGenreNames(genreIds) {
		if (!genreIds || genreIds.length === 0) {
			return []
		}

		var names = []
		for (var i = 0; i < genreIds.length; i++) {
			var name = this.getGenreName(genreIds[i])
			if (name !== '未知') {
				names.push(name)
			}
		}

		return names
	},

	/**
	 * 清空缓存（用于刷新数据）
	 */
	clearCache() {
		genresCache.movie = null
		genresCache.tv = null
		genresCache.all = null
		genresCache.loading = false
		genresCache.loadPromise = null
		console.log('类型缓存已清空')
	},

	/**
	 * 预加载类型数据
	 * 在应用启动时调用，提前加载类型列表
	 */
	async preload() {
		return this.getAllGenres()
	}
}
