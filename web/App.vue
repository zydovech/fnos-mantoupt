<script>
import { h, render } from 'vue'
import Navigation from './components/Navigation.vue'

export default {
  onLaunch() {
    render(h(Navigation, { route: this.$router.currentRoute }), document.getElementById('navigation'))
  }
}
</script>

<style>
@import "./static/styles/library.css";
:root {
  color-scheme: dark;
  --bg: #111317;
  --surface: #1c1f25;
  --raised: #282c34;
  --ink: #f4f5f7;
  --muted: #9ba2b0;
  --line: #2c3037;
  --accent: #ff9159;
  --good: #50d6ad;
  --gutter: clamp(22px, 2.55vw, 44px);
  --primary-color: var(--accent);
  --nav-height: 60px;
  --safe-top: env(safe-area-inset-top, 0px);
  --safe-bottom: env(safe-area-inset-bottom, 0px);
  --viewport-height: 100vh;
  --viewport-top: 0px;
}
html, body, uni-page-body {
  color: var(--ink);
  background: var(--bg);
  font: 14px/1.5 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",system-ui,sans-serif;
  font-variant-numeric: tabular-nums;
  text-rendering: optimizeLegibility;
}
#app { padding-top: var(--nav-height); box-sizing: border-box; }
.is-detail #app { padding-top: calc(var(--nav-height) + 40px); }
html,body,uni-app,uni-page,uni-page-body,uni-page-wrapper { --window-bottom: 0px !important; }
uni-tabbar, uni-page-head { display: none !important; }
uni-button::after { border: none; }
uni-button, select, input, textarea { font-family: inherit; }
uni-button:not([disabled]), [role=button], [role=link], select, a { cursor:pointer; }
input,textarea { user-select:text; }
.uni-input-placeholder, .uni-textarea-placeholder { color:#848b99; }
:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
input:focus-visible,textarea:focus-visible { outline:none; }
::-webkit-scrollbar { width:6px; height:6px; }
::-webkit-scrollbar-thumb { border-radius:8px; background:#40444d; }
::-webkit-scrollbar-track { background:transparent; }
uni-modal .uni-mask { background:#03050999; backdrop-filter:blur(5px); }
uni-modal .uni-modal { border-radius:16px; max-width:430px; text-align:left; padding:24px; box-sizing:border-box; color:var(--ink); background:var(--surface); border:1px solid #ffffff17; box-shadow:0 16px 50px #0006; }
uni-modal .uni-modal__hd { padding:0; }
uni-modal .uni-modal__title { font-size:17px; color:var(--ink); font-weight:600; }
uni-modal .uni-modal__bd { padding:14px 0 22px; color:#c7cbd4; font-size:14px; line-height:1.65; overflow-wrap:anywhere; white-space:pre-line; }
uni-modal .uni-modal__ft { justify-content:flex-end; line-height:34px; font-size:14px; gap:10px; }
uni-modal .uni-modal__btn { color:var(--ink) !important; background:var(--raised); flex:none; border-radius:8px; padding:0 16px; cursor:pointer; }
uni-modal .uni-modal__btn_primary { color:#24140b !important; background:var(--accent); font-weight:600; }
uni-modal .uni-modal__btn_primary[style*="255, 136, 134"] { background:#ff8886; }
uni-modal .uni-modal__btn:hover { filter:brightness(1.13); }
uni-modal .uni-modal__ft::after, uni-modal .uni-modal__btn::after { display:none; }
@media (min-width:701px) and (pointer:coarse) {
  :root { --gutter:max(24px,env(safe-area-inset-left),env(safe-area-inset-right)); --nav-height:calc(60px + var(--safe-top)); }
  uni-page-body { padding-bottom:var(--safe-bottom); }
}
@media (max-width:700px) {
  :root {
    --gutter: max(17px, env(safe-area-inset-left, 0px), env(safe-area-inset-right, 0px));
    --nav-height: calc(46px + var(--safe-top));
    --menu-space: calc(100px + env(safe-area-inset-right, 0px));
    --bottom-tabs: calc(55px + max(6px, var(--safe-bottom)));
    -webkit-tap-highlight-color: transparent;
    -webkit-text-size-adjust: 100%;
    scroll-padding-block: calc(var(--nav-height) + 12px) calc(var(--bottom-tabs) + 12px);
  }
  body { overscroll-behavior-y: none; }
  #app { padding-top:var(--nav-height); }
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
