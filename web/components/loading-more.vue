<template>
	<view class="loading-more" v-if="loading && dataLength > 0">
		<text>加载更多...</text>
	</view>

	<view v-if="!hasMore && dataLength > 0" class="no-more">
		<text>没有更多数据了</text>
	</view>
</template>

<script>
export default {
	name: 'LoadingMore',
	props: {
		loading: {
			type: Boolean,
			default: false
		},
		hasMore: {
			type: Boolean,
			default: true
		},
		dataLength: {
			type: Number,
			default: 0
		}
	}
}
</script>

<style lang="scss" scoped>
.loading-more,
.no-more {
	text-align: center;
	padding: 40rpx;
	color: var(--muted);
	font-size: 28rpx;
}
</style>
