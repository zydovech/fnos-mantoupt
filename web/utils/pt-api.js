/**
 * @file utils/pt-api.js
 * @description PT站点API服务 - 集成M-Team（馒头）资源搜索功能
 *
 * 功能概述：
 * 1. 资源搜索：按标题、分类、年份等条件搜索PT资源
 * 2. 种子详情：获取种子的详细信息
 * 3. 收藏管理：收藏/取消收藏种子
 * 4. 映射管理：动态加载和缓存分类、清晰度、编码等映射关系
 * 5. qBittorrent集成：直接添加种子到qBittorrent下载
 *
 * 映射关系：
 * - 标准（清晰度）：1080p, 4K, 8K等
 * - 分类：电影、剧集、动漫等
 * - 视频编码：H.264, H.265, AV1等
 * - 音频编码：AAC, DTS, TrueHD等
 *
 * 数据来源：
 * - 优先从PT站API动态加载映射关系
 * - 失败时使用默认映射关系
 * - 使用本地缓存避免重复请求
 *
 * API文档：
 * - M-Team API: https://test2.m-team.cc/api/doc.html
 *
 * @author 系统自动生成
 * @version 1.0.0
 */

import { getConfig } from '../config/api-config.js';
import { QBAPI } from './qb-api.js';

// ==================== 默认映射关系（降级策略） ====================
// 当API加载失败时使用这些默认值

// 默认标准映射（清晰度）
const DEFAULT_STANDARD_MAP = {
  '1': '1080p',
  '2': '1080i',
  '3': '720p',
  '5': 'SD',
  '6': '4K',
  '7': '8K'
};

// 默认分类映射
const DEFAULT_CATEGORY_MAP = {
  '100': '电影',
  '401': '电影/SD',
  '419': '电影/HD',
  '420': '电影/DVDiSo',
  '421': '电影/Blu-Ray',
  '439': '电影/Remux',
  '105': '影剧/综艺',
  '402': '影剧/综艺/HD',
  '403': '影剧/综艺/SD',
  '435': '影剧/综艺/DVDiSo',
  '438': '影剧/综艺/BD',
  '404': '纪录',
  '405': '动画',
  '406': '演唱',
  '407': '运动',
  '409': 'Misc(其他)',
  '410': 'AV(有码)/HD Censored',
  '411': 'H-游戏',
  '412': 'H-动漫',
  '413': 'H-漫画',
  '422': '软件',
  '423': 'PC游戏',
  '424': 'AV(有码)/SD Censored',
  '425': 'IV(写真影集)',
  '426': 'AV(无码)/DVDiSo Uncensored',
  '427': '電子書',
  '429': 'AV(无码)/HD Uncensored',
  '430': 'AV(无码)/SD Uncensored',
  '431': 'AV(有码)/Blu-Ray Censored',
  '432': 'AV(无码)/Blu-Ray Uncensored',
  '433': 'IV(写真图集)',
  '434': 'Music(无损)',
  '436': 'AV(网站)/0Day',
  '437': 'AV(有码)/DVDiSo Censored',
  '440': 'AV(Gay)/HD',
  '444': '紀錄',
  '445': 'IV',
  '446': 'H-ACG',
  '447': '遊戲',
  '448': 'TV遊戲',
  '449': '動漫',
  '450': '其他',
  '451': '教育影片',
  '110': 'Music',
  '115': 'AV(有码)',
  '120': 'AV(无码)',
  '442': '有聲書'
};

// 默认视频编码映射
const DEFAULT_VIDEO_CODEC_MAP = {
  '1': 'H.264(x264/AVC)',
  '2': 'VC-1',
  '3': 'Xvid',
  '4': 'MPEG-2',
  '16': 'H.265(x265/HEVC)',
  '19': 'AV1',
  '21': 'VP8/9',
  '22': 'AVS'
};

// 默认音频编码映射
const DEFAULT_AUDIO_CODEC_MAP = {
  '1': 'FLAC',
  '2': 'APE',
  '3': 'DTS',
  '4': 'MP2/3',
  '5': 'OGG',
  '6': 'AAC',
  '7': 'Other',
  '8': 'AC3(DD)',
  '9': 'TrueHD',
  '10': 'TrueHD Atmos',
  '11': 'DTS-HD MA',
  '12': 'E-AC3(DDP)',
  '13': 'E-AC3 Atoms(DDP Atoms)',
  '14': 'LPCM/PCM',
  '15': 'WAV'
};

// 全局映射缓存（所有实例共享）
let globalStandardMap = null;
let globalCategoryMap = null;
let globalVideoCodecMap = null;
let globalAudioCodecMap = null;
let isInitializing = false;
let initPromise = null;

// PT API类
class PTAPI {
  constructor(request = options => uni.request(options)) {
    const config = getConfig();
    this.baseUrl = config.pt.baseUrl;
    this.endpoints = config.pt.endpoints;
    this.request = request;
    this.qbApi = new QBAPI(request);

    // 在构造函数中定义方法，确保在微信小程序环境中可以正常访问
    this.queryHistory = async function(torrentIds = []) {
      try {
        const requestBody = {
          tids: torrentIds
        };

        const result = await this.post('/api/tracker/queryHistory', requestBody);

        // 检查M-Team API的响应格式
        if (result && result.code === '0') {
          return {
            success: true,
            data: result.data
          };
        } else {
          return {
            success: false,
            message: result?.message || result?.msg || '查询历史失败'
          };
        }
      } catch (error) {
        console.error('查询种子历史异常:', error);
        return {
          success: false,
          message: '查询历史失败: ' + error.message
        };
      }
    };

    this.checkTorrentDownloaded = function(torrentId, torrentSize, historyData) {
      if (!historyData || !historyData.historyMap) {
        return { downloaded: false, history: null };
      }
      const history = historyData.historyMap[torrentId];
      if (!history) {
        return { downloaded: false, history: null };
      }
      const downloadedReal = parseInt(history.downloadedReal) || 0;
      const timesCompleted = parseInt(history.timesCompleted) || 0;
      const isDownloaded = downloadedReal >= torrentSize || timesCompleted >= 1;
      return { downloaded: isDownloaded, history: history };
    };
  }

  // 确保所有映射已初始化
  async ensureMappingsInitialized() {
    // 如果已经有缓存，直接返回
    if (globalStandardMap && globalCategoryMap && globalVideoCodecMap && globalAudioCodecMap) {
      return;
    }

    // 如果正在初始化，等待初始化完成
    if (isInitializing && initPromise) {
      await initPromise;
      return;
    }

    // 开始初始化
    isInitializing = true;
    initPromise = Promise.all([
      this.fetchStandardList().catch(error => {
        console.error('标准列表初始化失败:', error);
        globalStandardMap = DEFAULT_STANDARD_MAP;
      }),
      this.fetchCategoryList().catch(error => {
        console.error('分类列表初始化失败:', error);
        globalCategoryMap = DEFAULT_CATEGORY_MAP;
      }),
      this.fetchVideoCodecList().catch(error => {
        console.error('视频编码列表初始化失败:', error);
        globalVideoCodecMap = DEFAULT_VIDEO_CODEC_MAP;
      }),
      this.fetchAudioCodecList().catch(error => {
        console.error('音频编码列表初始化失败:', error);
        globalAudioCodecMap = DEFAULT_AUDIO_CODEC_MAP;
      })
    ]);

    try {
      await initPromise;
    } finally {
      isInitializing = false;
      initPromise = null;
    }
  }

  // 获取标准列表
  async fetchStandardList() {
    // 先尝试从缓存读取
    const cached = uni.getStorageSync('pt_standard_map');
    if (cached) {
      globalStandardMap = cached;
      return;
    }

    // 从API获取
    const response = await this.post('/api/torrent/standardList', {});

    if (response && response.code === '0' && Array.isArray(response.data)) {
      // 转换为映射对象
      globalStandardMap = {};
      response.data.forEach(item => {
        globalStandardMap[item.id] = item.name;
      });

      // 保存到缓存
      uni.setStorageSync('pt_standard_map', globalStandardMap);
    } else {
      throw new Error('获取标准列表失败');
    }
  }

  // 获取分类列表
  async fetchCategoryList() {
    // 先尝试从缓存读取
    const cached = uni.getStorageSync('pt_category_map');
    if (cached) {
      globalCategoryMap = cached;
      return;
    }

    // 从API获取
    const response = await this.post('/api/torrent/categoryList', {});

    if (response && response.code === '0' && response.data && Array.isArray(response.data.list)) {
      // 转换为映射对象
      globalCategoryMap = {};
      response.data.list.forEach(item => {
        // 使用 nameChs (简体中文名称)
        globalCategoryMap[item.id] = item.nameChs;
      });

      // 保存到缓存
      uni.setStorageSync('pt_category_map', globalCategoryMap);
    } else {
      throw new Error('获取分类列表失败');
    }
  }

  // 获取视频编码列表
  async fetchVideoCodecList() {
    // 先尝试从缓存读取
    const cached = uni.getStorageSync('pt_video_codec_map');
    if (cached) {
      globalVideoCodecMap = cached;
      return;
    }

    // 从API获取
    const response = await this.post('/api/torrent/videoCodecList', {});

    if (response && response.code === '0' && Array.isArray(response.data)) {
      // 转换为映射对象
      globalVideoCodecMap = {};
      response.data.forEach(item => {
        globalVideoCodecMap[item.id] = item.name;
      });

      // 保存到缓存
      uni.setStorageSync('pt_video_codec_map', globalVideoCodecMap);
    } else {
      throw new Error('获取视频编码列表失败');
    }
  }

  // 获取音频编码列表
  async fetchAudioCodecList() {
    // 先尝试从缓存读取
    const cached = uni.getStorageSync('pt_audio_codec_map');
    if (cached) {
      globalAudioCodecMap = cached;
      return;
    }

    // 从API获取
    const response = await this.post('/api/torrent/audioCodecList', {});

    if (response && response.code === '0' && Array.isArray(response.data)) {
      // 转换为映射对象
      globalAudioCodecMap = {};
      response.data.forEach(item => {
        globalAudioCodecMap[item.id] = item.name;
      });

      // 保存到缓存
      uni.setStorageSync('pt_audio_codec_map', globalAudioCodecMap);
    } else {
      throw new Error('获取音频编码列表失败');
    }
  }


  // 搜索种子
  async searchTorrents(keyword, mode = 'normal', pageNumber = 1, sortField = 'CREATED_DATE', sortDirection = 'DESC') {
    // 确保映射已初始化
    await this.ensureMappingsInitialized();

    const response = await this.post(this.endpoints.search, {
      mode: mode === 'anime' ? 'normal' : mode === 'tvshow_han' ? 'tvshow' : mode,
      visible: 1,
      keyword,
      categories: mode === 'anime' ? ['405'] : [],
      videoCodecs: [],
      audioCodecs: [],
      sources: [],
      countries: mode === 'tvshow_han' ? ['30'] : [],
      labelsNew: [],
      uploadDateStart: '',
      uploadDateEnd: '',
      teams: [],
      sortDirection,
      sortField,
      pageNumber,
      pageSize: 100
    });
    if (response.code !== '0') throw new Error(response.message || 'PT 搜索失败');
    return this.transformSearchResults(response.data);
  }

  async getTorrentDetail(id) {
    const response = await this.post(this.endpoints.detail + '?id=' + encodeURIComponent(id));
    if (response.code !== '0') throw new Error(response.message || '种子详情获取失败');
    return this.transformTorrentDetail(response.data);
  }

  normalizeCategory(value) {
    const category = String(value || '');
    if (category.startsWith('电影')) return '电影';
    if (/^(影剧|综艺|电视剧)/.test(category) || ['纪录', '紀錄', '教育影片'].includes(category)) return '电视剧';
    if (['动画', '動漫', '动漫'].includes(category)) return '动漫';
    if (/AV|IV|^H-|写真/.test(category)) return '未成年';
    return '其他';
  }

  async downloadTorrent({ id, category }) {
    if (!/^\d+$/.test(String(id))) return { success: false, message: '种子编号无效' };
    return this.qbApi.send('torrents/add', {
      ptId: id,
      category: this.normalizeCategory(category)
    }, 'POST');
  }

  // 获取豆瓣信息
  async getDoubanInfo(doubanUrl) {
    try {
      // 根据API文档，使用POST方法，code参数作为URL查询参数
      const queryParams = `code=${encodeURIComponent(doubanUrl)}`;
      const requestUrl = this.endpoints.doubanInfo + '?' + queryParams;

      const response = await this.post(requestUrl);

      if (response && response.code === '0') {
        const doubanInfo = this.transformDoubanInfo(response.data);
        return doubanInfo;
      } else {
        throw new Error(response?.message || '获取豆瓣信息失败');
      }
    } catch (error) {
      console.error('获取豆瓣信息失败:', error);
      return null;
    }
  }

  // 获取IMDb信息
  async getImdbInfo(imdbUrl) {
    try {
      // 根据API文档，使用POST方法，code参数作为URL查询参数
      const queryParams = `code=${encodeURIComponent(imdbUrl)}`;
      const requestUrl = this.endpoints.imdbInfo + '?' + queryParams;

      const response = await this.post(requestUrl);

      if (response && response.code === '0') {
        const imdbInfo = this.transformImdbInfo(response.data);
        return imdbInfo;
      } else {
        throw new Error(response?.message || '获取IMDb信息失败');
      }
    } catch (error) {
      console.error('获取IMDb信息失败:', error);
      return null;
    }
  }

  // 转换豆瓣信息数据
  transformDoubanInfo(data) {
    if (!data) return null;

    // 处理导演信息（保留完整的导演列表，包含名字和照片）
    let directors = [];
    let directorNames = '未知';
    if (data.directors && Array.isArray(data.directors) && data.directors.length > 0) {
      directors = data.directors.map((d) => ({
        name: d.name || '未知',           // 导演名字
        coverUrl: d.coverUrl || '',       // 导演照片
        latinName: d.latinName || '',     // 导演英文名
        subjectId: d.subjectId || '',     // 导演ID
        imdbId: d.imdbId || '',          // 导演IMDb ID
        character: d.character || '导演'   // 角色（通常是"导演"）
      }));
      directorNames = directors.map((d) => d.name).join(' / ');
    }

    // 处理主演信息（保留完整的演员列表，包含名字和照片）
    let actors = [];
    let mainCast = [];
    if (data.actors && Array.isArray(data.actors) && data.actors.length > 0) {
      actors = data.actors.slice(0, 10).map((actor) => ({
        name: actor.name || '未知',          // 演员名字
        coverUrl: actor.coverUrl || '',      // 演员照片
        latinName: actor.latinName || '',    // 演员英文名
        subjectId: actor.subjectId || '',    // 演员ID
        imdbId: actor.imdbId || '',          // 演员IMDb ID
        character: actor.character || '',    // 饰演角色
        title: actor.title || ''             // 演员简介
      }));
      mainCast = actors.map((actor) => actor.name);  // 兼容旧格式
    }


    return {
      // 基本信息
      translatedName: data.title || '未知',
      filmName: data.originalTitle || data.title || '未知',
      year: data.year || '未知',
      countries: data.countries || [],
      genres: data.genres || [],
      language: data.languages || [],
      releaseDate: data.pubdate && data.pubdate.length > 0 ? data.pubdate[0] : '未知',

      duration: data.durations && data.durations.length > 0 ? data.durations[0] : '未知',
      directors: directors,              // 导演完整列表（新增）

      // 主演信息
      actors: actors,                    // 演员完整列表（新增）

      // 其他信息
      intro: data.intro || '',
      coverUrl: data.coverUrl || '',
      tags: data.tags || [],
    };
  }

  // 转换IMDb信息数据
  transformImdbInfo(data) {
    if (!data) return null;

    // 处理导演信息（保留完整的导演列表，包含名字和照片）
    let directors = [];
    let directorNames = '未知';
    if (data.director && Array.isArray(data.director) && data.director.length > 0) {
      directors = data.director.map((d) => ({
        name: d.name || '未知',           // 导演名字
        coverUrl: d.titleThumbImageUrl || '',       // 导演照片
        latinName: d.name || '',     // 导演英文名（IMDb通常就是英文名）
        subjectId: d.imdb || '',     // 导演IMDb ID
        imdbId: d.imdb || '',        // 导演IMDb ID
        character: '导演'             // 角色（通常是"导演"）
      }));
      directorNames = directors.map((d) => d.name).join(' / ');
    }

    // 处理主演信息（保留完整的演员列表，包含名字和照片）
    let actors = [];
    let mainCast = [];
    if (data.cast && Array.isArray(data.cast) && data.cast.length > 0) {
      actors = data.cast.slice(0, 10).map((actor) => ({
        name: actor.name || '未知',          // 演员名字
        coverUrl: actor.thumb || '',         // 演员照片
        latinName: actor.name || '',         // 演员英文名（IMDb通常就是英文名）
        subjectId: actor.imdb || '',         // 演员IMDb ID
        imdbId: actor.imdb || '',            // 演员IMDb ID
        character: Array.isArray(actor.character) ? actor.character.join(' / ') : (actor.character || ''),    // 饰演角色
        title: ''                            // 演员简介（IMDb数据中没有这个字段）
      }));
      mainCast = actors.map((actor) => actor.name);  // 兼容旧格式
    }

    // 处理国家信息
    let countries = [];
    if (data.country && Array.isArray(data.country)) {
      countries = data.country.map(c => c.text || c);
    }

    // 处理语言信息
    let languages = [];
    if (data.languages && Array.isArray(data.languages)) {
      languages = data.languages.map(l => l.text || l);
    }

    // 处理类型信息
    let genres = [];
    if (data.genre && Array.isArray(data.genre)) {
      genres = data.genre.map(g => g.mainGenre || g);
    }

    // 处理时长信息
    let duration = '未知';
    if (data.runtime && Array.isArray(data.runtime) && data.runtime.length > 0) {
      const runtime = data.runtime[0];
      if (runtime.time) {
        duration = `${runtime.time}分钟`;
      }
    }

    return {
      // 基本信息
      translatedName: data.title || '未知',
      filmName: data.originalTitle || data.title || '未知',
      year: data.year || '未知',
      countries: countries,
      genres: genres,
      language: languages,
      releaseDate: '未知', // IMDb数据中没有明确的发布日期

      // 制作信息
      duration: duration,
      directors: directors,              // 导演完整列表

      // 主演信息
      actors: actors,                    // 演员完整列表

      // 其他信息
      intro: data.plotoutline || '',
      coverUrl: data.photo || '',
      tags: [], // IMDb数据中没有标签信息

      // 评分信息
      rating: data.rating || '',
      votes: data.votes || '',
    };
  }

  async post(path, data = {}, contentType = 'application/json') {
    const response = await this.request({
      url: this.baseUrl + path,
      method: 'POST',
      data,
      header: { 'Content-Type': contentType, Accept: 'application/json' }
    });
    if (response.statusCode < 200 || response.statusCode >= 300 || !response.data) {
      throw new Error(response.data?.error || 'PT 请求失败 ' + response.statusCode);
    }
    return { ...response.data, code: String(response.data.code) };
  }

  // 过滤并处理标签
  filterAndProcessLabels(labels) {
    if (!labels || !Array.isArray(labels)) {
      return [];
    }

    return labels.filter((label) => {
      // 过滤掉纯数字标签
      return !/^\d+$/.test(label);
    }).map((label) => {
      return {
        text: label,
        type: this.getLabelType(label)
      };
    });
  }

  // 获取标签类型
  getLabelType(label) {
    if (label === '中字') {
      return 'chinese_sub';
    } else if (label === '中配') {
      return 'chinese_dub';
    } else if (label === '4k') {
      return 'k4';
    } else if (label === 'HDR' || label === 'hdr10' || label === 'HDR10') {
      return 'hdr';
    } else if (label === 'FREE') {
      return 'free';
    } else if (label === 'Dolvi' || label === 'DOLVI') {
      return 'dolvi';
    } else {
      return 'default';
    }
  }

  // 转换搜索结果
  transformSearchResults(data) {
    if (!data || !data.data) {
      return {
        items: [],
        total: 0,
        pageNumber: 1,
        pageSize: 100,
        totalPage: 1
      };
    }

    const items = data.data.map((item, index) => {
      // 处理描述文本 - 限制长度避免样式问题
      let shortDescription = item.smallDescr || '';
      if (shortDescription.length > 60) {
        shortDescription = shortDescription.substring(0, 60) + '...';
      }

      // 使用API返回的collection字段作为收藏状态
      const isFavorite = item.collection === true;

      // 检查是否有有效评分
      const hasValidRating = (item.doubanRating && item.doubanRating > 0) || (item.imdbRating && item.imdbRating > 0);

      // 过滤并处理标签
      const processedLabelsNew = this.filterAndProcessLabels(item.labelsNew || []);

      return {
        id: item.id,
        createdDate: item.createdDate,
        lastModifiedDate: item.lastModifiedDate,
        name: item.name,
        title: item.name, // 添加title字段，与search.vue保持一致
        hasChineseSubtitle: item.hasChineseSubtitle === true,
        smallDescr: item.smallDescr,
        shortDescription, // 处理后的短描述
        imdb: item.imdb,
        imdbRating: item.imdbRating || 0,
        douban: item.douban,
        doubanRating: item.doubanRating || 0,
        doubanLink: item.douban || '',
        imdbLink: item.imdb || '',
        dmmCode: item.dmmCode,
        author: item.author,
        source: this.getSourceName(item.source),
        medium: item.medium,
        category: this.getCategoryName(item.category),
        standard: this.getStandardName(item.standard),
        videoCodec: this.getVideoCodecName(item.videoCodec),
        audioCodec: this.getAudioCodecName(item.audioCodec),
        team: item.team,

        size: item.size,
        formattedSize: this.formatFileSize(item.size),

        countries: item.countries || [],
        numfiles: item.numfiles,
        labels: item.labels || [],
        labelsNew: processedLabelsNew, // 使用处理后的标签

        status: {
          id: item.status ? item.status.id : null,
          createdDate: item.status ? item.status.createdDate : null,
          lastModifiedDate: item.status ? item.status.lastModifiedDate : null,
          pickType: item.status ? item.status.pickType : null,
          toppingLevel: item.status ? item.status.toppingLevel : null,
          toppingEndTime: item.status ? item.status.toppingEndTime : null,
          discount: item.status ? item.status.discount : null,
          discountEndTime: item.status ? item.status.discountEndTime : null,
          timesCompleted: item.status ? item.status.timesCompleted : 0,
          comments: item.status ? item.status.comments : 0,
          lastAction: item.status ? item.status.lastAction : null,
          lastSeederAction: item.status ? item.status.lastSeederAction : null,
          views: item.status ? item.status.views : 0,
          hits: item.status ? item.status.hits : 0,
          support: item.status ? item.status.support : 0,
          oppose: item.status ? item.status.oppose : 0,
          status: item.status ? item.status.status : null,
          seeders: item.status ? item.status.seeders : 0,
          leechers: item.status ? item.status.leechers : 0,
          banned: item.status ? item.status.banned : false,
          visible: item.status ? item.status.visible : true,
          promotionRule: item.status ? item.status.promotionRule : null,
          mallSingleFree: item.status ? item.status.mallSingleFree : null
        },
        imageList: item.imageList || [],
        dmmInfo: item.dmmInfo || null,
        editedBy: item.editedBy || null,
        editDate: item.editDate || null,
        canVote: item.canVote || false,
        resetBox: item.resetBox,
        collection: item.collection || false,
        isFavorite, // 添加收藏状态字段
        hasValidRating, // 添加有效评分字段
        isNew: item.isNew || false,
        isFree: item.isFree || false,
        timeRemaining: item.timeRemaining || ''
      };
    });

    return {
      items: items,
      total: parseInt(data.total) || 0,
      pageNumber: parseInt(data.pageNumber) || 1,
      pageSize: parseInt(data.pageSize) || 100,
      totalPage: parseInt(data.totalPages) || 1
    };
  }

  // 转换单个搜索结果项
  transformSearchResultItem(item) {
    return {
      id: item.id,
      name: item.name || '',
      smallDescr: item.smallDescr || '',
      category: item.category || '',
      source: item.source || '',
      medium: item.medium || '',
      standard: item.standard || '',
      videoCodec: item.videoCodec || '',
      audioCodec: item.audioCodec || '',
      team: item.team || '',
      size: parseInt(item.size) || 0,
      numfiles: parseInt(item.numfiles) || 0,
      labels: item.labels || '',
      labelsNew: item.labelsNew || [],
      msUp: parseInt(item.msUp) || 0,
      anonymous: item.anonymous === true,
      status: item.status ? {
        seeders: parseInt(item.status.seeders) || 0,
        leechers: parseInt(item.status.leechers) || 0,
        timesCompleted: parseInt(item.status.timesCompleted) || 0,
        comments: parseInt(item.status.comments) || 0,
        views: parseInt(item.status.views) || 0,
        hits: parseInt(item.status.hits) || 0,
        support: parseInt(item.status.support) || 0,
        oppose: parseInt(item.status.oppose) || 0,
        discount: item.status.discount || '',
        pickType: item.status.pickType || '',
        toppingLevel: parseInt(item.status.toppingLevel) || 0
      } : {
        seeders: 0,
        leechers: 0,
        timesCompleted: 0,
        comments: 0,
        views: 0,
        hits: 0,
        support: 0,
        oppose: 0,
        discount: '',
        pickType: '',
        toppingLevel: 0
      },
      imdb: item.imdb || '',
      imdbRating: item.imdbRating ? parseFloat(item.imdbRating) : null,
      douban: item.douban || '',
      doubanRating: item.doubanRating ? parseFloat(item.doubanRating) : null,
      createdDate: item.createdDate || '',
      lastModifiedDate: item.lastModifiedDate || ''
    };
  }

  // 获取分类名称
  getCategoryName(category) {
    // 使用全局映射，如果没有则使用默认映射
    const map = globalCategoryMap || DEFAULT_CATEGORY_MAP;
    return map[category] || category || '未知';
  }

  // 获取标准名称
  getStandardName(standard) {
    // 使用全局映射，如果没有则使用默认映射
    const map = globalStandardMap || DEFAULT_STANDARD_MAP;
    return map[standard] || standard || '未知';
  }

  // 获取视频编码名称
  getVideoCodecName(codec) {
    // 使用全局映射，如果没有则使用默认映射
    const map = globalVideoCodecMap || DEFAULT_VIDEO_CODEC_MAP;
    return map[codec] || codec || '未知';
  }

  // 获取音频编码名称
  getAudioCodecName(codec) {
    // 使用全局映射，如果没有则使用默认映射
    const map = globalAudioCodecMap || DEFAULT_AUDIO_CODEC_MAP;
    return map[codec] || codec || '未知';
  }

  // 获取来源名称
  getSourceName(source) {
    const sourceMap = {
      '1': 'Bluray',
      '3': 'DVD',
      '4': 'Remux',
      '5': 'HDTV/TV',
      '6': 'Other',
      '8': 'Web-DL',
      '10': 'CD'
    };
    const result = sourceMap[source] || source || '未知';
    return result;
  }

  // 格式化文件大小
  formatFileSize(bytes) {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  // 解析媒体信息
  parseMediaInfo(mediaInfo) {
    if (!mediaInfo) {
      return null;
    }

    // 如果已经是对象，直接返回
    if (typeof mediaInfo === 'object') {
      return mediaInfo;
    }

    // 如果是字符串，解析MediaInfo文本
    if (typeof mediaInfo === 'string') {
      return this.parseMediaInfoString(mediaInfo);
    }

    return null;
  }

  // 解析MediaInfo字符串
  parseMediaInfoString(mediaInfoText) {
    // 处理换行符，支持 \n、\r\n 和 ↵
    const lines = mediaInfoText.replace(/\r\n/g, '\n').replace(/↵/g, '\n').split('\n');
    const parsedInfo = {
      duration: '未知',
      frameRate: '未知',
      audioTrack: '未知',
      subtitles: '未知',
      resolution: '未知',
      bitrate: '未知',
      profile: '未知',
      settings: '未知',
      fileSize: '未知',
      format: '未知',
      hdrFormat: '未知',
      colorSpace: '未知',
      bitDepth: '未知'
    };

    let currentSection = '';

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();

      // 跳过空行
      if (!line) continue;

      // 检测章节
      if (line === 'General') {
        currentSection = 'general';
        continue;
      } else if (line === 'Video') {
        currentSection = 'video';
        continue;
      } else if (line === 'Audio') {
        currentSection = 'audio';
        continue;
      } else if (line === 'Text') {
        currentSection = 'text';
        continue;
      }

      // 解析具体信息
      if (line.includes(':')) {
        const colonIndex = line.indexOf(':');
        const key = line.substring(0, colonIndex).trim();
        const value = line.substring(colonIndex + 1).trim();

        // General 部分
        if (currentSection === 'general') {
          if (key.includes('Duration')) {
            parsedInfo.duration = value;
          } else if (key.includes('Overall bit rate')) {
            parsedInfo.bitrate = value;
          } else if (key.includes('File size')) {
            parsedInfo.fileSize = value;
          } else if (key.includes('Format') && !key.includes('version')) {
            parsedInfo.format = value;
          }
        }

        // Video 部分
        else if (currentSection === 'video') {
          if (key.includes('Format') && !key.includes('Info') && !key.includes('profile')) {
            parsedInfo.profile = value;
          } else if (key.includes('Format/Info')) {
            parsedInfo.settings = value;
          } else if (key.includes('HDR format')) {
            parsedInfo.hdrFormat = value;
          } else if (key.includes('Width') && key.includes('pixels')) {
            // 提取宽度
            const widthMatch = key.match(/(\d+)\s+pixels/);
            if (widthMatch) {
              // 查找对应的Height行
              for (let j = i + 1; j < lines.length && j < i + 3; j++) {
                const nextLine = lines[j].trim();
                if (nextLine.includes('Height') && nextLine.includes('pixels')) {
                  const heightMatch = nextLine.match(/(\d+)\s+pixels/);
                  if (heightMatch) {
                    parsedInfo.resolution = `${widthMatch[1]}x${heightMatch[1]}`;
                    break;
                  }
                }
              }
            }
          } else if (key.includes('Frame rate') && !key.includes('mode')) {
            parsedInfo.frameRate = value;
          } else if (key.includes('Bit rate') && !key.includes('mode')) {
            parsedInfo.bitrate = value;
          } else if (key.includes('Color space')) {
            parsedInfo.colorSpace = value;
          } else if (key.includes('Bit depth')) {
            parsedInfo.bitDepth = value;
          }
        }

        // Audio 部分
        else if (currentSection === 'audio') {
          if (key.includes('Format') && !key.includes('Info')) {
            parsedInfo.audioTrack = value;
          } else if (key.includes('Language')) {
            parsedInfo.audioTrack = value;
          } else if (key.includes('Title')) {
            parsedInfo.audioTrack = value;
          }
        }

        // Text 部分
        else if (currentSection === 'text') {
          if (key.includes('Language')) {
            if (parsedInfo.subtitles === '未知') {
              parsedInfo.subtitles = value;
            } else {
              // 避免重复添加相同语言
              const existingLanguages = parsedInfo.subtitles.split(', ');
              if (existingLanguages.indexOf(value) === -1) {
                parsedInfo.subtitles += ', ' + value;
              }
            }
          }
        }
      }
    }

    return parsedInfo;
  }

  // 从descr字段解析影视信息
  parseMovieInfoFromDescr(descr) {
    if (!descr) return null;

    // 解析descr中的影视信息
    const movieInfo = {
      translatedName: this.extractFromDescr(descr, '片名'),
      filmName: this.extractFromDescr(descr, '片名'),
      year: this.extractFromDescr(descr, '年代'),
      country: this.extractFromDescr(descr, '产地'),
      category: this.extractFromDescr(descr, '类别'),
      language: this.extractFromDescr(descr, '语言'),
      releaseDate: this.extractFromDescr(descr, '上映日期'),
      episodes: this.extractFromDescr(descr, '集数'),
      runtime: this.extractFromDescr(descr, '片长'),
      director: this.extractFromDescr(descr, '导演'),
      writer: this.extractFromDescr(descr, '编剧'),
      mainCast: this.extractCastFromDescr(descr),
      summary: this.extractSummaryFromDescr(descr)
    };

    // 如果所有字段都是未知，返回null
    const hasValidData = Object.values(movieInfo).some(value =>
      value && value !== '未知' && value !== '' && !Array.isArray(value) ||
      (Array.isArray(value) && value.length > 0)
    );

    return hasValidData ? movieInfo : null;
  }

  // 从descr中提取指定字段的值
  extractFromDescr(descr, fieldName) {
    const regex = new RegExp(`◎${fieldName}\\s*[：:]\\s*([^\\n◎]+)`, 'g');
    const match = regex.exec(descr);
    return match ? match[1].trim() : '未知';
  }

  // 从descr中提取主演信息
  extractCastFromDescr(descr) {
    const castSection = descr.match(/◎主\s*演\s*[：:]([\\s\\S]*?)(?=◎|$)/);
    if (!castSection) return [];

    const castText = castSection[1];
    const castList = castText
      .split(/[\\n\\r]+/)
      .map(line => line.trim())
      .filter(line => line && !line.startsWith('◎'))
      .map(line => line.replace(/^[\\s\\u3000]+/, '')) // 移除开头的空格和全角空格
      .filter(line => line.length > 0);

    return castList.slice(0, 10); // 最多取10个主演
  }

  // 从descr中提取简介
  extractSummaryFromDescr(descr) {
    const summaryMatch = descr.match(/◎简\s*介\\s*[：:]([\\s\\S]*?)(?=\\r\\n!|$)/);
    return summaryMatch ? summaryMatch[1].trim() : '';
  }


  // 检查是否为新资源
  checkIfNew(data) {
    if (!data.createdDate) return false;
    const created = new Date(data.createdDate);
    const now = new Date();
    const diffDays = (now - created) / (1000 * 60 * 60 * 24);
    return diffDays <= 2; // 7天内为新资源
  }

  // 检查是否为免费资源
  checkIfFree(data) {
    return data.status && data.status.discount === 'free';
  }

  // 格式化剩余时间
  formatTimeRemaining(data) {
    if (!data.timeRemaining) return '';
    // 这里可以添加时间格式化逻辑
    return data.timeRemaining;
  }

  // 转换种子详情
  transformTorrentDetail(data) {
    if (!data) return null;

    return {
      id: data.id,
      title: data.name || '', // 使用title字段，与master分支保持一致
      name: data.name || '',
      smallDescr: data.smallDescr || '',
      hasChineseSubtitle: data.hasChineseSubtitle === true,
      category: this.getCategoryName(data.category),
      source: this.getSourceName(data.source),
      medium: data.medium || '',
      standard: this.getStandardName(data.standard),
      videoCodec: this.getVideoCodecName(data.videoCodec),
      audioCodec: this.getAudioCodecName(data.audioCodec),
      team: data.team || '',
      size: parseInt(data.size) || 0,
      formattedSize: this.formatFileSize(data.size),
      numfiles: parseInt(data.numfiles) || 0,
      labels: data.labels || [],
      labelsNew: data.labelsNew || [],
      msUp: parseInt(data.msUp) || 0,
      anonymous: data.anonymous === true,
      infoHash: data.infoHash || '',
      status: {
        seeders: data.status ? data.status.seeders : 0,
        leechers: data.status ? data.status.leechers : 0,
        timesCompleted: data.status ? data.status.timesCompleted : 0,
        views: data.status ? data.status.views : 0,
        comments: data.status ? data.status.comments : 0,
        support: data.status ? data.status.support : 0
      },
      imdb: data.imdb || '',
      imdbRating: data.imdbRating ? parseFloat(data.imdbRating) : 0,
      douban: data.douban || '',
      doubanRating: data.doubanRating ? parseFloat(data.doubanRating) : 0,
      doubanLink: data.douban ||  '',
      imdbLink: data.imdb || '',
      imageList: data.imageList || [],
      createdDate: data.createdDate || '',
      lastModifiedDate: data.lastModifiedDate || '',
      author: data.author || '',
      editedBy: data.editedBy || '',
      editDate: data.editDate || '',
      // 新增字段
      countries: data.countries || [],
      descr: data.descr || '',
      nfo: data.nfo || null,
      mediaInfo: this.parseMediaInfo(data.mediainfo) || undefined,
      movieInfo: this.parseMovieInfoFromDescr(data.descr) || null,
      isNew: this.checkIfNew(data),
      isFree: this.checkIfFree(data),
      timeRemaining: this.formatTimeRemaining(data)
    };
  }
}

export default PTAPI;
