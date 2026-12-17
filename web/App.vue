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
html, body, uni-page-body {
  --sidebar: 172px;
  --primary-color: #2764e7;
  --window-bottom: 0px !important;
  color: #20242e;
  background: white;
  font: 14px/1.5 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
  font-variant-numeric: tabular-nums;
  text-rendering: optimizeLegibility;
}
#app { margin-left:var(--sidebar); }
uni-app, uni-page, uni-page-wrapper { --window-bottom: 0px !important; }
uni-tabbar, uni-page-head { display: none !important; }
uni-button::after { border: none; }
uni-button, select, input, textarea { font-family: inherit; }
uni-button:not([disabled]), [role=button], select, a { cursor:pointer; }
input,textarea { user-select:text; }
:focus-visible { outline:2px solid #8ab6ff; outline-offset:2px; }
::-webkit-scrollbar { width:7px; height:7px; }
::-webkit-scrollbar-thumb { border-radius:8px; background: #ccd2dc; }
::-webkit-scrollbar-track { background:transparent; }
#navigation:has(.backbar) + #app { padding-top:48px; box-sizing:border-box; }
uni-modal .uni-modal { border-radius:12px; max-width:396px; text-align:left; padding:22px; box-sizing:border-box; }
uni-modal .uni-modal__hd { padding:0; }
uni-modal .uni-modal__title { font-size:16px; font-weight:600; }
uni-modal .uni-modal__bd { padding:14px 0 22px; color:#566077; font-size:14px; line-height:1.6; overflow-wrap:anywhere; }
uni-modal .uni-modal__ft { justify-content:flex-end; line-height:32px; font-size:14px; gap:10px; }
uni-modal .uni-modal__btn { flex:none; border:1px solid #d8dce5; border-radius:6px; padding:0 16px; cursor:pointer; }
uni-modal .uni-modal__ft::after, uni-modal .uni-modal__btn::after { display:none; }
@media(max-width:700px){
  html,body,uni-page-body{--sidebar:0px}
  #app {padding-top:48px;box-sizing:border-box}
}
@media(prefers-reduced-motion:reduce){*{animation-duration:0.01ms!important;transition-duration:0.01ms!important}}
</style>
