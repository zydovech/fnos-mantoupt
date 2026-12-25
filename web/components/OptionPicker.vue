<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef } from 'vue'
import { Check, ChevronDown, X } from 'lucide-vue-next'

const props = defineProps({
  modelValue: { type: [String, Number], default: '' },
  options: { type: Array, default: () => [] },
  label: { type: String, default: '请选择' },
  placeholder: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
  variant: { type: String, default: 'pill' },
  alignRight: { type: Boolean, default: false }
})

const emit = defineEmits(['update:modelValue', 'change'])

const root = shallowRef(null)
const sheet = shallowRef(null)
const list = shallowRef(null)
const open = shallowRef(false)
const menuStyle = shallowRef({})

const normalizedOptions = computed(() => props.options.map(item => {
  if (Array.isArray(item)) {
    return { value: item[0], label: String(item[1] ?? item[0]) }
  }
  if (item && typeof item === 'object') {
    return { value: item.value, label: String(item.label ?? item.name ?? item.value ?? '') }
  }
  return { value: item, label: String(item ?? '') }
}))

const selectedOption = computed(() =>
  normalizedOptions.value.find(item => String(item.value) === String(props.modelValue))
)

const displayText = computed(() =>
  selectedOption.value ? selectedOption.value.label : (props.placeholder || props.label)
)

function isSelected(item) {
  return String(item.value) === String(props.modelValue)
}

function positionPopover() {
  const raw = root.value
  const el = raw?.$el || raw
  if (!el || typeof el.getBoundingClientRect !== 'function' || window.innerWidth <= 700) {
    menuStyle.value = {}
    return
  }
  const rect = el.getBoundingClientRect()
  const vw = window.innerWidth
  const vh = window.innerHeight
  const width = Math.min(280, Math.max(156, Math.round(rect.width + 24)))
  let left = rect.left
  if (left + width > vw - 12) {
    left = Math.max(12, rect.right - width)
  }
  const spaceBelow = vh - rect.bottom - 14
  const spaceAbove = rect.top - 14
  const style = {
    left: `${Math.round(left)}px`,
    width: `${width}px`
  }
  if (spaceBelow < 180 && spaceAbove > spaceBelow) {
    style.bottom = `${Math.round(vh - rect.top + 6)}px`
    style.top = 'auto'
    style.maxHeight = `${Math.max(140, Math.min(320, Math.round(spaceAbove - 10)))}px`
  } else {
    style.top = `${Math.round(rect.bottom + 6)}px`
    style.bottom = 'auto'
    style.maxHeight = `${Math.max(140, Math.min(320, Math.round(spaceBelow - 10)))}px`
  }
  menuStyle.value = style
}

async function openPicker() {
  if (props.disabled || open.value) return
  positionPopover()
  open.value = true
  await nextTick()
  const dlg = sheet.value
  if (dlg && !dlg.open) {
    dlg.showModal()
    dlg.focus({ preventScroll: true })
  }
  const active = list.value?.querySelector('[aria-selected="true"]')
  active?.scrollIntoView({ block: 'nearest' })
}

function close() {
  if (!open.value) return
  open.value = false
  if (sheet.value?.open) {
    sheet.value.close()
  }
}

function pick(item) {
  const changed = String(item.value) !== String(props.modelValue)
  close()
  if (changed) {
    emit('update:modelValue', item.value)
    emit('change', item.value)
  }
}

function onResize() {
  if (open.value) positionPopover()
}

onMounted(() => {
  window.addEventListener('resize', onResize, { passive: true })
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  if (sheet.value?.open) sheet.value.close()
})
</script>

<template>
  <div ref="root" class="option-picker" :class="[`variant-${variant}`, { disabled, 'align-right': alignRight, opened: open }]">
    <button class="picker-trigger" :aria-label="label" aria-haspopup="listbox"
      :aria-expanded="open" :disabled="disabled" @click="openPicker">
      <span class="picker-text">{{ displayText }}</span>
      <ChevronDown class="picker-arrow" :size="variant === 'inline' ? 14 : 15" />
    </button>

    <dialog ref="sheet" class="picker-dialog" :style="menuStyle" tabindex="-1" :aria-label="label" aria-modal="true"
      @click.self="close" @cancel.prevent="close">
      <div class="picker-sheet">
        <div class="sheet-handle" aria-hidden="true"><span></span></div>
        <header class="sheet-head">
          <strong>{{ label }}</strong>
          <button class="sheet-close" aria-label="关闭" @click="close">
            <X :size="17" />
          </button>
        </header>
        <div ref="list" class="sheet-list" role="listbox" :aria-label="label">
          <button v-for="item in normalizedOptions" :key="String(item.value)" class="sheet-option"
            role="option" :aria-selected="isSelected(item)" :class="{ active: isSelected(item) }" @click="pick(item)">
            <span class="option-label">{{ item.label }}</span>
            <Check v-if="isSelected(item)" class="option-check" :size="16" :stroke-width="2.4" />
          </button>
        </div>
      </div>
    </dialog>
  </div>
</template>

<style scoped>
.option-picker {
  display: inline-flex;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
}
.option-picker.variant-field {
  display: flex;
  width: 100%;
}
button {
  margin: 0;
  border: 0;
  font: inherit;
  color: inherit;
  background: transparent;
  cursor: pointer;
  line-height: 1;
}
button::after { border: 0; }

.picker-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: background-color .15s, border-color .15s, color .15s;
}
.picker-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.picker-arrow {
  flex: none;
  color: var(--muted);
  transition: transform .18s ease, color .15s;
}
.option-picker.opened .picker-arrow {
  transform: rotate(180deg);
  color: var(--accent);
}
.picker-trigger[disabled] {
  opacity: .55;
  cursor: default;
}

/* Pill variant: standalone filter buttons (ranking, anime, schedule) */
.variant-pill .picker-trigger {
  height: 36px;
  padding: 0 10px 0 12px;
  border-radius: 10px;
  background: var(--surface);
  border: 1px solid var(--line);
  color: var(--ink);
  font-size: 13px;
  font-weight: 500;
  max-width: 172px;
}
.variant-pill .picker-trigger:not([disabled]):hover,
.variant-pill.opened .picker-trigger {
  background: var(--surface-soft);
  border-color: var(--line-strong);
  color: var(--accent);
}

/* Inline variant: sits seamlessly inside existing toolbar pills (search, download) */
.variant-inline .picker-trigger {
  height: 100%;
  min-height: 30px;
  padding: 0 4px 0 2px;
  color: inherit;
  font-size: inherit;
  font-weight: inherit;
}
.variant-inline .picker-trigger:not([disabled]):hover,
.variant-inline.opened .picker-trigger {
  color: var(--accent);
}

/* Field variant: full-width form input (AddTorrent, rule-edit) */
.variant-field .picker-trigger {
  width: 100%;
  height: 38px;
  padding: 0 11px 0 12px;
  border-radius: 9px;
  background: var(--bg);
  border: 1px solid var(--line);
  color: var(--ink);
  font-size: 14px;
  text-align: left;
}
.variant-field .picker-trigger:not([disabled]):hover,
.variant-field.opened .picker-trigger {
  border-color: var(--accent);
}

/* Desktop floating popover menu */
.picker-dialog {
  position: fixed;
  margin: 0;
  padding: 0;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--surface);
  color: var(--ink);
  box-shadow: var(--shadow);
  overflow: hidden;
  box-sizing: border-box;
  outline: none;
}
.picker-dialog[open] {
  animation: picker-pop .14s ease-out;
}
.picker-dialog::backdrop {
  background: transparent;
}
.picker-sheet {
  display: flex;
  flex-direction: column;
  max-height: inherit;
}
.sheet-handle, .sheet-head {
  display: none;
}
.sheet-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px;
  overflow-y: auto;
  overscroll-behavior: contain;
  max-height: 300px;
}
.sheet-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  min-height: 36px;
  padding: 0 11px;
  border-radius: 9px;
  font-size: 13.5px;
  font-weight: 480;
  color: var(--ink);
  text-align: left;
  box-sizing: border-box;
  transition: background-color .12s, color .12s;
}
.sheet-option:hover {
  background: var(--raised);
}
.sheet-option.active {
  background: var(--tint);
  color: var(--accent);
  font-weight: 620;
}
.option-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.option-check {
  flex: none;
  color: var(--accent);
}

@media (max-width: 700px) {
  .variant-pill .picker-trigger {
    width: 100%;
    max-width: none;
    height: 40px;
    padding: 0 9px 0 11px;
    font-size: 14px;
  }
  .variant-field .picker-trigger {
    height: 44px;
    font-size: 15px;
    border-radius: 10px;
  }
  .align-right .picker-trigger {
    justify-content: flex-end;
    background: transparent;
    border: 0;
    padding: 0 2px 0 8px;
    color: var(--muted);
    font-size: 15px;
  }

  /* Mobile sleek bottom sheet */
  .picker-dialog {
    inset: auto 0 0 !important;
    left: 0 !important;
    right: 0 !important;
    top: auto !important;
    bottom: 0 !important;
    width: 100% !important;
    max-width: none !important;
    max-height: min(68dvh, calc(var(--viewport-height, 100dvh) - var(--safe-top, 0px) - 24px)) !important;
    border-radius: 22px 22px 0 0;
    border-width: 1px 0 0;
    box-shadow: 0 -10px 36px rgba(15, 23, 42, 0.14);
  }
  .picker-dialog[open] {
    animation: picker-slide .2s cubic-bezier(.2, .85, .3, 1);
  }
  .picker-dialog::backdrop {
    background: var(--scrim);
    -webkit-backdrop-filter: blur(4px);
    backdrop-filter: blur(4px);
  }
  .sheet-handle {
    display: flex;
    justify-content: center;
    padding: 10px 0 2px;
  }
  .sheet-handle span {
    width: 36px;
    height: 4px;
    border-radius: 999px;
    background: var(--line-strong);
  }
  .sheet-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 18px 12px;
    border-bottom: 1px solid var(--line);
  }
  .sheet-head strong {
    font-size: 16px;
    font-weight: 680;
    color: var(--ink);
  }
  .sheet-close {
    width: 32px;
    height: 32px;
    padding: 0;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--raised);
    color: var(--muted);
  }
  .sheet-close:active {
    background: var(--line);
    color: var(--ink);
  }
  .sheet-list {
    padding: 8px 14px max(22px, var(--safe-bottom));
    gap: 4px;
    max-height: 54dvh;
  }
  .sheet-option {
    min-height: 48px;
    padding: 0 14px;
    border-radius: 12px;
    font-size: 15px;
  }
  .sheet-option:active {
    background: var(--raised);
  }
  .sheet-option.active {
    background: var(--tint);
  }
}

@keyframes picker-pop {
  from { opacity: 0; transform: translateY(-4px) scale(.98); }
}
@keyframes picker-slide {
  from { opacity: .6; transform: translateY(28px); }
}
</style>
