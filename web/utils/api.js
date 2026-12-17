/**
 * @file utils/api.js
 * @description TMDB API 服务层 - 封装所有与 TMDB（The Movie Database）交互的接口
 *
 * 功能概述：
 * 1. 电影数据：热门、高分、正在热映、即将上映
 * 2. 电视剧数据：热门、高分、今日播出、正在更新、即将上映
 * 3. 韩剧数据：使用电视剧接口 + 韩语筛选
 * 4. 详情数据：电影/电视剧详情、演员、视频、推荐等
 * 5. 搜索功能：电影搜索、电视剧搜索
 * 6. 配置数据：类别列表、国家列表
 *
 * API策略：
 * - 统一使用 /discover API，提供最大灵活性
 * - 支持类别、国家、年份、时间范围等多维度筛选
 * - 所有请求使用中文语言（language=zh-CN）
 *
 * @author 系统自动生成
 * @version 1.0.0
 */

import { getConfig } from '../config/api-config.js';

const config = getConfig();

/**
 * TMDB API 服务类
 * 提供所有与 TMDB 交互的静态方法
 *
 * @class TMDBAPI
 * @static
 */
export class TMDBAPI {
  /**
   * 获取 TMDB API 基础 URL
   * @returns {String} API基础URL，例如：https://api.themoviedb.org/3
   */
  static get baseUrl() {
    return config.tmdb.baseUrl;
  }

  /**
   * 获取 TMDB 图片基础 URL
   * @returns {String} 图片基础URL，例如：https://image.tmdb.org/t/p/
   */
  static get imageBaseUrl() {
    return config.tmdb.imageBaseUrl;
  }

  // ==================== 电影相关接口 ====================

  /**
   * 获取正在热映的电影（近30天内上映）
   *
   * @param {Number} page - 页码，默认为1
   * @returns {Promise<Object>} 返回电影列表数据
   *
   * @description
   * 使用 discover API 筛选近30天内上映的电影
   * - 时间范围：今天往前推30天
   * - 排序方式：按热度降序（popularity.desc）
   * - 语言：中文（zh-CN）
   * - 地区：中国（CN）
   *
   * @example
   * const movies = await TMDBAPI.getNowPlayingMovies(1)
   * // 返回格式：
   * // {
   * //   page: 1,
   * //   results: [{id, title, release_date, poster_path, ...}],
   * //   total_pages: 100,
   * //   total_results: 2000
   * // }
   */
  static async getNowPlayingMovies(page = 1) {
    const today = this.getTodayDate();
    const thirtyDaysAgo = this.getDateDaysAgo(30);
    const url = this.baseUrl + '/discover/movie?primary_release_date.gte=' + thirtyDaysAgo +
      '&primary_release_date.lte=' + today +
      '&page=' + page + '&language=zh-CN&region=CN&sort_by=popularity.desc';
    return this.request(url);
  }

  /**
   * 获取热门电影
   *
   * @param {Number} page - 页码，默认为1
   * @returns {Promise<Object>} 返回电影列表数据
   *
   * @description
   * 按热度排序的电影列表，不限制上映时间
   * - 排序方式：按热度降序（popularity.desc）
   * - 包含所有年份的电影
   *
   * @example
   * const movies = await TMDBAPI.getPopularMovies(1)
   */
  static async getPopularMovies(page = 1) {
    const url = this.baseUrl + '/discover/movie?sort_by=popularity.desc&page=' + page + '&language=zh-CN&region=CN';
    return this.request(url);
  }

  /**
   * 获取指定年份的热门电影
   *
   * @param {Number} year - 年份，例如：2024
   * @param {Number} page - 页码，默认为1
   * @returns {Promise<Object>} 返回该年份的热门电影列表
   *
   * @description
   * 筛选指定年份上映的热门电影
   * - 筛选条件：primary_release_year
   * - 排序方式：按热度降序
   *
   * @example
   * const movies2024 = await TMDBAPI.getPopularMoviesByYear(2024, 1)
   */
  static async getPopularMoviesByYear(year, page = 1) {
    const url = this.baseUrl + '/discover/movie?primary_release_year=' + year +
      '&sort_by=popularity.desc&page=' + page + '&language=zh-CN&region=CN';
    return this.request(url);
  }

  /**
   * 获取即将上映的电影（明天及之后）
   *
   * @param {Number} page - 页码，默认为1
   * @returns {Promise<Object>} 返回即将上映的电影列表
   *
   * @description
   * 筛选还未上映的电影（上映日期在明天及之后）
   * - 时间范围：明天开始往后
   * - 排序方式：按上映日期升序（最近要上映的在前）
   *
   * @example
   * const upcomingMovies = await TMDBAPI.getUpcomingMovies(1)
   */
  static async getUpcomingMovies(page = 1) {
    const tomorrow = this.getDateDaysAfter(1);
    const url = this.baseUrl + '/discover/movie?primary_release_date.gte=' + tomorrow +
      '&page=' + page + '&language=zh-CN&region=CN&sort_by=primary_release_date.asc';
    return this.request(url);
  }

  /**
   * 获取高分电影（Top Rated）
   *
   * @param {Number} page - 页码，默认为1
   * @returns {Promise<Object>} 返回高分电影列表
   *
   * @description
   * 按评分排序的电影列表
   * - 排序方式：按评分降序（vote_average.desc）
   * - 筛选条件：至少500个评分（确保评分可信度）
   *
   * @example
   * const topMovies = await TMDBAPI.getTopRatedMovies(1)
   */
  static async getTopRatedMovies(page = 1) {
    const url = this.baseUrl + '/discover/movie?sort_by=vote_average.desc&vote_count.gte=500&page=' + page + '&language=zh-CN&region=CN';
    return this.request(url);
  }

  /**
   * 获取指定年份的高分电影
   *
   * @param {Number} year - 年份，例如：2023
   * @param {Number} page - 页码，默认为1
   * @returns {Promise<Object>} 返回该年份的高分电影列表
   *
   * @description
   * 筛选指定年份的高分电影
   * - 筛选条件：primary_release_year + 至少100个评分
   * - 排序方式：按评分降序
   *
   * @example
   * const top2023 = await TMDBAPI.getTopRatedMoviesByYear(2023, 1)
   */
  static async getTopRatedMoviesByYear(year, page = 1) {
    const url = this.baseUrl + '/discover/movie?primary_release_year=' + year +
      '&sort_by=vote_average.desc&vote_count.gte=100&page=' + page + '&language=zh-CN&region=CN';
    return this.request(url);
  }

  /**
   * 获取今日热门电影（Trending）
   * 使用 TMDB Trending API，获取今天热度飙升的电影
   * 相比 Popular，能更快反映新作品的热度变化
   *
   * @param {Number} page - 页码，默认1
   * @returns {Promise} 返回今日热门电影列表
   *
   * @example
   * const trendingToday = await TMDBAPI.getTrendingMoviesDay(1)
   */
  static async getTrendingMoviesDay(page = 1) {
    const url = this.baseUrl + '/trending/movie/day?language=zh-CN&page=' + page;
    return this.request(url);
  }

  /**
   * 获取本周热门电影（Trending）
   * 使用 TMDB Trending API，获取本周热度飙升的电影
   * 相比 Popular，能更快反映新作品的热度变化
   *
   * @param {Number} page - 页码，默认1
   * @returns {Promise} 返回本周热门电影列表
   *
   * @example
   * const trendingWeek = await TMDBAPI.getTrendingMoviesWeek(1)
   */
  static async getTrendingMoviesWeek(page = 1) {
    const url = this.baseUrl + '/trending/movie/week?language=zh-CN&page=' + page;
    return this.request(url);
  }


  /**
   * 获取电影详情（包含演员、视频、推荐等）
   *
   * @param {Number} id - 电影ID
   * @returns {Promise<Object>} 返回完整的电影详情数据
   *
   * @description
   * 获取电影的详细信息，包括：
   * - 基本信息：标题、简介、上映日期、评分等
   * - credits：演员和制作人员信息
   * - videos：预告片和花絮视频
   * - similar：相似电影
   * - recommendations：推荐电影
   *
   * @example
   * const movie = await TMDBAPI.getMovieDetails(550)  // Fight Club
   * // 返回格式：
   * // {
   * //   id: 550,
   * //   title: "搏击俱乐部",
   * //   overview: "...",
   * //   release_date: "1999-10-15",
   * //   vote_average: 8.4,
   * //   credits: {cast: [...], crew: [...]},
   * //   videos: {results: [...]},
   * //   similar: {results: [...]},
   * //   recommendations: {results: [...]}
   * // }
   */
  static async getMovieDetails(id) {
    const url = this.baseUrl + '/movie/' + id + '?language=zh-CN&append_to_response=credits,videos,similar,recommendations';
    return this.request(url);
  }

  // 获取电影推荐
  static async getMovieRecommendations(id, page = 1) {
    const url = this.baseUrl + '/movie/' + id + '/recommendations?page=' + page + '&language=zh-CN';
    return this.request(url);
  }

  /**
   * 获取电影所属的列表
   *
   * @param {Number} movieId - 电影ID
   * @param {Number} page - 页码，默认为1
   * @returns {Promise<Object>} 返回电影所属列表数据
   *
   * @description
   * 获取某部电影被添加到哪些用户创建的列表中，包括：
   * - name：列表名称
   * - description：列表描述
   * - item_count：列表中的电影数量
   * - favorite_count：列表的收藏数
   * - list_type：列表类型
   *
   * @example
   * const lists = await TMDBAPI.getMovieLists(550)
   * // {results: [{name: "Best Movies", item_count: 25, ...}], total_results: 10}
   */
  static async getMovieLists(movieId, page = 1) {
    const url = this.baseUrl + '/movie/' + movieId + '/lists?page=' + page + '&language=zh-CN';
    return this.request(url);
  }

  /**
   * 获取列表详情
   *
   * @param {String|Number} listId - 列表ID
   * @returns {Promise<Object>} 返回列表详细信息
   *
   * @description
   * 获取指定列表的详细信息，包括：
   * - name：列表名称
   * - description：列表描述
   * - items：列表中的所有电影/电视剧
   * - created_by：创建者信息
   * - item_count：列表中的项目数量
   * - favorite_count：收藏数
   *
   * @example
   * const listDetail = await TMDBAPI.getListDetails(1234)
   * // {name: "Best Movies", items: [...], item_count: 25, ...}
   */
  static async getListDetails(listId) {
    const url = this.baseUrl + '/list/' + listId + '?language=zh-CN';
    return this.request(url);
  }

  /**
   * 获取电影的上映日期和分级信息
   *
   * @param {Number} movieId - 电影ID
   * @returns {Promise<Object>} 返回不同国家/地区的上映日期和分级信息
   *
   * @description
   * 获取电影在不同国家/地区的发行信息，包括：
   * - iso_3166_1：国家/地区代码（US、CN、JP等）
   * - release_dates：该地区的发行日期列表
   *   - certification：内容分级（R、PG-13、12+等）
   *   - release_date：上映日期
   *   - type：发行类型（1-首映 2-限定 3-院线 4-数字 5-实体 6-电视）
   *
   * 发行类型说明：
   * - 1: Premiere（首映礼）
   * - 2: Theatrical (limited)（限定院线）
   * - 3: Theatrical（院线上映）
   * - 4: Digital（数字发行）
   * - 5: Physical（实体发行：DVD/蓝光）
   * - 6: TV（电视播出）
   *
   * @example
   * const releaseDates = await TMDBAPI.getMovieReleaseDates(550)
   * // {results: [{iso_3166_1: "US", release_dates: [{certification: "R", ...}]}]}
   */
  static async getMovieReleaseDates(movieId) {
    const url = this.baseUrl + '/movie/' + movieId + '/release_dates';
    return this.request(url);
  }

  /**
   * 获取电视剧的翻译信息
   *
   * @param {Number} tvId - 电视剧ID
   * @returns {Promise<Object>} 返回不同语言的翻译信息
   *
   * @description
   * 获取电视剧在不同语言下的翻译信息，包括：
   * - iso_3166_1：国家/地区代码
   * - iso_639_1：语言代码（en、zh、ja等）
   * - name：语言名称（本地化）
   * - english_name：语言名称（英文）
   * - data：翻译数据
   *   - name：翻译后的标题
   *   - overview：翻译后的简介
   *   - homepage：翻译后的主页
   *
   * @example
   * const translations = await TMDBAPI.getTVTranslations(1399)
   * // {translations: [{iso_639_1: "zh", data: {name: "权力的游戏", ...}}]}
   */
  static async getTVTranslations(tvId) {
    const url = this.baseUrl + '/tv/' + tvId + '/translations';
    return this.request(url);
  }

  /**
   * 获取电视剧季度的翻译信息
   *
   * @param {Number} tvId - 电视剧ID
   * @param {Number} seasonNumber - 季度编号
   * @returns {Promise<Object>} 返回不同语言的季度翻译信息
   *
   * @description
   * 获取电视剧季度在不同语言下的翻译信息
   *
   * @example
   * const translations = await TMDBAPI.getSeasonTranslations(1399, 1)
   * // {translations: [{iso_639_1: "zh", data: {name: "第一季", ...}}]}
   */
  static async getSeasonTranslations(tvId, seasonNumber) {
    const url = this.baseUrl + '/tv/' + tvId + '/season/' + seasonNumber + '/translations';
    return this.request(url);
  }

  // 获取热门电视剧（排除国产剧、日剧、韩剧）
  // 使用discover接口，更灵活
  // 国产剧、日剧、韩剧已有独立分类，这里排除中文、日语、韩语内容
  static async getPopularTVShows(page = 1) {
    const url = this.baseUrl + '/discover/tv?sort_by=popularity.desc&page=' + page + '&language=zh-CN&without_original_language=zh,ja,ko';
    return this.request(url);
  }

  // 获取指定年份的热门电视剧（排除国产剧、日剧、韩剧）
  static async getPopularTVShowsByYear(year, page = 1) {
    const url = this.baseUrl + '/discover/tv?first_air_date_year=' + year +
      '&sort_by=popularity.desc&page=' + page + '&language=zh-CN&without_original_language=zh,ja,ko';
    return this.request(url);
  }

  // 获取高分电视剧（排除国产剧、日剧、韩剧）
  // 使用discover接口，更灵活
  static async getTopRatedTVShows(page = 1) {
    const url = this.baseUrl + '/discover/tv?sort_by=vote_average.desc&vote_count.gte=200&page=' + page + '&language=zh-CN&without_original_language=zh,ja,ko';
    return this.request(url);
  }

  // 获取指定年份的高分电视剧（排除国产剧、日剧、韩剧）
  static async getTopRatedTVShowsByYear(year, page = 1) {
    const url = this.baseUrl + '/discover/tv?first_air_date_year=' + year +
      '&sort_by=vote_average.desc&vote_count.gte=100&page=' + page + '&language=zh-CN&without_original_language=zh,ja,ko';
    return this.request(url);
  }

  /**
   * 获取今日热门电视剧（Trending，包含所有语言）
   * 使用 TMDB Trending API，获取今天热度飙升的电视剧
   * 包含国产剧、日剧、韩剧等所有语言，展示全球热门趋势
   *
   * @param {Number} page - 页码，默认1
   * @returns {Promise} 返回今日热门电视剧列表（包含所有语言）
   *
   * @example
   * const trendingToday = await TMDBAPI.getTrendingTVDay(1)
   */
  static async getTrendingTVDay(page = 1) {
    const url = this.baseUrl + '/trending/tv/day?language=zh-CN&page=' + page;
    return this.request(url);
  }

  /**
   * 获取本周热门电视剧（Trending，包含所有语言）
   * 使用 TMDB Trending API，获取本周热度飙升的电视剧
   * 包含国产剧、日剧、韩剧等所有语言，展示全球热门趋势
   *
   * @param {Number} page - 页码，默认1
   * @returns {Promise} 返回本周热门电视剧列表（包含所有语言）
   *
   * @example
   * const trendingWeek = await TMDBAPI.getTrendingTVWeek(1)
   */
  static async getTrendingTVWeek(page = 1) {
    const url = this.baseUrl + '/trending/tv/week?language=zh-CN&page=' + page;
    return this.request(url);
  }

  // 获取今日播出的电视剧（排除国产剧、日剧、韩剧）
  // 时间范围：今天
  // 适用场景：查看今天有新集播出的剧集
  // 使用discover接口，支持更多筛选条件
  static async getAiringTodayTVShows(page = 1) {
    const today = this.getTodayDate();
    const url = this.baseUrl + '/discover/tv?air_date.gte=' + today + '&air_date.lte=' + today +
      '&page=' + page + '&language=zh-CN&sort_by=popularity.desc&without_original_language=zh,ja,ko';
    return this.request(url);
  }

  // 获取正在播出的电视剧（正在更新，排除国产剧、日剧、韩剧）
  // 时间范围：未来7天内播出的剧集
  // 适用场景：查看最近即将播出的剧集
  // 使用discover接口，支持更多筛选条件
  static async getOnTheAirTVShows(page = 1) {
    const today = this.getTodayDate();
    const sevenDaysLater = this.getDateDaysAfter(7);
    const url = this.baseUrl + '/discover/tv?air_date.gte=' + today + '&air_date.lte=' + sevenDaysLater +
      '&page=' + page + '&language=zh-CN&sort_by=popularity.desc&without_original_language=zh,ja,ko';
    return this.request(url);
  }

  // 获取即将上映的电视剧（排除国产剧、日剧、韩剧）
  // 时间范围：明天及之后（还没有首播的剧集）
  // 适用场景：提前了解即将播出的新剧
  static async getUpcomingTVShows(page = 1) {
    const url = this.baseUrl + '/discover/tv?first_air_date.gte=' + this.getDateDaysAfter(1) +
      '&page=' + page + '&language=zh-CN&sort_by=first_air_date.asc&without_original_language=zh,ja,ko';
    return this.request(url);
  }

  // 获取电视剧详情
  static async getTVShowDetails(id) {
    const url = this.baseUrl + '/tv/' + id + '?language=zh-CN&append_to_response=credits,videos,similar,recommendations';
    return this.request(url);
  }

  /**
   * 获取电视剧推荐
   *
   * @param {Number} id - 电视剧ID
   * @param {Number} page - 页码，默认为1
   * @returns {Promise<Object>} 返回推荐电视剧列表
   */
  static async getTVShowRecommendations(id, page = 1) {
    const url = this.baseUrl + '/tv/' + id + '/recommendations?page=' + page + '&language=zh-CN';
    return this.request(url);
  }

  /**
   * 获取电视剧所属的列表
   *
   * @param {Number} tvId - 电视剧ID
   * @param {Number} page - 页码，默认为1
   * @returns {Promise<Object>} 返回电视剧所属列表数据
   *
   * @description
   * 获取某部电视剧被添加到哪些用户创建的列表中
   *
   * @example
   * const lists = await TMDBAPI.getTVLists(1399)
   * // {results: [{name: "Best TV Shows", item_count: 50, ...}]}
   */
  static async getTVLists(tvId, page = 1) {
    const url = this.baseUrl + '/tv/' + tvId + '/lists?page=' + page + '&language=zh-CN';
    return this.request(url);
  }

  /**
   * 获取电视剧季度详情
   *
   * @param {Number} seriesId - 电视剧ID
   * @param {Number} seasonNumber - 季度编号
   * @returns {Promise<Object>} 返回季度详细信息
   *
   * @description
   * 获取指定电视剧某一季的详细信息，包括：
   * - 季度基本信息：名称、编号、首播日期、简介
   * - 剧集列表：该季所有剧集的详细信息（episodes数组）
   * - 每集信息：名称、集数、播出日期、时长、简介、剧照
   * - 季度海报和评分
   *
   * 支持 append_to_response：
   * - credits：该季的演员和制作人员
   * - videos：该季的预告片和花絮
   * - images：该季的图片
   *
   * @example
   * // 获取《权力的游戏》第一季详情
   * const season = await TMDBAPI.getSeasonDetails(1399, 1)
   * // 返回格式：
   * // {
   * //   id: 3624,
   * //   name: "第一季",
   * //   season_number: 1,
   * //   air_date: "2011-04-17",
   * //   overview: "...",
   * //   poster_path: "/xxx.jpg",
   * //   episodes: [
   * //     {
   * //       episode_number: 1,
   * //       name: "冬之将至",
   * //       air_date: "2011-04-17",
   * //       runtime: 62,
   * //       overview: "...",
   * //       still_path: "/xxx.jpg"
   * //     },
   * //     ...
   * //   ]
   * // }
   */
  static async getSeasonDetails(seriesId, seasonNumber) {
    const url = this.baseUrl + '/tv/' + seriesId + '/season/' + seasonNumber +
      '?language=zh-CN&append_to_response=credits,videos,images';
    return this.request(url);
  }

  /**
   * 获取人物（演员/导演）详情
   *
   * @param {Number} personId - 人物ID
   * @returns {Promise<Object>} 返回人物详细信息
   *
   * @description
   * 获取演员、导演等人物的详细信息，包括：
   * - 基本信息：姓名、性别、生日、出生地
   * - 个人简介：传记信息
   * - 职业信息：主要职业（演员/导演等）
   * - 人气值：popularity
   * - 头像照片：profile_path
   * - 参演作品：电影和电视剧作品列表
   *
   * 支持 append_to_response：
   * - movie_credits：参演的电影作品
   * - tv_credits：参演的电视剧作品
   * - combined_credits：所有作品（电影+电视剧）
   * - images：人物照片集
   * - external_ids：社交媒体账号
   *
   * 性别值：
   * - 0：未知
   * - 1：女性
   * - 2：男性
   * - 3：非二元
   *
   * @example
   * // 获取布拉德·皮特的详情
   * const person = await TMDBAPI.getPersonDetails(287)
   * // 返回格式：
   * // {
   * //   id: 287,
   * //   name: "布拉德·皮特",
   * //   gender: 2,
   * //   birthday: "1963-12-18",
   * //   place_of_birth: "美国俄克拉荷马州",
   * //   biography: "布拉德·皮特是美国著名演员...",
   * //   profile_path: "/xxx.jpg",
   * //   known_for_department: "Acting",
   * //   popularity: 125.5,
   * //   movie_credits: {
   * //     cast: [{id, title, character, poster_path, ...}],
   * //     crew: [...]
   * //   },
   * //   tv_credits: {
   * //     cast: [...],
   * //     crew: [...]
   * //   }
   * // }
   */
  static async getPersonDetails(personId) {
    const url = this.baseUrl + '/person/' + personId +
      '?language=zh-CN&append_to_response=movie_credits,tv_credits,images,external_ids';
    return this.request(url);
  }

  /**
   * 获取电视剧剧集详情
   *
   * @param {Number} seriesId - 电视剧ID
   * @param {Number} seasonNumber - 季度编号
   * @param {Number} episodeNumber - 剧集编号
   * @returns {Promise<Object>} 返回剧集详细信息
   *
   * @description
   * 获取指定电视剧某一集的详细信息，包括：
   * - 剧集基本信息：名称、编号、播出日期、时长
   * - 剧集评分：vote_average、vote_count
   * - 剧集简介：完整的剧情简介（不截断）
   * - 剧集剧照：高清场景截图（still_path）
   * - 演员信息：该集的主演和嘉宾演员（guest_stars）
   * - 制作人员：该集的导演、编剧等
   *
   * 支持 append_to_response：
   * - credits：该集的演员和嘉宾演员
   * - videos：该集的预告片和花絮
   * - images：该集的剧照（多张高清图）
   *
   * 特别说明：
   * - guest_stars：该集的嘉宾演员（特有的临时演员）
   * - crew：该集的制作人员（可能与剧集不同）
   *
   * @example
   * // 获取《权力的游戏》第一季第一集详情
   * const episode = await TMDBAPI.getEpisodeDetails(1399, 1, 1)
   * // 返回格式：
   * // {
   * //   id: 63056,
   * //   name: "冬之将至",
   * //   episode_number: 1,
   * //   season_number: 1,
   * //   air_date: "2011-04-17",
   * //   runtime: 62,
   * //   vote_average: 8.3,
   * //   vote_count: 1234,
   * //   overview: "完整的剧集简介...",
   * //   still_path: "/xxx.jpg",
   * //   credits: {
   * //     cast: [...],            // 主演
   * //     guest_stars: [...],     // 嘉宾演员
   * //     crew: [...]             // 制作人员
   * //   },
   * //   videos: {results: [...]},
   * //   images: {stills: [...]}
   * // }
   */
  static async getEpisodeDetails(seriesId, seasonNumber, episodeNumber) {
    const url = this.baseUrl + '/tv/' + seriesId + '/season/' + seasonNumber + '/episode/' + episodeNumber +
      '?language=zh-CN&append_to_response=credits,videos,images';
    return this.request(url);
  }

  // 根据类型获取动漫 (电影)
  static async getAnimeMoviesByGenre(page = 1) {
    const url = this.baseUrl + '/discover/movie?with_genres=16&page=' + page + '&language=zh-CN&sort_by=popularity.desc';
    return this.request(url);
  }

  // 根据类型获取动漫 (电视剧)
  static async getAnimeTVByGenre(page = 1) {
    const url = this.baseUrl + '/discover/tv?with_genres=16&page=' + page + '&language=zh-CN&sort_by=popularity.desc';
    return this.request(url);
  }

  // 获取所有动漫 (电影+电视剧)
  static async getAllAnimeByGenre(page = 1) {
    try {
      const [movieResponse, tvResponse] = await Promise.all([
        this.getAnimeMoviesByGenre(page),
        this.getAnimeTVByGenre(page)
      ]);

      // 合并结果
      const combinedResults = [
        ...(movieResponse?.results || []).map(item => ({ ...item, media_type: 'movie' })),
        ...(tvResponse?.results || []).map(item => ({ ...item, media_type: 'tv' }))
      ];

      // 按评分排序
      combinedResults.sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0));

      return {
        results: combinedResults,
        page: page,
        total_pages: Math.max(movieResponse?.total_pages || 0, tvResponse?.total_pages || 0),
        total_results: (movieResponse?.total_results || 0) + (tvResponse?.total_results || 0)
      };
    } catch (error) {
      console.error('获取动漫数据失败:', error);
      throw error;
    }
  }

  // 获取日本动漫电影
  static async getJapaneseAnimeMovies(page = 1) {
    const url = this.baseUrl + '/discover/movie?with_genres=16&with_keywords=210024&with_origin_country=JP&page=' + page + '&language=zh-CN&sort_by=popularity.desc';
    return this.request(url);
  }

  // 获取日本动漫电视剧
  static async getJapaneseAnimeTV(page = 1) {
    const url = this.baseUrl + '/discover/tv?with_genres=16&with_keywords=210024&with_origin_country=JP&page=' + page + '&language=zh-CN&sort_by=popularity.desc';
    return this.request(url);
  }

  // 获取所有日本动漫 (电影+电视剧)
  static async getAllJapaneseAnime(page = 1) {
    try {
      const [movieResponse, tvResponse] = await Promise.all([
        this.getJapaneseAnimeMovies(page),
        this.getJapaneseAnimeTV(page)
      ]);

      // 合并结果
      const combinedResults = [
        ...(movieResponse?.results || []).map(item => ({ ...item, media_type: 'movie' })),
        ...(tvResponse?.results || []).map(item => ({ ...item, media_type: 'tv' }))
      ];

      // 按评分排序
      combinedResults.sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0));

      return {
        results: combinedResults,
        page: page,
        total_pages: Math.max(movieResponse?.total_pages || 0, tvResponse?.total_pages || 0),
        total_results: (movieResponse?.total_results || 0) + (tvResponse?.total_results || 0)
      };
    } catch (error) {
      console.error('获取日本动漫数据失败:', error);
      throw error;
    }
  }

  // 获取指定季度的日本动漫 (电影)
  static async getJapaneseAnimeMoviesBySeason(year, season, page = 1) {
    const dateRange = this.getSeasonDateRange(year, season);
    const url = this.baseUrl + '/discover/movie?with_genres=16&with_keywords=210024&with_origin_country=JP' +
      '&primary_release_date.gte=' + dateRange.start +
      '&primary_release_date.lte=' + dateRange.end +
      '&page=' + page + '&language=zh-CN&sort_by=popularity.desc';
    return this.request(url);
  }

  // 获取指定季度的日本动漫 (电视剧)
  static async getJapaneseAnimeTVBySeason(year, season, page = 1) {
    const dateRange = this.getSeasonDateRange(year, season);
    const url = this.baseUrl + '/discover/tv?with_genres=16&with_keywords=210024&with_origin_country=JP' +
      '&first_air_date.gte=' + dateRange.start +
      '&first_air_date.lte=' + dateRange.end +
      '&page=' + page + '&language=zh-CN&sort_by=popularity.desc';
    return this.request(url);
  }

  // 获取指定季度的所有日本动漫 (电影+电视剧)
  static async getAllJapaneseAnimeBySeason(year, season, page = 1) {
    try {
      const [movieResponse, tvResponse] = await Promise.all([
        this.getJapaneseAnimeMoviesBySeason(year, season, page),
        this.getJapaneseAnimeTVBySeason(year, season, page)
      ]);

      // 合并结果
      const combinedResults = [
        ...(movieResponse?.results || []).map(item => ({ ...item, media_type: 'movie' })),
        ...(tvResponse?.results || []).map(item => ({ ...item, media_type: 'tv' }))
      ];

      // 按评分排序
      combinedResults.sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0));

      return {
        results: combinedResults,
        page: page,
        total_pages: Math.max(movieResponse?.total_pages || 0, tvResponse?.total_pages || 0),
        total_results: (movieResponse?.total_results || 0) + (tvResponse?.total_results || 0)
      };
    } catch (error) {
      console.error('获取季度日本动漫数据失败:', error);
      throw error;
    }
  }

  // 获取季度日期范围
  static getSeasonDateRange(year, season) {
    const seasons = {
      'winter': { start: `${year}-01-01`, end: `${year}-03-31` }, // 冬季 (1-3月)
      'spring': { start: `${year}-04-01`, end: `${year}-06-30` }, // 春季 (4-6月)
      'summer': { start: `${year}-07-01`, end: `${year}-09-30` }, // 夏季 (7-9月)
      'autumn': { start: `${year}-10-01`, end: `${year}-12-31` }  // 秋季 (10-12月)
    };

    return seasons[season] || seasons['winter'];
  }

  // 获取韩剧 (按热门度排序)
  static async getKoreanDramas(page = 1) {
    const url = this.baseUrl + '/discover/tv?with_original_language=ko&page=' + page + '&language=zh-CN&sort_by=popularity.desc';
    return this.request(url);
  }

  // 根据类别筛选韩剧
  static async discoverKoreanDramasByGenre(genreId, page = 1, sortBy = 'popularity.desc') {
    const url = this.baseUrl + '/discover/tv?with_original_language=ko&with_genres=' + genreId +
      '&page=' + page + '&language=zh-CN&sort_by=' + sortBy;
    return this.request(url);
  }

  // 获取指定年份的韩剧
  static async getKoreanDramasByYear(year, page = 1) {
    const url = this.baseUrl + '/discover/tv?with_original_language=ko&first_air_date_year=' + year +
      '&page=' + page + '&language=zh-CN&sort_by=popularity.desc';
    return this.request(url);
  }

  // 获取高分韩剧
  static async getTopRatedKoreanDramas(page = 1) {
    const url = this.baseUrl + '/discover/tv?with_original_language=ko&page=' + page + '&language=zh-CN&sort_by=vote_average.desc&vote_count.gte=100';
    return this.request(url);
  }

  // 获取指定年份的高分韩剧
  static async getTopRatedKoreanDramasByYear(year, page = 1) {
    const url = this.baseUrl + '/discover/tv?with_original_language=ko&first_air_date_year=' + year +
      '&page=' + page + '&language=zh-CN&sort_by=vote_average.desc&vote_count.gte=100';
    return this.request(url);
  }

  // 获取今日播出的韩剧
  // 时间范围：今天
  // 适用场景：查看今天有新集播出的韩剧
  static async getAiringTodayKoreanDramas(page = 1) {
    const today = this.getTodayDate();
    const url = this.baseUrl + '/discover/tv?with_original_language=ko&air_date.gte=' + today +
      '&air_date.lte=' + today +
      '&page=' + page + '&language=zh-CN&sort_by=popularity.desc';
    return this.request(url);
  }

  // 获取今天的日期 (YYYY-MM-DD格式)
  static getTodayDate() {
    var date = new Date();
    var year = date.getFullYear();
    var month = (date.getMonth() + 1).toString();
    var day = date.getDate().toString();
    if (month.length === 1) month = '0' + month;
    if (day.length === 1) day = '0' + day;
    return year + '-' + month + '-' + day;
  }

  // 获取正在播出的韩剧（正在更新）
  // 时间范围：未来7天内播出的韩剧
  // 适用场景：查看最近即将播出的韩剧
  static async getOnTheAirKoreanDramas(page = 1) {
    var today = this.getTodayDate();
    var sevenDaysLater = this.getDateDaysAfter(7);
    const url = this.baseUrl + '/discover/tv?with_original_language=ko&air_date.gte=' + today +
      '&air_date.lte=' + sevenDaysLater +
      '&page=' + page + '&language=zh-CN&sort_by=popularity.desc';
    return this.request(url);
  }

  // 获取即将上映的韩剧
  // 时间范围：明天及之后（还没有首播的剧集）
  // 适用场景：提前了解即将播出的新韩剧
  // 使用 first_air_date.gte 确保只筛选还未首播的新剧
  static async getUpcomingKoreanDramas(page = 1) {
    const url = this.baseUrl + '/discover/tv?with_original_language=ko&first_air_date.gte=' + this.getDateDaysAfter(1) +
      '&page=' + page + '&language=zh-CN&sort_by=first_air_date.asc';
    return this.request(url);
  }

  // ==================== 国产剧专属接口 ====================

  // 获取国产剧 (按热门度排序)
  static async getChineseDramas(page = 1) {
    const url = this.baseUrl + '/discover/tv?with_original_language=zh&page=' + page + '&language=zh-CN&sort_by=popularity.desc';
    return this.request(url);
  }

  // 根据类别筛选国产剧
  static async discoverChineseDramasByGenre(genreId, page = 1, sortBy = 'popularity.desc') {
    const url = this.baseUrl + '/discover/tv?with_original_language=zh&with_genres=' + genreId +
      '&page=' + page + '&language=zh-CN&sort_by=' + sortBy;
    return this.request(url);
  }

  // 获取指定年份的国产剧
  static async getChineseDramasByYear(year, page = 1) {
    const url = this.baseUrl + '/discover/tv?with_original_language=zh&first_air_date_year=' + year +
      '&page=' + page + '&language=zh-CN&sort_by=popularity.desc';
    return this.request(url);
  }

  // 获取高分国产剧
  static async getTopRatedChineseDramas(page = 1) {
    const url = this.baseUrl + '/discover/tv?with_original_language=zh&page=' + page + '&language=zh-CN&sort_by=vote_average.desc&vote_count.gte=100';
    return this.request(url);
  }

  // 获取指定年份的高分国产剧
  static async getTopRatedChineseDramasByYear(year, page = 1) {
    const url = this.baseUrl + '/discover/tv?with_original_language=zh&first_air_date_year=' + year +
      '&page=' + page + '&language=zh-CN&sort_by=vote_average.desc&vote_count.gte=100';
    return this.request(url);
  }

  // 获取今日播出的国产剧
  // 时间范围：今天
  // 适用场景：查看今天有新集播出的国产剧
  static async getAiringTodayChineseDramas(page = 1) {
    const today = this.getTodayDate();
    const url = this.baseUrl + '/discover/tv?with_original_language=zh&air_date.gte=' + today +
      '&air_date.lte=' + today +
      '&page=' + page + '&language=zh-CN&sort_by=popularity.desc';
    return this.request(url);
  }

  // 获取正在播出的国产剧（正在更新）
  // 时间范围：未来7天内播出的国产剧
  // 适用场景：查看最近即将播出的国产剧
  static async getOnTheAirChineseDramas(page = 1) {
    var today = this.getTodayDate();
    var sevenDaysLater = this.getDateDaysAfter(7);
    const url = this.baseUrl + '/discover/tv?with_original_language=zh&air_date.gte=' + today +
      '&air_date.lte=' + sevenDaysLater +
      '&page=' + page + '&language=zh-CN&sort_by=popularity.desc';
    return this.request(url);
  }

  // 获取即将上映的国产剧
  // 时间范围：明天及之后（还没有首播的国产剧）
  // 适用场景：提前了解即将播出的新国产剧
  // 使用 first_air_date.gte 确保只筛选还未首播的新剧
  static async getUpcomingChineseDramas(page = 1) {
    const url = this.baseUrl + '/discover/tv?with_original_language=zh&first_air_date.gte=' + this.getDateDaysAfter(1) +
      '&page=' + page + '&language=zh-CN&sort_by=first_air_date.asc';
    return this.request(url);
  }

  // ==================== 日剧专属接口 ====================

  // 获取日剧 (按热门度排序)
  static async getJapaneseDramas(page = 1) {
    const url = this.baseUrl + '/discover/tv?with_original_language=ja&page=' + page + '&language=zh-CN&sort_by=popularity.desc';
    return this.request(url);
  }

  // 根据类别筛选日剧
  static async discoverJapaneseDramasByGenre(genreId, page = 1, sortBy = 'popularity.desc') {
    const url = this.baseUrl + '/discover/tv?with_original_language=ja&with_genres=' + genreId +
      '&page=' + page + '&language=zh-CN&sort_by=' + sortBy;
    return this.request(url);
  }

  // 获取指定年份的日剧
  static async getJapaneseDramasByYear(year, page = 1) {
    const url = this.baseUrl + '/discover/tv?with_original_language=ja&first_air_date_year=' + year +
      '&page=' + page + '&language=zh-CN&sort_by=popularity.desc';
    return this.request(url);
  }

  // 获取高分日剧
  static async getTopRatedJapaneseDramas(page = 1) {
    const url = this.baseUrl + '/discover/tv?with_original_language=ja&page=' + page + '&language=zh-CN&sort_by=vote_average.desc&vote_count.gte=100';
    return this.request(url);
  }

  // 获取指定年份的高分日剧
  static async getTopRatedJapaneseDramasByYear(year, page = 1) {
    const url = this.baseUrl + '/discover/tv?with_original_language=ja&first_air_date_year=' + year +
      '&page=' + page + '&language=zh-CN&sort_by=vote_average.desc&vote_count.gte=100';
    return this.request(url);
  }

  // 获取今日播出的日剧
  // 时间范围：今天
  // 适用场景：查看今天有新集播出的日剧
  static async getAiringTodayJapaneseDramas(page = 1) {
    const today = this.getTodayDate();
    const url = this.baseUrl + '/discover/tv?with_original_language=ja&air_date.gte=' + today +
      '&air_date.lte=' + today +
      '&page=' + page + '&language=zh-CN&sort_by=popularity.desc';
    return this.request(url);
  }

  // 获取正在播出的日剧（正在更新）
  // 时间范围：未来7天内播出的日剧
  // 适用场景：查看最近即将播出的日剧
  static async getOnTheAirJapaneseDramas(page = 1) {
    var today = this.getTodayDate();
    var sevenDaysLater = this.getDateDaysAfter(7);
    const url = this.baseUrl + '/discover/tv?with_original_language=ja&air_date.gte=' + today +
      '&air_date.lte=' + sevenDaysLater +
      '&page=' + page + '&language=zh-CN&sort_by=popularity.desc';
    return this.request(url);
  }

  // 获取即将上映的日剧
  // 时间范围：明天及之后（还没有首播的日剧）
  // 适用场景：提前了解即将播出的新日剧
  // 使用 first_air_date.gte 确保只筛选还未首播的新剧
  static async getUpcomingJapaneseDramas(page = 1) {
    const url = this.baseUrl + '/discover/tv?with_original_language=ja&first_air_date.gte=' + this.getDateDaysAfter(1) +
      '&page=' + page + '&language=zh-CN&sort_by=first_air_date.asc';
    return this.request(url);
  }

  // 获取N天前的日期 (YYYY-MM-DD格式)
  static getDateDaysAgo(days) {
    var date = new Date();
    date.setDate(date.getDate() - days);
    var year = date.getFullYear();
    var month = (date.getMonth() + 1).toString();
    var day = date.getDate().toString();
    if (month.length === 1) month = '0' + month;
    if (day.length === 1) day = '0' + day;
    return year + '-' + month + '-' + day;
  }

  // 获取N天后的日期 (YYYY-MM-DD格式)
  static getDateDaysAfter(days) {
    var date = new Date();
    date.setDate(date.getDate() + days);
    var year = date.getFullYear();
    var month = (date.getMonth() + 1).toString();
    var day = date.getDate().toString();
    if (month.length === 1) month = '0' + month;
    if (day.length === 1) day = '0' + day;
    return year + '-' + month + '-' + day;
  }

  // 根据类型发现电影（支持国家筛选）
  static async discoverMoviesByGenre(genreId, page = 1, sortBy = 'popularity.desc', countryCode = null, year = null) {
    var url = this.baseUrl + '/discover/movie?with_genres=' + genreId + '&page=' + page + '&language=zh-CN&sort_by=' + sortBy;
    if (countryCode) {
      url += '&with_origin_country=' + countryCode;
    }
    if (year && year !== 'all') {
      url += '&primary_release_year=' + year;
    }
    return this.request(url);
  }

  // ==================== Discover 按类别筛选接口 ====================

  /**
   * 按类别发现电视剧（支持国家筛选）
   *
   * @param {Number} genreId - 类别ID，例如：28(动作)、35(喜剧)
   * @param {Number} page - 页码，默认为1
   * @param {String} sortBy - 排序方式，默认为'popularity.desc'（热度降序）
   * @param {String|null} countryCode - 国家代码（可选），例如：'CN'(中国)、'US'(美国)
   * @returns {Promise<Object>} 返回电视剧列表数据
   *
   * @description
   * 按类别筛选电视剧，可选添加国家筛选
   * - 类别ID从 getTVGenres() 接口获取
   * - 支持国家代码筛选（可选）
   *
   * @example
   * // 获取动作类电视剧
   * const actionShows = await TMDBAPI.discoverTVShowsByGenre(28, 1)
   *
   * // 获取中国的动作类电视剧
   * const cnActionShows = await TMDBAPI.discoverTVShowsByGenre(28, 1, 'popularity.desc', 'CN')
   */
  static async discoverTVShowsByGenre(genreId, page = 1, sortBy = 'popularity.desc', countryCode = null, year = null) {
    var url = this.baseUrl + '/discover/tv?with_genres=' + genreId + '&page=' + page + '&language=zh-CN&sort_by=' + sortBy + '&without_original_language=zh,ja,ko';
    if (countryCode) {
      url += '&with_origin_country=' + countryCode;
    }
    if (year && year !== 'all') {
      url += '&first_air_date_year=' + year;
    }
    return this.request(url);
  }

  // ==================== Discover 按国家筛选接口 ====================

  /**
   * 按国家筛选电影（支持额外参数）
   *
   * @param {String} countryCode - 国家代码，例如：'CN'(中国)、'US'(美国)、'KR'(韩国)
   * @param {Number} page - 页码，默认为1
   * @param {String} sortBy - 排序方式，默认为'popularity.desc'
   * @param {String} extraParams - 额外的URL参数，例如：'&vote_count.gte=100'
   * @returns {Promise<Object>} 返回该国家的电影列表
   *
   * @description
   * 按国家筛选电影，支持添加额外的筛选参数
   * - 用于实现国家+分类组合筛选
   * - extraParams 可以添加时间范围、评分等筛选条件
   *
   * @example
   * // 获取中国电影
   * const cnMovies = await TMDBAPI.discoverMoviesByCountry('CN', 1)
   *
   * // 获取中国高分电影
   * const cnTopMovies = await TMDBAPI.discoverMoviesByCountry('CN', 1, 'vote_average.desc', '&vote_count.gte=100')
   */
  static async discoverMoviesByCountry(countryCode, page = 1, sortBy = 'popularity.desc', extraParams = '') {
    var url = this.baseUrl + '/discover/movie?with_origin_country=' + countryCode +
      '&page=' + page + '&language=zh-CN&sort_by=' + sortBy;
    if (extraParams) {
      url += extraParams;
    }
    return this.request(url);
  }

  /**
   * 按国家筛选电视剧（支持额外参数）
   *
   * @param {String} countryCode - 国家代码
   * @param {Number} page - 页码，默认为1
   * @param {String} sortBy - 排序方式，默认为'popularity.desc'
   * @param {String} extraParams - 额外的URL参数，用于添加时间范围等筛选条件
   * @returns {Promise<Object>} 返回该国家的电视剧列表
   *
   * @description
   * 按国家筛选电视剧，支持组合筛选
   * - 用于"正在更新"、"今日播出"等分类的国家筛选
   * - extraParams 示例：'&air_date.gte=2024-01-15&air_date.lte=2024-01-22'
   *
   * @example
   * // 获取中国今日播出的电视剧
   * const today = '2024-01-15'
   * const shows = await TMDBAPI.discoverTVShowsByCountry('CN', 1, 'popularity.desc', `&air_date.gte=${today}&air_date.lte=${today}`)
   */
  static async discoverTVShowsByCountry(countryCode, page = 1, sortBy = 'popularity.desc', extraParams = '') {
    var url = this.baseUrl + '/discover/tv?with_origin_country=' + countryCode +
      '&page=' + page + '&language=zh-CN&sort_by=' + sortBy;
    if (extraParams) {
      url += extraParams;
    }
    return this.request(url);
  }

  // ==================== 配置数据接口 ====================

  /**
   * 获取电影类别列表
   *
   * @returns {Promise<Object>} 返回电影类别列表
   *
   * @description
   * 获取TMDB官方的电影类别列表（中文）
   *
   * @example
   * const genres = await TMDBAPI.getMovieGenres()
   * // 返回格式：
   * // {
   * //   genres: [
   * //     {id: 28, name: "动作"},
   * //     {id: 35, name: "喜剧"},
   * //     {id: 18, name: "剧情"},
   * //     ...
   * //   ]
   * // }
   */
  static async getMovieGenres() {
    const url = this.baseUrl + '/genre/movie/list?language=zh-CN';
    return this.request(url);
  }

  /**
   * 获取电视剧类别列表
   *
   * @returns {Promise<Object>} 返回电视剧类别列表
   *
   * @description
   * 获取TMDB官方的电视剧类别列表（中文）
   *
   * @example
   * const genres = await TMDBAPI.getTVGenres()
   * // 返回格式同 getMovieGenres()
   */
  static async getTVGenres() {
    const url = this.baseUrl + '/genre/tv/list?language=zh-CN';
    return this.request(url);
  }

  /**
   * 获取国家列表（ISO 3166-1标准）
   *
   * @returns {Promise<Array>} 返回国家列表数组
   *
   * @description
   * 获取TMDB支持的国家列表，包含ISO代码、英文名、本地名
   *
   * @example
   * const countries = await TMDBAPI.getCountries()
   * // 返回格式：
   * // [
   * //   {iso_3166_1: "CN", english_name: "China", native_name: "中国"},
   * //   {iso_3166_1: "US", english_name: "United States of America", native_name: "美国"},
   * //   ...
   * // ]
   */
  static async getCountries() {
    const url = this.baseUrl + '/configuration/countries?language=zh-CN';
    return this.request(url);
  }

  // ==================== 搜索接口 ====================

  /**
   * 搜索电影
   *
   * @param {String} query - 搜索关键词
   * @param {Number} page - 页码，默认为1
   * @returns {Promise<Object>} 返回搜索结果
   *
   * @description
   * 根据关键词搜索电影
   * - 自动进行URL编码
   * - 返回中文结果
   *
   * @example
   * const results = await TMDBAPI.searchMovies('搏击俱乐部', 1)
   */
  static async searchMovies(query, page = 1) {
    const url = this.baseUrl + '/search/movie?query=' + encodeURIComponent(query) + '&page=' + page + '&language=zh-CN';
    return this.request(url);
  }

  /**
   * 搜索电视剧
   *
   * @param {String} query - 搜索关键词
   * @param {Number} page - 页码，默认为1
   * @returns {Promise<Object>} 返回搜索结果
   *
   * @description
   * 根据关键词搜索电视剧
   *
   * @example
   * const results = await TMDBAPI.searchTVShows('权力的游戏', 1)
   */
  static async searchTVShows(query, page = 1) {
    const url = this.baseUrl + '/search/tv?query=' + encodeURIComponent(query) + '&page=' + page + '&language=zh-CN';
    return this.request(url);
  }

  /**
   * 多类型搜索（Multi Search）
   * 在一次请求中同时搜索电影、电视剧和人物
   *
   * @param {String} query - 搜索关键词
   * @param {Number} page - 页码，默认为1
   * @returns {Promise<Object>} 返回搜索结果
   *
   * @description
   * 使用 TMDB Multi Search API，可以同时搜索多种类型
   * 返回结果中每个 item 都有 media_type 字段标识类型：
   * - media_type: 'movie' - 电影
   * - media_type: 'tv' - 电视剧
   * - media_type: 'person' - 演员/导演等人物
   *
   * 优势：
   * - 一次请求获取所有相关结果
   * - 用户不需要切换类型就能找到想要的内容
   * - 自动识别搜索目标是电影、剧集还是演员
   *
   * @example
   * const results = await TMDBAPI.searchMulti('复仇者联盟', 1)
   * // 可能返回：
   * // - 复仇者联盟电影系列 (media_type: 'movie')
   * // - 相关电视剧 (media_type: 'tv')
   * // - 主演人物 (media_type: 'person')
   */
  static async searchMulti(query, page = 1) {
    const url = this.baseUrl + '/search/multi?query=' + encodeURIComponent(query) + '&page=' + page + '&language=zh-CN';
    return this.request(url);
  }

  // ==================== HTTP请求工具方法 ====================

  /**
   * 发送HTTP请求（统一请求方法）
   *
   * @param {String} url - 完整的请求URL
   * @returns {Promise<Object>} 返回API响应数据
   *
   * @description
   * 统一的HTTP请求方法，使用uni.request发送GET请求
   * - 自动处理请求成功/失败
   * - 统一的错误处理
   * - 返回JSON数据
   *
   * @private
   */
  static async request(url) {
    const response = await uni.request({ url, method: 'GET', header: { Accept: 'application/json' } });
    if (response.statusCode !== 200) {
      throw new Error(response.data?.error || '影视请求失败 ' + response.statusCode);
    }
    return response.data;
  }
}

// 数据转换工具
export class DataTransformer {
  // 转换TMDb电影数据
  static transformTMDBMovie(movie) {
    return {
      id: movie.id,
      title: movie.title,
      originalTitle: movie.original_title,
      overview: movie.overview,
      releaseDate: movie.release_date,
      posterPath: movie.poster_path,
      backdropPath: movie.backdrop_path,
      voteAverage: movie.vote_average,
      voteCount: movie.vote_count,
      popularity: movie.popularity,
      adult: movie.adult,
      genreIds: movie.genre_ids || [],
      genres: movie.genres || [],
      originalLanguage: movie.original_language,
      video: movie.video
    };
  }

  // 转换TMDb电视剧数据
  static transformTMDBTVShow(tvShow) {
    return {
      id: tvShow.id,
      name: tvShow.name,
      originalName: tvShow.original_name,
      overview: tvShow.overview,
      firstAirDate: tvShow.first_air_date,
      posterPath: tvShow.poster_path,
      backdropPath: tvShow.backdrop_path,
      voteAverage: tvShow.vote_average,
      voteCount: tvShow.vote_count,
      popularity: tvShow.popularity,
      genreIds: tvShow.genre_ids || [],
      genres: tvShow.genres || [],
      originalLanguage: tvShow.original_language,
      originCountry: tvShow.origin_country || []
    };
  }

  // 判断是否为动漫内容
  static isAnimeContent(item) {
    const animeGenreIds = [16]; // 动画类型ID
    const animeKeywords = ['anime', 'animation', '动画', '动漫'];

    // 检查类型ID
    if (item.genre_ids) {
      const hasAnimeGenre = item.genre_ids.some(id => animeGenreIds.includes(id));
      if (hasAnimeGenre) return true;
    }

    if (item.genres) {
      const hasAnimeGenre = item.genres.some(genre => animeGenreIds.includes(genre.id));
      if (hasAnimeGenre) return true;
    }

    // 检查标题和简介中的关键词
    const title = (item.title || item.name || '').toLowerCase();
    const overview = (item.overview || '').toLowerCase();

    return animeKeywords.some(keyword =>
      title.includes(keyword) || overview.includes(keyword)
    );
  }
}

// 缓存管理
export class CacheManager {
  static CACHE_DURATION = 30 * 60 * 1000; // 30分钟
  static cache = new Map();

  static get(key) {
    const item = this.cache.get(key);
    if (!item) return null;

    if (Date.now() - item.timestamp > this.CACHE_DURATION) {
      this.cache.delete(key);
      return null;
    }

    return item.data;
  }

  static set(key, data) {
    this.cache.set(key, {
      data: data,
      timestamp: Date.now()
    });
  }

  static clear() {
    this.cache.clear();
  }
}

// 错误处理
export class ErrorHandler {
  static handle(error, context = '') {
    let message = '操作失败';

    if (error.message) {
      if (error.message.includes('网络')) {
        message = '网络连接失败，请检查网络设置';
      } else if (error.message.includes('超时')) {
        message = '请求超时，请重试';
      } else if (error.message.includes('404')) {
        message = '请求的资源不存在';
      } else if (error.message.includes('500')) {
        message = '服务器内部错误';
      } else {
        message = error.message;
      }
    }

    if (context) {
      message = context + ': ' + message;
    }

    uni.showToast({
      title: message,
      icon: 'error',
      duration: 3000
    });

    return message;
  }
}
