<template>
	<view class="media-view list-detail-container">
		<view v-if="loading" class="loading">
			<text>正在加载…</text>
		</view>
		<view v-else-if="error" class="error">
			<text>{{ error }}</text>
			<button class="retry-btn" @tap="loadListDetail">重试</button>
		</view>
		<view v-else-if="listDetail" class="list-content">
			<view class="list-header">
				<text class="list-title">{{ listDetail.name }}</text>
				<view class="list-meta">
					<view class="meta-item">
						<text class="meta-text">{{ listDetail.itemCount }}部</text>
					</view>
					<view class="meta-item" v-if="listDetail.favoriteCount > 0">
						<text class="meta-text">收藏 {{ listDetail.favoriteCount }}</text>
					</view>
					<view class="meta-item" v-if="listDetail.createdBy">
						<text class="meta-text">创建者 {{ listDetail.createdBy }}</text>
					</view>
				</view>
				<text class="list-description" v-if="listDetail.description">{{ listDetail.description }}</text>
			</view>
			<view class="items-section">
				<text class="section-title">列表内容</text>
				<view class="items-grid">
					<view
						v-for="item in listDetail.items"
						:key="item.id"
						class="item-card"
						@tap="onItemTap(item)"
					>
						<view class="item-poster-container">
							<img class="item-poster" :src="item.poster" alt="" decoding="async" loading="lazy" @error.once="$event.target.src = '/app/mantoupt/static/placeholder.svg'" />
							<view class="item-rating-overlay" v-if="item.rating">
								<view class="item-rating-badge">
									<text class="item-rating-value">{{ item.rating }}</text>
								</view>
							</view>
						</view>
						<text class="item-title">{{ item.title }}</text>
						<text class="item-date" v-if="item.releaseDate">{{ item.releaseDate }}</text>
					</view>
				</view>
			</view>
		</view>
	</view>
</template>

<script>
/**
 * @page ListDetailPage
 * @description 列表详情页 - 展示TMDB用户创建的列表及其包含的电影/电视剧
 *
 * 功能特性：
 * 1. 列表基本信息：名称、描述、创建者
 * 2. 列表统计：电影数量、收藏数
 * 3. 列表内容：展示所有电影/电视剧
 * 4. 点击跳转：点击电影卡片跳转到详情页
 */
import { TMDBAPI } from '../../utils/api.js'

export default {
	name: 'ListDetailPage',

	data() {
		return {
			listId: null,           // 列表ID
			listName: '',           // 列表名称（从URL传入）
			listDetail: null,       // 列表详情数据
			loading: false,         // 是否正在加载
			error: ''               // 错误信息
		}
	},

	/**
	 * 生命周期钩子：页面加载时执行
	 */
	onLoad(options) {
		this.listId = options.id
		this.listName = options.name || '列表详情'

		// 设置页面标题
		uni.setNavigationBarTitle({
			title: this.listName
		})

		this.loadListDetail()
	},

	methods: {
		/**
		 * 加载列表详情数据
		 */
		async loadListDetail() {
			if (!this.listId) return

			this.loading = true
			this.error = ''

			try {
				var response = await TMDBAPI.getListDetails(this.listId)

				if (response) {
					this.listDetail = this.transformListDetail(response)
				} else {
					this.error = '获取列表详情失败'
				}
			} catch (error) {
				console.error('加载列表详情失败:', error)
				this.error = '网络请求失败，请重试'
			} finally {
				this.loading = false
			}
		},

		/**
		 * 转换列表详情数据
		 */
		transformListDetail(data) {
			return {
				id: data.id,
				name: data.name || '未命名列表',
				description: data.description || '',
				itemCount: data.item_count || 0,
				favoriteCount: data.favorite_count || 0,
				createdBy: data.created_by || '',
				items: this.transformItems(data.items || [])
			}
		},

		/**
		 * 转换列表项数据
		 */
		transformItems(items) {
			var that = this
			return items.map(function(item) {
				var isMovie = item.media_type === 'movie'
				return {
					id: item.id,
					title: isMovie ? item.title : item.name,
					poster: item.poster_path ?
						'https://image.tmdb.org/t/p/w500' + item.poster_path : '/app/mantoupt/static/placeholder.svg',
					rating: item.vote_average ? item.vote_average.toFixed(1) : '',
					releaseDate: isMovie ? item.release_date : item.first_air_date,
					mediaType: item.media_type || 'movie'
				}
			})
		},

		/**
		 * 点击电影/电视剧卡片
		 */
		onItemTap(item) {
			var contentType = item.mediaType === 'tv' ? 'tv' : 'movie'
			uni.navigateTo({
				url: `/pages/movie-detail/movie-detail?id=${item.id}&type=${contentType}`
			})
		}
	}
}
</script>

<style src="../media-detail.css"></style>
