# Analog Tools · 模拟人生工具箱

`analog-life.com/tools/` 的静态小工具合集。纯 HTML / CSS / JS，无构建步骤，
所有计算均在访客浏览器本地完成，不向服务器回传任何数据。

仓库总览见 [README.md](../README.md) 与 [README.en.md](../README.en.md)。

## 目录结构

```
app/
├── index.html            ← 工具目录首页（/tools/ 的入口）
├── sitemap.xml           ← 站点地图（部署为 /tools/sitemap.xml）
├── assets/
│   ├── css/style.css     ← 全站共享样式（浅色 / 深色主题变量）
│   ├── css/manual.css    ← 各工具使用手册的共享样式
│   ├── js/theme.js       ← 主题切换（默认跟随系统，可手动覆盖）
│   ├── js/tools.js       ← ★ 工具目录数据（添加工具改这里）
│   └── img/favicon.svg
├── s-parameter-viewer/   ← S 参数文件阅读器（含使用手册 manual.html）
├── schematic/            ← Schematic Editor 1.1.1（含使用手册 manual.html）
│   ├── assets/           ← 带内容哈希的构建产物（含独立 JointJS chunk）
│   ├── vendor/mathjax/   ← 按需加载的本地 MathJax 4.1.3 单文件（Apache-2.0）
│   └── LICENSE / THIRD_PARTY_LICENSES.txt
├── wavedrom/             ← WaveDrom 时序图绘制（含使用手册 manual.html）
│   └── vendor/           ← wavedrom 3.8.0 库文件（MIT 许可，附 LICENSE-wavedrom）
├── dev-server.js         ← 本地预览服务器（不要上传到服务器）
└── package.json          ← 本地预览脚本（不要上传到服务器）
```

## 统一视觉规范

以下是 2026-12-13 确认的工具站设计目标。适用范围为 `/tools/` 首页、工具工作区和手册，不包含 WordPress 主站。维护时与[项目开发约束](../AGENTS.md#统一视觉规范)同步。

| 元素 | A 浅色 · 蓝白 | C 深色 · 石墨灰与薄荷绿 |
|---|---|---|
| 强调色、选中态与信息栏图标 | `#205FEA` | `#55DFBD` |
| 页面、网站信息栏 | `#F4F7FB` | `#141A21` |
| 面板、工具状态栏 | `#FFFFFF` | `#191F28` |
| 画布、绘图区 | `#FDFEFE` | `#10151C` |
| 分隔线 | `#E0E6EF` | `#2C3845` |
| 主要文字 | `#1B283C` | `#E3EAF0` |
| 直线网格 | `#E7ECF3` | `#24303D` |
| 信息栏普通文字 | `#566981` | `#A2B1C4` |
| 信息栏链接 | `#384E69` | `#CFDAE7` |
| 信息栏顶部细线 | `#DCE4EF` | `#303B49` |

公共颜色在 `assets/css/style.css` 中按用途维护。用无衬线标题、统一的圆角输入框、无外框工具按钮和组间细线划分操作区。选中项用主题色和浅底，数值读数可用等宽字体。首页示意图、原理图画布和 XY 图均使用低对比度横纵直线网格。保留史密斯图和极坐标图的专用网格。手册沿用同一主题和 `assets/css/manual.css` 的排版。

首页与阅读器的 S 参数示例保持同色。S21 使用主强调色，S11 浅色用 `#15828B`、深色用 `#82AAFF`。原理图和 WaveDrom 卡片分别以运放电路和数字时序展示工具用途。

## 工具站首页布局

- 顶部左侧为 Analog Life 标识，右侧为返回主站和主题切换。主标题 Analog Tools 搭配说明及渐隐波形。每张卡片展示工具示意图、名称、简述，以及「打开工具」「使用手册」两个入口。卡片区下方保留本地处理说明和版权备案。
- 按工具数量和可用宽度选列数，同一页卡片等宽等高，每行最多四张。按 `TOOLS` 的顺序排列，末行不足时靠左，不拉伸单张卡片。下表的「+」表示滚动后的下一行。

| 工具数 | 宽屏桌面 | 普通笔记本 | 窄屏平板 | 手机 |
|---|---|---|---|---|
| 3 | 3 | 3 | 2+1 | 单列 |
| 4 | 4 | 2+2 | 2+2 | 单列 |
| 5 | 3+2 | 3+2 | 2+2+1 | 单列 |
| 6 | 3+3 | 3+3 | 2+2+2 | 单列 |
| 7 | 4+3 | 3+3+1 | 双列 | 单列 |
| 8 | 4+4 | 3+3+2 | 双列 | 单列 |
| 9 | 3+3+3 | 3+3+3 | 双列 | 单列 |

桌面和平板的工具区一次仅露出完整一行。只有一行时隐藏滚动条，多行时在卡片区右侧显示细窄的主题色纵向滚动条。支持滚轮、触控板和拖动滑块，停止后对齐整行。滚动卡片时导航、标题、波形、隐私说明和页脚保持原位。手机改用整页单列自然滚动，避免嵌套滚动。

## 双层底部状态栏

**双层底部状态栏是工具站公共组件。所有现有工具和后续新增工具均须复用，仅替换对应的开源信息和隐私说明。** 上层由工具提供实时状态，网站外壳负责统一排布和下层信息。版权、备案、图标、样式及换行行为集中维护，禁止按工具复制一份。独立版只保留自身状态栏。首页和手册保留各自的普通页脚。

1. **上层工具状态栏**沿用面板底色，实时反馈和可操作入口留在原位置。状态更新不能引起下层跳动。
2. **下层网站信息栏**横跨整页，位于工作区下方。桌面单行高 **34 px**，字号 **12 px**，左右内边距各 **22 px**，顶部 **1 px** 分隔线。此高度不包含上层。左侧依次显示代码图标、略加粗的项目或源码外链与外链图标、许可和作者、细竖线、盾牌图标与本地隐私说明。
3. **右侧公共信息**统一为 © 2026 Analog Life · [鲁ICP备2022011627号-1](https://beian.miit.gov.cn/) · [陕公网安备61010302000906号](https://www.beian.gov.cn/portal/registerSystemInfo?recordcode=61010302000906)。两项备案分别可点击，沿用 `beian` 类。
4. **空间不足时**先将版权与备案整体居中移到第二行，随后按署名、隐私和备案分组自然换行。不要截断作者或编号。手机端信息栏排在工作区之后，随页面滚动，不固定遮挡画布。

| 工具 | 上层保留的反馈 | 下层开源信息 | 下层隐私说明 |
|---|---|---|---|
| Schematic Editor | 操作提示、日志入口 | 基于开源项目 [GmKing Schematic Editor](https://github.com/KingsAnalog/GmKing-schematic-editor)（MIT 许可）· 原作者 RarityBrown | 绘制内容仅保存在本浏览器，不会上传。 |
| S 参数阅读器 | 文件、标尺读数、频率范围、频点数 | [S 参数阅读器 1.0.2 源码](https://github.com/analog-life/s-parameter-viewer) · 图标 [Lucide](https://lucide.dev/) (ISC) | 纯前端本地分析，文件不上传。 |
| WaveDrom | WaveJSON 编辑与预览反馈，保留错误提示 | 基于开源项目 [WaveDrom](https://github.com/wavedrom/wavedrom) 构建（MIT 许可）· 原作者 Aliaksei Chapyzhenka | 时序图在本浏览器中生成，内容不会上传。 |

以上为中文示例。根据实际版本维护源码链接和署名，随工具语言切换相应说明。原项目、作者及依赖许可文件仍须保留。

## 第三方组件

- **WaveDrom 3.8.0**（MIT © 2011-2026 Aliaksei Chapyzhenka），
  原项目 <https://github.com/wavedrom/wavedrom>，本地化于 `wavedrom/vendor/`。
- **Schematic Editor 1.1.1** 源自
  <https://github.com/KingsAnalog/GmKing-schematic-editor>
  （MIT © 2026 RarityBrown），构建产物与许可文本位于 `schematic/`。
  画布使用 JointJS（MPL-2.0），公式渲染使用本地化的 MathJax 4.1.3
  （Apache-2.0，`schematic/vendor/mathjax/`）。
- 编辑器构建资源来自 `source/schematic-editor/` 的 Web 产物。站点维护入口、首选项、样式和手册。版本和同步步骤记录在本地开发工作区的 `docs/schematic-editor/handoff.md`。

## 添加一个新工具

1. 新建文件夹，例如 `my-tool/`，在其中写 `index.html`，并通过
   `../assets/css/style.css` 复用全站样式与主题。
2. 打开 `assets/js/tools.js`，在 `TOOLS` 数组中增加一项：

   ```js
   {
     slug: "my-tool",      // 与文件夹名一致
     icon: "i-wave",       // 首页 index.html 中定义的图标 id
     name: "我的工具",
     desc: "一句话说明。"
   }
   ```

3. 按[首页布局](#工具站首页布局)在首页以 `demo-文件夹名` 为 SVG symbol ID 准备本地示意图、工具入口 `/tools/my-tool/` 和手册 `my-tool/manual.html`。链接使用相对路径。以上代码是当前登记格式，新增工具不应单独修改布局规则。
4. 按[双层底部状态栏](#双层底部状态栏)接入公共组件。在工作区后放置 `<footer class="tool-info"><div><span class="tool-credit">项目外链与署名</span><span class="tool-privacy">本地隐私说明</span></div></footer>`，随后加载 `../assets/js/tool-footer.js`。提供该工具的开源信息和隐私说明，确认工具原有状态反馈可用。
5. 在浅色和深色下检查单行与多行首页、滚动吸附和手册链接。验证宽屏信息栏、窄屏换行及 375 px 手机端的实际操作，确认画布、读数、署名和备案链接都可见且可用。

## 主题（深色模式）

- 默认跟随浏览器的 `prefers-color-scheme`，无需任何设置。
- 普通工具可用页头按钮手动切换。Schematic Editor 通过 Options 更改颜色模式，站点版默认简体中文。主题选择保存在访客浏览器的 `localStorage`
  （键名 `at-theme`，仅本浏览器生效，不上传）。清除该键即恢复跟随系统。
- 新页面在站点图标的 `<link rel="icon">` 上加 `data-site-favicon`，并加载共享的
  `assets/js/favicon.js`。脚本根据页面当前生效的主题选择浅色或深色 SVG。

## 部署到主站

把 `index.html`、`sitemap.xml`、`sitemap.html`、`assets/` 和各工具文件夹上传到 WordPress 网站
根目录下的 `tools/` 文件夹（与 `wp-admin`、`wp-content` 同级）。当前整站候选包
为 `../outputs/analog-tools-site-candidate-r2.zip`，归档根为 `tools/`，包含首页、
站点地图、共享 `assets/`、三个工具及其本地资源和许可，**不包含**开发服务器、
package.json、仓库 README、`source/`、维护文档和测试证据。解压到网站根目录即可
得到 `/tools/`；不要上传 `dev-server.js`、`package.json` 或仓库 README。

仅部署 WaveDrom 和 Schematic Editor 时，可使用已打包的 `../outputs/analog-tools-wavedrom-schematic-1.0.1-beta.zip`。该包自带 `tools/`，应解压到网站根目录，首页仅列这两个工具。完整 `app/` 的工具目录保留所有工具。
Apache / Nginx 会优先返回真实目录中的文件，WordPress 不受影响，也无需修改
`.htaccess` 或伪静态规则。

历史 WaveDrom 增量包 `../outputs/analog-tools-wavedrom-task06-candidate.zip` 包含
`tools/wavedrom/` 的 14 个文件。新版图标和连接权限反馈使用本次整站候选包。

部署前备份整个 `tools/` 目录，记录成员清单和逐文件 SHA-256。回滚时删除当前
`tools/` 并恢复完整备份，不要只覆盖同名文件。部署后确认 `tools/sitemap.xml`
以 `application/xml` 或 `text/xml` 返回。

## 站点地图

`sitemap.xml` 使用标准 Sitemap 命名空间，收录 `/tools/`、三个工具入口及其
`manual.html`，共 7 个唯一 HTTPS URL；不收录资源、连接器、测试页或查询参数。
中英文手册共用一个 URL。当前候选按现有首页和 Schematic 手册链接采用
`https://www.analog-life.com` 主机，裸域/www 的正式规范主机和跳转需在发布前
确认。本地预览服务器 `dev-server.js` 已以 `application/xml` 提供 `.xml` 文件。
XML 页面通过共享主题变量设置浏览器样式。首页页脚链接到 `sitemap.html`，从同一份
XML 生成工具和手册链接。目录在预览和部署环境均使用当前站点的相对路径。

## 本地预览

```bash
npm run dev            # 默认 http://127.0.0.1:7100/
npm run dev -- --port 8080
```

也可以直接用 VS Code 的 Live Server 等任意静态服务器打开本目录。

## 本地候选验证注意

Schematic Editor 的 Help 入口使用 `./manual.html`。在暂存站点验收时，检查打开的手册仍位于当前站点。
已在正式站点复验 r2 的 WaveDrom 允许和拒绝本机网络权限的行为。后续部署时复验这两条路径。
