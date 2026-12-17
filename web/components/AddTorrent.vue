<script setup>
import { nextTick, onBeforeUnmount, onMounted, shallowRef } from 'vue'
import { ArrowDownToLine, ChevronDown, CircleAlert, Folder, Link2, LoaderCircle, X } from 'lucide-vue-next'

const props = defineProps({
  api: { type: Object, required: true },
  categories: { type: Array, required: true },
  initialCategory: { type: String, default: '' }
})
const emit = defineEmits(['added', 'cancel'])
const dialog = shallowRef()
const url = shallowRef('')
const category = shallowRef(props.initialCategory)
const busy = shallowRef(false)
const error = shallowRef('')

function focusUrl() {
  dialog.value?.querySelector('textarea')?.focus({ preventScroll: true })
}

onMounted(() => {
  dialog.value.showModal()
  focusUrl()
})
onBeforeUnmount(() => dialog.value.close())

function cancel() {
  if (!busy.value) emit('cancel')
}

function onKey(event) {
  if (event.key !== 'Enter' || event.isComposing || event.target.tagName !== 'TEXTAREA') return
  event.preventDefault()
  if (!event.repeat) submit()
}

async function submit() {
  if (busy.value || !url.value.trim()) return
  busy.value = true
  error.value = ''
  try {
    const result = await props.api.addTorrent(url.value.trim(), { category: category.value })
    if (!result.success) {
      error.value = result.message
      return
    }
    uni.showToast({ title: '已提交到 qBittorrent', icon: 'none' })
    emit('added')
  } finally {
    busy.value = false
    if (error.value) nextTick(focusUrl)
  }
}
</script>

<template>
  <dialog ref="dialog" class="new-torrent" aria-label="新建任务" aria-modal="true" :aria-busy="busy"
    @cancel.prevent="cancel" @click.self="cancel" @keydown="onKey">
    <section>
      <header>
        <Link2 class="download-icon" :size="21" />
        <h2>新建下载任务</h2>
        <button class="close" aria-label="关闭" tabindex="0" :disabled="busy"
          @keydown.enter.prevent="cancel" @keydown.space.prevent="cancel" @click="cancel"><X :size="18" /></button>
      </header>
      <div class="field-label">下载链接</div>
      <textarea v-model="url" class="url" aria-label="下载链接" :adjust-position="false" :maxlength="-1" :disabled="busy"
        placeholder="粘贴磁力链接或 HTTP(S) 种子地址" @input="error = ''" />
      <div v-if="error" class="form-error" role="alert"><CircleAlert :size="15" />{{ error }}</div>
      <div class="category-row">
        <div class="field-label"><Folder :size="18" />任务分类</div>
        <div class="category-field">
          <select v-model="category" aria-label="任务分类" :disabled="busy">
            <option value="">无分类</option>
            <option v-for="item in categories" :key="item" :value="item">{{ item }}</option>
          </select>
          <ChevronDown :size="15" />
        </div>
      </div>
      <footer>
        <button class="submit" tabindex="0" :disabled="busy || !url.trim()" @click="submit"
          @keydown.enter.prevent="submit" @keydown.space.prevent="submit">
          <LoaderCircle v-if="busy" class="spinner" :size="19" /><ArrowDownToLine v-else :size="19" />
          {{ busy ? '正在添加' : '开始下载' }}
        </button>
      </footer>
    </section>
  </dialog>
</template>

<style scoped>
.new-torrent {
  box-sizing: border-box;
  position: fixed;
  inset: 0;
  margin: auto;
  padding: 0;
  width: min(468px, 100vw - 32px);
  max-height: calc(100dvh - 28px);
  overflow-y: auto;
  overscroll-behavior: contain;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 23px;
  color: var(--ink);
  color-scheme: light;
  font: inherit;
  font-size: 14px;
  box-shadow: var(--shadow);
}
.new-torrent::backdrop { background: var(--scrim, #20355055); backdrop-filter: blur(4px); }
section { padding: 20px 24px 24px; }
header, footer, .form-error { display: flex; align-items: center; gap: 10px; }
header h2 { font-size: 19px; font-weight: 600; margin: 0; }
.download-icon { color: var(--accent); }
footer { justify-content: flex-end; margin-top: 26px; }
.new-torrent button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 35px;
  padding: 0 18px;
  margin: 0;
  border-radius: 8px;
  cursor: pointer;
  font: inherit;
  line-height: 1;
  background: var(--raised);
  border: 0;
  color: var(--ink);
}
.new-torrent button::after { border: 0; }
.new-torrent .close { margin-left: auto; width: 32px; height: 32px; padding: 0; color: var(--muted); background: var(--bg); border-radius: 50%; }
.new-torrent .close:not([disabled]):hover { color: var(--ink); background: var(--raised); }
.new-torrent .submit {
  width:100%; height:48px; gap:8px; background:var(--action); color:#fff;
  border-radius:14px; font-size:16px; font-weight:640;
}
.spinner { animation:spin 1s linear infinite; }
@keyframes spin { to { transform:rotate(360deg); } }
.category-row .field-label { display:flex; align-items:center; gap:9px; }
.category-row .field-label svg { color:var(--muted); }
.new-torrent .submit:not([disabled]):hover { background: var(--accent); }
.new-torrent button[disabled] { color:var(--muted); background:var(--raised); cursor:default; }
.new-torrent button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.field-label { margin: 20px 0 8px; font-size: 13px; font-weight: 500; }
.url, select {
  box-sizing: border-box;
  width: 100%;
  padding: 10px 12px;
  font: inherit;
  line-height: 1.55;
  color: var(--ink);
  background: var(--bg);
  border-radius: 8px;
  border: 1px solid var(--line);
}
.url { height: 100px; overflow-wrap: anywhere; }
.url :deep(.uni-textarea-placeholder) { color: var(--muted); }
.url :deep(textarea) { color: var(--ink); caret-color: var(--accent); outline: none; }
.category-field { position: relative; }
select { height: 38px; padding: 0 32px 0 12px; appearance: none; cursor: pointer; }
.category-field svg { position: absolute; top: 12px; right: 12px; color: var(--muted); pointer-events: none; }
select:focus, .url:focus-within { outline: 0; border-color: var(--accent); }
.form-error { color: var(--danger); font-size: 13px; margin-top: 9px; gap: 6px; }
.form-error svg { flex: none; }
@media (max-width: 700px) {
  .new-torrent {
    --height: var(--viewport-height, 100dvh);
    --available:calc(var(--height) - var(--safe-top) - var(--safe-bottom));
    --keyboard: max(0px, calc(100% - var(--viewport-top, 0px) - var(--height)));
    inset: auto 0 var(--keyboard);
    width: 100%;
    max-width: none;
    margin: 0;
    max-height: calc(var(--height) - var(--safe-top, 0px) - 6px);
    border: none;
    border-radius: 26px 26px 0 0;
    font-size: 15px;
  }
  .new-torrent::backdrop { touch-action: none; }
  section { padding: 0 max(20px,var(--gutter)); }
  header {
    height: clamp(46px, calc(var(--height) * .14), 62px);
    gap: 8px;
  }
  header h2 { font-size: 19px; }
  .new-torrent .close, .new-torrent .close:not([disabled]):hover { position:relative; width:44px; height:44px; margin-right:-9px; background:none; }
  .new-torrent .close::before { content:''; position:absolute; inset:7px; background:var(--bg); border-radius:50%; }
  .new-torrent .close:not([disabled]):hover::before { background: var(--raised); }
  .close svg { position: relative; width: 18px; height: 18px; }
  .field-label { font-size: 14px; margin: 0 0 8px; }
  section > .field-label { display:none; }
  .url {
    height: clamp(46px, calc(var(--available) - 195px), 108px);
    font-size: 16px;
    line-height: 1.45;
    border-radius: 11px;
  }
  .url :deep(textarea) { font-size: 16px; }
  .url :deep(.uni-textarea-placeholder) { font-size: 14px; }
  .category-row {
    margin-top: clamp(2px, calc(var(--available) - 260px), 10px);
    display: flex;
    align-items: center;
    gap: 20px;
  }
  .category-row .field-label { flex: none; margin: 0; }
  .category-field { min-width: 0; flex: 1; }
  select {
    height: 44px;
    padding-right: 25px;
    font-size: 16px;
    text-align: right;
    text-align-last: right;
    background: transparent;
    color: var(--muted);
    border: none;
    text-overflow: ellipsis;
  }
  .category-field svg { right: 1px; top: 14px; }
  footer {
    position: sticky;
    bottom: 0;
    background: var(--surface);
    margin: 0;
    padding:10px 0 max(18px,var(--safe-bottom));
  }
  .new-torrent footer .submit { height:clamp(44px,calc(var(--available) - 228px),51px); }
}
</style>
