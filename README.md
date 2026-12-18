# Analog Tools

[English](README.en.md) | 中文

Analog Tools 是 [Analog Life](https://www.analog-life.com/) 的静态小工具合集，
部署在 `https://www.analog-life.com/tools/`。纯 HTML / CSS / JavaScript，无构建步骤；
所有计算都在访客浏览器本地完成，不向服务器回传工具数据。

## 当前状态

- r2 已上线，更新了站点地图、浅深色标签页图标和 WaveDrom 本机网络权限提示。
- Schematic Editor 的 **Help** 按钮使用 `./manual.html`，在暂存站点和生产站点均打开当前站点的手册。
- 正式 HTTPS 复验确认线上 52 个文件均与 r2 清单一致。WaveDrom 的本机网络权限允许和拒绝路径均已通过。
- 站点地图按现有链接采用 `https://www.analog-life.com` 作为规范主机；裸域与
  www 的正式主机约定和跳转仍待确认。站点地图没有域名占位符。

## 工具

| 工具 | 版本 | 入口 | 手册 | 主要能力 |
|---|---|---|---|---|
| S 参数阅读器 | 1.0.2 | [打开](app/s-parameter-viewer/) | [手册](app/s-parameter-viewer/manual.html) | 打开 Touchstone `.sNp`/`.ts` 文件，比较端口与混合模曲线，标尺测量，导出 SVG。 |
| Schematic Editor | 1.1.1 | [打开](app/schematic/) | [手册](app/schematic/manual.html) | 绘制层次原理图，推导小信号传递函数，导出 SPICE/Spectre 网表。 |
| WaveDrom 时序图 | 3.8.0 | [打开](app/wavedrom/) | [手册](app/wavedrom/manual.html) | 编写 WaveJSON，实时预览数字时序图，切换主题并导出 SVG/2× PNG。 |

三个工具都可在浅色和深色模式下使用。WaveDrom 和 Schematic Editor 还提供
可选的同机 Agent 协作；S 参数阅读器只做本地文件分析。

## 本地数据处理与同机 Agent

- 工具的代码编辑、文件解析、计算、绘图和导出都在浏览器内完成；站点服务器只
  提供静态文件，不接收 Touchstone 文件、原理图源码、WaveJSON 或导出图片。
- WaveDrom 的 **Agent 连接**默认关闭。只有用户在页面的 Agent 面板点击“开始连接”
  并授权后，浏览器才会访问本机回环 `127.0.0.1` 上由用户或同机 Agent 显式启动的
  `agent/connector.mjs`（连接器 1.1.0、协议 1.1）。WaveDrom 的连接器使用固定
  文件名，Node.js 20+，下载后先核对页面提示词给出的 SHA-256；默认端口为 43766。
- Schematic Editor 也带有自己的版本化本机连接器
  （`agent/connector-1.1.1.mjs`），由用户在编辑器中主动开启；它使用独立版本和
  Node.js 22.13+ 要求，详见其手册。
- Agent 的配对码和会话令牌只保存在当前标签页运行内存及用户复制的提示词中，
  不写入站点服务器；提示词不包含当前编辑器源码、SVG 或 PNG 数据。断开、刷新、
  关闭标签页或连接器重启后，旧凭证不再可用。
- 站点不依赖外部 CDN 或云端服务。第三方库及其许可随工具置于 `app/` 内。

## 项目结构

```text
app/                         ← 要部署到站点 /tools/ 的静态内容
├── index.html               ← 工具目录首页
├── sitemap.xml              ← 站点地图（部署为 /tools/sitemap.xml）
├── sitemap.html             ← 可点击的站点地图
├── assets/                  ← 首页与各工具共用的 CSS、JS 和图标
├── s-parameter-viewer/      ← S 参数阅读器及手册
├── schematic/               ← Schematic Editor 及手册、构建产物和许可
├── wavedrom/                ← WaveDrom 及手册、3.8.0 本地内核和连接器
├── dev-server.js            ← 仅本地预览，不上传
└── package.json             ← 仅本地预览脚本，不上传
```

仓库另有：

- `source/`：独立工具源码仓库的快照（S 参数阅读器、Schematic Editor、WaveDrom），
  它们各自的 Release 和源码历史独立维护，不属于本次整站部署包。
- `docs/`：[WaveDrom 本机 Agent 协议](docs/wavedrom/agent-protocol.md)。独立源码的维护交接随本地开发工作区保存。
- `outputs/`：发布压缩包；不纳入本次 Git 站点提交。
- `AGENTS.md`：项目开发约束；[app/README.md](app/README.md) 是站点维护说明。

## 本地预览

需要 Node.js。在仓库根目录运行：

```powershell
npm --prefix app run dev
```

默认地址为 `http://127.0.0.1:7100/`。也可以进入 `app/` 后运行 `npm run dev`，
或用任意静态服务器直接打开 `app/`。本地预览以 `app/` 为站点根目录，生产部署则
位于 `/tools/` 子路径；相对路径在两种方式下都适用。

本地预览服务器 `app/dev-server.js` 以 `application/xml` 提供 `.xml` 文件，
因此可以访问 `http://127.0.0.1:7100/sitemap.xml` 检查带 CSS 样式的 XML。
首页页脚的“站点地图”链接打开 `sitemap.html`，从同一份 XML 生成可点击目录。

## 整站候选包

本仓库可以生成一个独立的整站候选 ZIP：

- 文件：`outputs/analog-tools-site-candidate-r2.zip`（本地生成，不纳入 Git）
- SHA-256：`cd9ebaf4c8cc39bbb974f9d101bdaf4a1124c5e0e4609732f2552d40e1c15dcd`
- 归档根：`tools/`
- 内容：首页、站点地图、共享 `assets/`、三个工具目录及其本地资源/许可
- 排除：`dev-server.js`、`package.json`、仓库 README、`source/`、维护文档、
  测试证据、临时目录、凭证和证书
- 清单：`.tmp-shots/tools-site-polish/site-manifest.json`
- 成员哈希：`.tmp-shots/tools-site-polish/site-members.sha256`

历史 WaveDrom 增量候选 `outputs/analog-tools-wavedrom-task06-candidate.zip` 包含
`tools/wavedrom/` 的 14 个文件。新版图标和权限反馈使用本次整站候选包。

`source/` 下各工具的独立 Release、以及 `outputs/` 中的历史包都保留不变，
与本次整站候选分开管理。

## 部署与回滚

1. 备份现有站点的整个 `tools/` 目录，记录成员清单和逐文件 SHA-256。
2. 将整站候选 ZIP 解压到 WordPress 站点根目录，使其中的 `tools/` 成为
   `/tools/`。不要上传 `app/dev-server.js`、`app/package.json` 或仓库 README。
3. 确认服务器把 `tools/sitemap.xml` 作为 `application/xml`（或 `text/xml`）返回；
   XML 文件为 UTF-8，包含 `/tools/` 首页、三个工具入口和三份手册共 7 个 URL。
   打开 XML 和 HTML 两版，检查共享样式、浅深色和手机布局。
4. 检查 `/tools/` 首页三张卡片、三个工具入口、三份手册及返回链接；WaveDrom
   还需检查 SVG/PNG 导出和本机 Agent 协作。
5. 如发布失败，删除当前 `tools/` 并恢复备份的整个目录，再核对成员清单和哈希。
   不要只覆盖同名文件，避免遗留新增或删除的文件。

将本候选部署至获授权的 HTTPS 目标后，验证 WaveDrom 在允许和拒绝本机网络权限时的行为。
正式 HTTPS 验收通过后，先提交 WaveDrom，再分批提交站点。

## 版本与许可

- 本仓库站点代码采用 [MIT License](LICENSE)。各工具及其第三方依赖保留各自许可。
- **S 参数阅读器 1.0.2**：独立源码仓库
  [analog-life/s-parameter-viewer](https://github.com/analog-life/s-parameter-viewer)（MIT）；站点
  内置 Lucide 图标许可见 [app/s-parameter-viewer/LICENSE-lucide.txt](app/s-parameter-viewer/LICENSE-lucide.txt)（ISC）。
- **Schematic Editor 1.1.1**：基于 GmKing Schematic Editor（MIT © RarityBrown），
  独立源码见 [analog-life/GmKing-schematic-editor](https://github.com/analog-life/GmKing-schematic-editor)（MIT）；
  站点版本含 JointJS（MPL-2.0）和本地 MathJax 4.1.3（Apache-2.0），许可文本位于
  [app/schematic/LICENSE](app/schematic/LICENSE) 与
  [app/schematic/THIRD_PARTY_LICENSES.txt](app/schematic/THIRD_PARTY_LICENSES.txt)。
- **WaveDrom 3.8.0**：MIT © 2011-2026 Aliaksei Chapyzhenka，上游项目
  <https://github.com/wavedrom/wavedrom>；本地内核和许可位于
  [app/wavedrom/vendor](app/wavedrom/vendor/LICENSE-wavedrom)。
- 各工具页脚、手册和 `app/README.md` 中保留了对应的开源署名和隐私说明；站点
  页脚版权与备案由公共页脚组件统一维护。

## 相关文档

- [站点维护说明](app/README.md)
- [项目开发约束](AGENTS.md)
- [WaveDrom 本机 Agent 协议](docs/wavedrom/agent-protocol.md)
- [独立源码仓库说明](source/README.md)
- 各工具使用手册：[S 参数阅读器](app/s-parameter-viewer/manual.html)、
  [Schematic Editor](app/schematic/manual.html)、
  [WaveDrom](app/wavedrom/manual.html)
