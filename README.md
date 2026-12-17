# 馒头 PT for fnOS

这是一个面向 x86_64 飞牛 NAS 的原生 FPK。飞牛负责安装、启停、桌面入口和登录校验。Go 服务使用独立应用用户运行，通过 Unix Socket 接收飞牛统一网关的请求。界面由 Vue 3 和 uni-app H5 构建，运行时无需 Docker、Node.js 或微信开发者工具。

在飞牛桌面打开「馒头 PT」，或从同一域名的 `/app/mantoupt/` 访问。仅飞牛管理员可用。管理员共享 NAS 上的一份 PT、TMDB 和 qBittorrent 配置。建议用局域网或配置了可信 HTTPS 的飞牛入口访问。

## 搜索与下载

「搜索」默认展示本周热门影片和最新资源，点海报可直接搜索片名。输入关键词后按回车，按类型、大小或做种数筛选和排序。电影和剧集默认按豆瓣或 IMDb 编号合并，点海报展开版本。只搜到一部影片时会自动展开。点排序旁的列表图标，可按原始文件名逐条查看。点击资源名查看详情。

点击下载图标后，可在确认面板核对版本、大小和任务分类。点版本信息可展开完整文件名。点「开始下载」后，NAS 会获取签名链接并交给本机 qBittorrent。添加成功后可继续浏览，也可点底部提示里的「查看下载」，查看按添加时间排列的全部任务。

「下载」按添加时间显示最新任务。可以搜索任务名、筛选状态和分类，或新建磁力链接和 HTTP(S) 种子链接任务。点进任务查看进度、路径、速度和做种信息。删除需要确认，后台会强制保留文件。顶部「发现」和「订阅」菜单提供影视排行、番剧、播放日程、RSS 订阅和自动下载规则。

## 手机端

在手机的飞牛 App 里打开「馒头 PT」。[飞牛 App 的 WebUI 容器](https://developer.fnnas.com/docs/core-concepts/app-entry/) 从 1.36.0 起支持自定义导航。应用请求隐藏默认标题、返回键和手机状态栏，首页海报延伸到屏幕顶端。飞牛保留右上角菜单，详情页有独立返回键。更早的客户端仍显示系统标题栏。

手机竖屏下可以左右滑动首页剧照和海报，点海报或「搜资源」按片名和分类检索。底部导航可以切换搜索、下载、发现和订阅。下载列表可直接暂停或恢复，点进详情才能移除任务。点右上角的加号打开新建任务面板。

## 构建

在项目根目录执行。开发时使用 Go 1.24、Node.js 24 和 [飞牛 fnpack 1.3.4](https://developer.fnnas.com/docs/cli/fnpack/)。本地开发工具可放在 tools 目录下。如果已安装在 PATH 里，直接运行 scripts/build.sh 即可。

```sh
npm --prefix web ci --ignore-scripts
npm --prefix web test
go test -race ./...
go vet ./...
FNPACK=./tools/fnpack ./scripts/build.sh
```

构建生成的 mantoupt.fpk 是未签名的自用安装包。用飞牛应用中心的「手动安装」上传。升级前同步调整 fpk/manifest、web/manifest.json 和前端包版本。配置存放在应用数据目录，升级沿用已有配置。

## 首次配置

后端固定访问 `http://127.0.0.1:8085`，对应同一台飞牛上的 qBittorrent Web UI。安装包和仓库不包含密钥。新设备首次安装后，在登录该设备的管理员页面里，通过 ego-browser 的 Node 环境调用以下函数。将 page 设为已登录的飞牛页面对象，并传入原小程序配置文件的绝对路径。

```js
const { importSettings } = await import('file:///path/to/fnos-mantoupt/scripts/import.mjs')
const status = await importSettings(page, '/path/to/private/api-config.js')
console.log(status)
```

导入工具在本机读取原配置，使用该实例临时生成的 RSA 公钥加密后提交。返回 204 表示完成，409 表示已有配置。导入后刷新应用即可。HTTP 无法验证服务器身份，远程部署请优先使用 HTTPS。

凭据仅保存在 NAS 的 `$TRIM_PKGVAR/credentials.json`，权限为 0600。更换密钥时，先停止应用，通过受信任的本机管理通道修改 username、password、tmdb、pt 四个字段并保留应用用户所有权和权限，再从应用中心启动。不要将此文件放入仓库或安装包。
