import { createSSRApp } from 'vue'
import App from './App.vue'

export function createApp() {
  uni.addInterceptor('request', {
    invoke(options) {
      if (options.url.startsWith('./api/')) {
        options.header = { ...options.header, 'X-Mantou-Request': '1' }
      }
    }
  })
  return { app: createSSRApp(App) }
}
