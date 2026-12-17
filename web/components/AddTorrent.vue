<script setup>
import { onMounted, onUnmounted, shallowRef } from 'vue'
import { ChevronDown, X } from 'lucide-vue-next'

const props = defineProps({
  api: { type: Object, required: true },
  categories: { type: Array, required: true },
  initialCategory: { type: String, default: '' }
})
const emit = defineEmits(['added', 'cancel'])
const url = shallowRef('')
const category = shallowRef(props.initialCategory)
const busy = shallowRef(false)
const error = shallowRef('')

function cancel() {
  if (!busy.value) emit('cancel')
}

function onKey(event) {
  if (event.key === 'Escape') cancel()
}

onMounted(() => document.addEventListener('keydown', onKey))
onUnmounted(() => document.removeEventListener('keydown', onKey))

async function submit() {
  if (busy.value || !url.value.trim()) return
  busy.value = true
  error.value = ''
  try {
    const result = await props.api.addTorrent(url.value, { category: category.value })
    if (!result.success) {
      error.value = result.message
      return
    }
    uni.showToast({ title: '已提交到 qBittorrent', icon: 'none' })
    emit('added')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="task-backdrop" @click.self="cancel">
    <section class="new-torrent" role="dialog" aria-modal="true" aria-label="新建任务">
      <header>
        <span>新建任务</span>
        <button class="close" aria-label="关闭" @click="cancel"><X :size="18" /></button>
      </header>
      <div class="fields">
        <div class="field-label">下载链接</div>
        <textarea v-model="url" class="url" aria-label="下载链接" :focus="true" :maxlength="-1" :disabled="busy"
          placeholder="粘贴磁力链接或 HTTP / HTTPS 种子地址" @input="error = ''" />
        <div v-if="error" class="form-error">{{ error }}</div>
        <div class="field-label">任务分类</div>
        <div class="category-field">
          <select v-model="category" aria-label="任务分类" :disabled="busy">
            <option value="">无分类</option>
            <option v-for="item in categories" :key="item" :value="item">{{ item }}</option>
          </select>
          <ChevronDown :size="15" />
        </div>
      </div>
      <footer>
        <button class="cancel" :disabled="busy" @click="cancel">取消</button>
        <button class="submit" :disabled="busy || !url.trim()" @click="submit">
          {{ busy ? '提交中' : '开始下载' }}
        </button>
      </footer>
    </section>
  </div>
</template>

<style scoped>
.task-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: grid;
  place-items: center;
  background: rgba(22, 32, 50, .28);
  padding: 14px;
}
.new-torrent {
  width: min(458px, 100%);
  max-height: 100%;
  box-sizing: border-box;
  overflow-y: auto;
  background: #fff;
  border-radius: 12px;
  color: #20242e;
  font-size: 13px;
  box-shadow: 0 8px 24px rgba(23, 32, 48, .12);
}
header, footer { display: flex; align-items: center; padding: 16px 22px; }
header { justify-content: space-between; border-bottom: 1px solid #e8ebf0; font-size: 16px; font-weight: 600; }
footer { gap: 10px; justify-content: flex-end; padding: 22px; }
.new-torrent button {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  margin: 0;
  min-width: 74px;
  height: 32px;
  padding: 0 15px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 13px;
  line-height: 1;
  background: #fff;
  border: 1px solid #dae0e8;
  color: #424b5b;
}
.new-torrent button::after { border: 0; }
.new-torrent .close { min-width: 24px; width: 24px; height: 24px; padding: 0; border: 0; color: #7a8291; }
.new-torrent .submit { background: #2764e7; color: #fff; border-color: #2764e7; }
.new-torrent button:hover { filter: brightness(.96); }
.new-torrent button[disabled] { opacity: .5; cursor: default; }
.fields { padding: 0 22px; }
.field-label { margin: 18px 0 8px; font-weight: 500; }
.url, select {
  width: 100%;
  padding: 9px 11px;
  font: inherit;
  line-height: 1.55;
  color: inherit;
  background: white;
  border-radius: 6px;
  border: 1px solid #dae0e8;
  box-sizing: border-box;
}
.url { height: 94px; }
.category-field { position: relative; }
select { height: 34px; padding: 0 32px 0 10px; appearance: none; cursor: pointer; }
.category-field svg { position: absolute; top: 10px; right: 10px; color: #7a8291; pointer-events: none; }
select:focus, .url:focus-within { outline: 0; border-color: #2764e7; }
.form-error { color: #cf3843; margin-top: 8px; }
</style>
