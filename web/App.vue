<script>
import { h, render } from 'vue'
import Navigation from './components/Navigation.vue'
import { initTheme } from './utils/theme.js'

export default {
  onLaunch() {
    initTheme()
    render(h(Navigation, { route: this.$router.currentRoute }), document.getElementById('navigation'))
  }
}
</script>

<style>
@import "./static/styles/library.css";
:root {
  color-scheme: light;
  --bg: #f3f6fb;
  --sidebar: #ffffff;
  --surface: #ffffff;
  --surface-soft: #f8fafd;
  --raised: #eef3f9;
  --ink: #172234;
  --ink-secondary: #3c4d66;
  --muted: #64748b;
  --line: #e4ebf4;
  --line-strong: #d1dceb;
  --accent: #2563eb;
  --action: #2f6bff;
  --action-hover: #1d56e8;
  --tint: #e8f1ff;
  --good: #0d9668;
  --good-tint: #e3f7ef;
  --warn: #c26d0a;
  --warn-tint: #fef3dc;
  --danger: #dc3545;
  --danger-tint: #fdebec;
  --blue: #2563eb;
  --violet: #7c5ce6;
  --card-shadow: 0 1px 2px rgba(15, 23, 42, 0.04), 0 6px 20px rgba(24, 48, 86, 0.045);
  --shadow: 0 14px 40px rgba(15, 23, 42, 0.12);
  --scrim: rgba(15, 23, 42, 0.36);
  --bar: rgba(243, 246, 251, 0.88);
  --bar-solid: #ffffff;
  --hero-wash: linear-gradient(125deg, #f7faff 0%, #eaf3ff 56%, #dcebff 100%);
  --gutter: clamp(18px, 2vw, 28px);
  --primary-color: var(--accent);
  --sidebar-width: 212px;
  --nav-height: 64px;
  --statusbar-height: 44px;
  --radius-card: 16px;
  --radius-control: 10px;
  --safe-top: env(safe-area-inset-top, 0px);
  --safe-bottom: env(safe-area-inset-bottom, 0px);
  --viewport-height: 100vh;
  --viewport-top: 0px;
}
html.sidebar-collapsed {
  --sidebar-width: 72px;
}
html[data-theme="dark"] {
  color-scheme: dark;
  --bg: #0f1520;
  --sidebar: #151c29;
  --surface: #1a2232;
  --surface-soft: #1f293c;
  --raised: #243045;
  --ink: #edf2fa;
  --ink-secondary: #c2cde0;
  --muted: #8b9cb5;
  --line: #263348;
  --line-strong: #354764;
  --accent: #5b94ff;
  --action: #3b78ff;
  --action-hover: #548aff;
  --tint: rgba(59, 120, 255, 0.18);
  --good: #22c58b;
  --good-tint: rgba(34, 197, 139, 0.16);
  --warn: #f0ad4e;
  --warn-tint: rgba(240, 173, 78, 0.16);
  --danger: #f26372;
  --danger-tint: rgba(242, 99, 114, 0.16);
  --blue: #5b94ff;
  --violet: #a38bfa;
  --card-shadow: 0 1px 2px rgba(0, 0, 0, 0.3), 0 8px 24px rgba(0, 0, 0, 0.24);
  --shadow: 0 16px 44px rgba(0, 0, 0, 0.48);
  --scrim: rgba(4, 8, 16, 0.62);
  --bar: rgba(15, 21, 32, 0.88);
  --bar-solid: #151c29;
  --hero-wash: linear-gradient(125deg, #1b2538 0%, #1d2d4a 58%, #1e375e 100%);
}
html, body, uni-page-body {
  color: var(--ink);
  background: var(--bg);
  font: 14px/1.5 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",system-ui,sans-serif;
  font-variant-numeric: tabular-nums;
  text-rendering: optimizeLegibility;
}
#app {
  padding-top: var(--nav-height);
  padding-left: var(--sidebar-width);
  padding-bottom: var(--statusbar-height);
  box-sizing: border-box;
  min-height: 100vh;
  transition: padding-left .2s cubic-bezier(.2, .8, .2, 1);
}
html,body,uni-app,uni-page,uni-page-body,uni-page-wrapper { --window-bottom: 0px !important; }
uni-tabbar, uni-page-head { display: none !important; }
uni-button::after { border: none; }
uni-button, select, input, textarea { font-family: inherit; }
uni-button:not([disabled]), [role=button], [role=link], select, a { cursor:pointer; }
input,textarea { user-select:text; }
.uni-input-placeholder, .uni-textarea-placeholder { color:var(--muted); }
:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
input:focus-visible,textarea:focus-visible { outline:none; }
::-webkit-scrollbar { width:6px; height:6px; }
::-webkit-scrollbar-thumb { border-radius:8px; background:var(--line-strong); }
::-webkit-scrollbar-track { background:transparent; }
uni-modal .uni-mask { background:var(--scrim); backdrop-filter:blur(5px); }
uni-modal .uni-modal { border-radius:16px; max-width:430px; text-align:left; padding:24px; box-sizing:border-box; color:var(--ink); background:var(--surface); border:1px solid var(--line); box-shadow:var(--shadow); }
uni-modal .uni-modal__hd { padding:0; }
uni-modal .uni-modal__title { font-size:17px; color:var(--ink); font-weight:600; }
uni-modal .uni-modal__bd { padding:14px 0 22px; color:var(--muted); font-size:14px; line-height:1.65; overflow-wrap:anywhere; white-space:pre-line; }
uni-modal .uni-modal__ft { justify-content:flex-end; line-height:36px; font-size:14px; gap:10px; }
uni-modal .uni-modal__btn { color:var(--ink) !important; background:var(--raised); flex:none; border-radius:9px; padding:0 16px; cursor:pointer; }
uni-modal .uni-modal__btn_primary { color:#fff !important; background:var(--action); font-weight:600; }
uni-modal .uni-modal__btn_primary[style*="181, 53, 63"],
uni-modal .uni-modal__btn_primary[style*="220, 53, 69"] { background:var(--danger); }
uni-modal .uni-modal__btn:hover { filter:brightness(.95); }
uni-modal .uni-modal__ft::after, uni-modal .uni-modal__btn::after { display:none; }
@media (min-width:701px) and (pointer:coarse) {
  :root { --gutter:max(20px,env(safe-area-inset-left),env(safe-area-inset-right)); --nav-height:calc(64px + var(--safe-top)); }
  uni-page-body { padding-bottom:var(--safe-bottom); }
}
@media (max-width:700px) {
  :root {
    --sidebar-width: 0px;
    --statusbar-height: 0px;
    --gutter: max(16px, env(safe-area-inset-left, 0px), env(safe-area-inset-right, 0px));
    --nav-height: calc(46px + var(--safe-top));
    --menu-space: calc(100px + env(safe-area-inset-right, 0px));
    --bottom-tabs: calc(55px + max(6px, var(--safe-bottom)));
    -webkit-tap-highlight-color: transparent;
    -webkit-text-size-adjust: 100%;
    scroll-padding-block: calc(var(--nav-height) + 12px) calc(var(--bottom-tabs) + 12px);
  }
  html.sidebar-collapsed { --sidebar-width: 0px; }
  body { overscroll-behavior-y: none; }
  #app { padding-left:0; padding-bottom:0; padding-top:var(--nav-height); transition:none; }
  .home-page #app { padding-top:0; }
  .is-detail #app { padding-top:calc(44px + var(--safe-top)); }
  uni-page-body { padding-bottom: var(--bottom-tabs); }
  .is-detail uni-page-body { padding-bottom: var(--safe-bottom); }
  a,uni-button,[role=link] { touch-action:manipulation; }
  input,textarea { font-size:16px; }
  ::-webkit-scrollbar { display:none; }
  uni-modal .uni-modal { width:calc(100vw - 40px); padding:22px; border-radius:20px; max-height:calc(var(--viewport-height) - 42px); overflow:auto; }
  uni-modal .uni-modal__ft { gap:10px; line-height:44px; font-size:15px; }
  uni-modal .uni-modal__btn { flex:1; padding:0 6px; border-radius:12px; }
  uni-modal .uni-modal__title { font-size:18px; }
  uni-modal .uni-modal__bd { font-size:14px; }
}
@media(prefers-reduced-motion:reduce){*{animation-duration:0.01ms!important;transition-duration:0.01ms!important;scroll-behavior:auto!important}}
</style>
