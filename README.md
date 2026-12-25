# 追影（CineFlow）for fnOS

这是一个面向 x86_64 飞牛 NAS 的原生影视发现与下载管理 FPK（底层包标识保持 `mantoupt` 以兼容无缝升级）。飞牛负责安装、启停、桌面入口和登录校验。Go 服务使用独立应用用户运行，通过 Unix Socket 接收飞牛统一网关的请求。界面由 Vue 3 和 uni-app H5 构建，运行时无需 Docker 或 Node.js。

在飞牛桌面打开「追影」，或从同一域名的 `/app/mantoupt/` 访问。仅飞牛管理员可用。管理员共享 NAS 上的一份 PT、TMDB 和 qBittorrent 配置。建议用局域网或配置了可信 HTTPS 的飞牛入口访问。

## 搜索与下载

「搜索」默认展示本周热门影片和最新资源，点海报可直接搜索片名。输入关键词后按回车，按类型、大小或做种数筛选和排序。搜索结果和最新资源按种子逐条显示，保留原始文件名和独立的下载入口。点击种子名查看详情。桌面端也可以点击名称、大小、做种、下载中或发布时间的列标题排序。

点击下载图标后，可在确认面板核对版本、大小和任务分类。点版本信息可展开完整文件名。点「开始下载」后，NAS 会获取签名链接并交给本机 qBittorrent。添加成功后可继续浏览，也可点底部提示里的「查看下载」，查看按添加时间排列的全部任务。

「下载」按添加时间显示最新任务。可以搜索任务名、筛选状态和分类，或新建磁力链接和 HTTP(S) 种子链接任务。点进任务查看进度、路径、速度和做种信息。删除需要确认，后台会强制保留文件。左侧可折叠侧边栏提供搜索、下载、影视排行、番剧、播放日程、RSS 订阅和自动下载入口，底部状态栏实时显示 qBittorrent 速率和自动升级状态，右上角支持浅色/深色主题切换。

## 自动升级

应用支持自动拉取 GitHub 仓库（默认 `zydovech/fnos-mantoupt`）的最新稳定 Release 并完成安全自升级：

- 后台定期查询 GitHub Releases API；若遇 API 限流或网络受限，会自动回退至 `github.com/<owner>/<repo>/releases/latest` 重定向解析最新版本号。
- 下载 `mantoupt.fpk` 前后严格校验 `SHA256SUMS.txt` / GitHub 资产摘要与 FPK 内部 `manifest` 的 `appname`、架构和 `app.tgz` MD5 校验和，解压到应用数据目录并运行新版本 `--version` 自检，通过后原子切换并无缝重启（保留原进程号与 Unix Socket）。
- 点击左侧边栏底部版本号或右上角更新图标，可查看升级状态、手动检查更新、一键升级、切换拉取的 GitHub 仓库地址、调整检查周期（支持每 1 小时至每 3 天）、配置可选的 GitHub HTTPS 加速前缀，或一键回滚到 FPK 安装包自带版本。
- 仓库内置 [`.github/workflows/release.yml`](.github/workflows/release.yml)：推送新版本到 `main` 分支、推送 `v*` 标签或手动触发 workflow 时，GitHub Actions 会自动运行全部前后端测试、使用官方 `fnpack 1.3.4` 打包 `mantoupt.fpk`、校验产物并发布带 `SHA256SUMS.txt` 的 GitHub Release，供飞牛 NAS 自动拉取升级。

## 手机端

在手机的飞牛 App 里打开「追影」。[飞牛 App 的 WebUI 容器](https://developer.fnnas.com/docs/core-concepts/app-entry/) 从 1.36.0 起支持自定义导航。应用请求隐藏默认标题、返回键和手机状态栏，首页海报延伸到屏幕顶端。飞牛保留右上角菜单，详情页有独立返回键。更早的客户端仍显示系统标题栏。

手机竖屏下可以左右滑动首页剧照和海报，点海报或「搜资源」按片名和分类检索。底部导航可以切换搜索、下载、发现和订阅。下载列表可直接暂停或恢复，点进详情才能移除任务。点右上角的加号打开新建任务面板。

## 构建

在项目根目录执行。开发时使用 Go 1.24、Node.js 24 和 [飞牛 fnpack 1.3.4](https://developer.fnnas.com/docs/cli/fnpack/)。本地开发工具可放在 tools 目录下。如果已安装在 PATH 里，直接运行 scripts/build.sh 即可。

```sh
npm --prefix web ci --ignore-scripts
npm --prefix web test
node --test scripts/import.test.mjs
go test -race ./...
go vet ./...
FNPACK=./tools/fnpack ./scripts/build.sh
```

构建生成的 mantoupt.fpk 是未签名的自用安装包。用飞牛应用中心的「手动安装」上传。发布新版本时同步调整 `fpk/manifest`、`web/manifest.json` 和 `web/package.json` 版本号并推送到 GitHub，GitHub Actions 会自动构建并发布 Release，已安装应用即可自动拉取升级（升级沿用已有配置）。

## 首次配置

应用连接同一台飞牛上的 qBittorrent Web UI，地址为 `http://127.0.0.1:8085`。升级时保留原有配置，不需要重复导入。

首次安装时，在开发机的仓库目录外创建仅本人可读写的 `credentials.json`。将以下四个空字符串分别填入 qBittorrent 用户名、密码、TMDB API 密钥和 M-Team（馒头）PT API 密钥。

```json
{
  "username": "",
  "password": "",
  "tmdb": "",
  "pt": ""
}
```

在 Ego 浏览器中以管理员身份登录目标飞牛，确认设备地址，优先使用可信 HTTPS。在 ego-browser 的 Node 环境中，将 `page` 设为该页面对象，把示例的两个路径换成本机绝对路径。

```js
const { importSettings } = await import('file:///path/to/fnos-mantoupt/scripts/import.mjs')
const status = await importSettings(page, '/path/to/private/credentials.json')
console.log(status)
```

脚本在本机读取配置，使用目标应用临时生成的 RSA 公钥加密后提交。返回 204 后刷新应用即可。若提示 409，表示已有配置，导入操作不会覆盖原值。

应用在 NAS 的 `$TRIM_PKGVAR/credentials.json` 中以明文保存配置，文件权限为 `0600`。导入后请妥善保管开发机上的配置文件，避免将其放进仓库或安装包。更换密钥时，先停止应用，通过受信任的本机管理通道修改 NAS 上的配置，保留文件所有者和权限，再从应用中心启动。
