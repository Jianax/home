# jclaw · powered by pharmaxi

[首页](https://www.jclaw.top/) · [全部产品](https://www.jclaw.top/catalog) · [JCLAW TV](https://www.jclaw.top/tv/)

2.1 候选版沿用横向导航。首次访问使用深色，可手动切换主题、暂停背景。选择产品后可以直接下滑，也可点击进入同一介绍。首页支持方向键、拖动和 Ctrl+K 搜索。打开业务站点需要明确操作。

## 构建与验证

使用 Node.js 22 或更新版本和 Python 3。执行 `npm run check` 验证、构建并核对公开文件。独立电视及其测试产物保留在 `dist/`。**Cloudflare Pages 发布目录为 `release/pages/`**，仅包含允许公开的页面、资源、路由和接口。

本机安装仓库锁定的开发依赖后，执行 `npm start` 运行 Pages 本地环境。电视管理功能需要单独配置本机测试绑定。门户不使用电视口令验证身份。可以用 `python tests/site-browser.py --url http://127.0.0.1:8788 --artifacts <仓库外的目录>` 对本地站点检查导航与状态，端口以 Wrangler 实际输出为准。

## 维护

产品代码以稳定 ID 放在 `portal/modules/`，首页样式在 `portal/home/`。`portal/v2/products.mjs` 负责注册。仅部署文件不会开通真实账号。默认只提供公开介绍和已核准的业务入口，待上线模块只展示规划。通过 `/version.json` 可核对版本和源码修订号。部署前请阅读[接入与恢复说明](docs/portal-operations.md)。

## 旧电视的历史说明

以下沿用 S10 开发记录，仅用于核对原节目与历史构建。入口、部署目录和使用方式以上述 2.0 说明为准。

### JCLAW Home · S10 节目式导航

一个可以每天使用的TV工具导航。当前主界面使用S10大屏、薄奶油包边、机身换台旋钮、开关／暂停／设置三枚按键、七频道及屏内菜单，没有独立遥控器。每个网站独立开发动画，不扩成浏览器操作系统。

## 接手入口

直接连接GitHub读取 [AGENTS.md](AGENTS.md) → [当前状态](docs/context/STATUS.md) → [PLAN.md](PLAN.md)。

[对话成果索引](docs/context/README.md)、[用户决定](docs/context/DECISIONS.md)、[否定方向](docs/context/REJECTED.md)、[独立美学规范](DESIGN.md)、[模块边界](ARCHITECTURE.md)、[动画接口](ANIMATION_API.md)。docs/history只记录旧状态，不据其重复导入源码。

## 已实际入库

- 核心S10、原始reference和冻结核心baseline、七网站Canvas16幕：af23c76。
- 关键决定与接续文档：c32fe3e起。
- 原始研究、主题代码、172独立SVG图标等194个归档文件：d8207d8。
- [16个历史SVG及原始生成源码](archive/reuse/cinematic-original/)：f716a43，逐文件匹配原交付SHA-256；不是生产SVG接口或新视觉精修。

[历史资源目录](archive/README.md)区分已入库与缺项。完整旧TV合集、早期八主题SVG/CSS三维及部分旧媒体仍在#9，不能宣称全对话全部实物归档完成。

## 一个网站一个模块和开发任务

| 网站 | src/animations/sites/下目录 | 分幕 | 任务 |
|---|---|---|---|
| 临床工具集 | cth | 6 | [#2](https://github.com/laojia-a/home/issues/2) |
| 临研知视 | clinical-vision | 3 | [#3](https://github.com/laojia-a/home/issues/3) |
| BE Workbench | be-workbench | 3 | [#4](https://github.com/laojia-a/home/issues/4) |
| EZCTD | ezctd | 1 | [#5](https://github.com/laojia-a/home/issues/5) |
| BE Solo | be-solo | 1 | [#6](https://github.com/laojia-a/home/issues/6) |
| BE Oracle | be-oracle | 1 | [#7](https://github.com/laojia-a/home/issues/7) |
| 2026学习资料 | study-2026 | 1 | [#8](https://github.com/laojia-a/home/issues/8) |

每个目录包含index.js、renderers.js、manifest.json、README.md；共享绘制在shared，Canvas实例在contract，registry只组合网站。主界面机身在`src/ui/tv-shell.js`，设置菜单在`src/ui/settings-menu.js`，配置、时钟和导航分别位于`src/settings`、`src/player`和`src/navigation`；`runtime.js`仍负责协调，尚需继续拆分。线上全站接入配置由 Pages Function 和 KV 管理，见 `docs/deployment/SHARED-CONFIG-20260917.md`。

屏幕公共叠层只在左上显示站点图标、名称和分幕。图标取自已归档的`os-design`导航资产并内嵌到单文件构建；它们不是已核验的各网站正式品牌Logo。

## 当前执行顺序

归档 [#9](https://github.com/laojia-a/home/issues/9) 和开发分线进行。[#10 设置](https://github.com/laojia-a/home/issues/10) 与 [#11 播放器/导航](https://github.com/laojia-a/home/issues/11) 已开始模块拆分，剩余完整生命周期和跨渲染器宿主仍待实现。历史大包缺失不阻塞核心开发，但阻塞完整便携包验收。总任务 [#1](https://github.com/laojia-a/home/issues/1)。

## 构建与验证

Node.js22、Python3；当前生产源码没有第三方运行依赖安装步骤。浏览器测试另需Playwright及Chromium。

```sh
npm run check
python3 scripts/restore_cinematic.py
python3 tests/browser.py --content
python3 tests/parity.py
python3 tests/archived_svg.py
python3 tests/collection.py
```

没有npm run dev。Windows需确认python3命令；file://使用构建输出dist/index.html，不直接双击根ES模块开发入口。七网站预览在dist/previews；只有真实archive/earlier-tv.html存在才生成完整dist/portable.html。

本轮run [34939772081](https://github.com/laojia-a/home/actions/runs/34939772081) 实际通过：10单元/构建/边界及基线哈希，19浏览器流程，128个固定Canvas帧，16个历史SVG的seek/冻结像素/resume。结果及截图已提交 [docs/evidence/cinematic-recovery-20260915](docs/evidence/cinematic-recovery-20260915/)。这不是最终视觉确认，也不是全档案往返、file://、远程字体或直播验证。

当前分支已接入沉浸式机身布局并拆出部分宿主模块；七网站Canvas节目、原始参考、冻结核心基线、外部业务站点和域名未改，也未部署。损坏临时导入片段的历史证据保存在docs/development/INTERRUPTED-TRANSFER-20260915.json。
