# AIX 智能下载器 · X 页面修复版（非官方）

> **归属声明：本项目不是原创作品，也不是 AIX 官方项目。**
> 本项目基于已有的 **AIX智能下载器（AIX Downloader）9.0.58** 浏览器扩展代码做兼容性调整。
> 原版扩展的代码、名称、图标、图片、文案及其他资源，其版权归 **AixDownloader 开发者及原权利人** 所有。
> 本仓库与原作者没有隶属、合作或背书关系，仅保留并致谢原版作者的工作成果。

> **Attribution / Non-original work**
> This is an unofficial, community-made compatibility patch. It is **not** an original project and is **not** affiliated with or endorsed by the AIX Downloader authors. It is derived from the existing AIX Downloader 9.0.58 extension. All original code, branding and assets remain the property of their respective rights holders.

## 原版 AIX 智能下载器

- 原版名称：AIX智能下载器（AIX Downloader）
- Chrome Web Store：<https://chromewebstore.google.com/detail/aix-downloaderpicturevide/ibdfeimkglcmdejppabkaidpippniiob>
- 原版官网：<https://aixdownloader.com/>
- 原版更新记录：<https://aixdownloader.com/zh/update-history>
- 原版扩展 ID：`ibdfeimkglcmdejppabkaidpippniiob`
- 本补丁采用的原版版本：`9.0.58`
- 原版未修改文件快照：本仓库的 [`upstream/original-extension-9.0.58/`](upstream/original-extension-9.0.58)，共 74 个文件，直接取自本机 Chrome 中安装的 9.0.58 扩展。

原版 9.0.58 关键文件 SHA-256（未修改版本）：

| 文件 | SHA-256 |
| --- | --- |
| `manifest.json` | `ddfd993ac559584f7017bfd9860331b33926246eda902479ba135f9da91e3beb` |
| `wMJG0TnYEZ.js` | `105ef11cd1678ad5c00ad1a5b824e1fb5690a8ab1d929a5aa565becf93d5d1db` |
| `background.js` | `c2bbb8856c86b646ea5caf820d026106a9372524fea87a048b7cf2c1e93a39da` |

## 这个补丁做了什么

2026 年的 X 网页改版后，AIX 9.0.58 的 X 下载按钮不再出现，原因有三处：

1. X 不再使用 AIX 硬编码的 `css-175oi2r r-1iusvr4 r-16y2uox r-1777fci r-kzbkwu` 等旧类名，时间线 `<article>` 也改成了内外嵌套结构；
2. X 的 GraphQL 接口从 `x.com/i/api/graphql/...` 迁到 `api.x.com/graphql/...`；
3. 视频数据从 `legacy.extended_entities.media` 迁到顶级 `media_entities2`，推文对象结构也变了。旧按钮脚本即便匹配到 DOM，也读不到视频。

本仓库只针对 **X** 做了以下调整，原版其他站点逻辑没有改动：

| 文件（相对 `aix-downloader/`） | 变更 | 说明 |
| --- | --- | --- |
| `x-fix.js` | 新增 | 在 MAIN world 中包装 `fetch`（并兜底 XHR），只解析 X 的 GraphQL 响应，把媒体数据暂存在页面内存中，不向外发送。 |
| `wMJG0TnYEZ.js` | 修改 | 复用原版图标、面板、下载逻辑；重写 `initElementsData`，改为扫描最内层 `<article>`，从 `/status/<id>` 链接关联新接口数据，适配 `media_entities2`，在视频右上角插入下载按钮。 |
| `wMJG0TnYEZ.js` | 修改（9.0.58.2） | 面板改为点击后挂到 `document.body` 并以 `position: fixed` 按视口定位，解决个人主页等页面的 `<article>` 带 `overflow: hidden` 时把面板裁成一条白边的问题。 |
| `manifest.json` | 修改 | 名称改为 `AIX X 修复版`，版本 `9.0.58.2`；加入 `x-fix.js`；去掉 `key`（用未打包方式加载）；不再在 X 上加载失效的旧 `assets/videoScripts/tw.js`。 |
| `background.js` | 修改 | 仅移除 `onInstalled` 时自动打开 aixdownloader.com 欢迎页/更新记录页的逻辑，避免本地重新加载时弹标签页。 |
| `_metadata/computed_hashes.json`、`_metadata/verified_contents.json` | 未包含 | Chrome Web Store 的签名元数据，不属于功能代码，未打包加载不需要；原文件保留在 `upstream/` 快照中。`_metadata/generated_indexed_rulesets/_ruleset1` 等其余文件仍然保留。 |

除上述文件外，`aix-downloader/` 中其余 69 个原版文件与上游快照逐字节一致。按钮修复的生成脚本见 [`apply-x-button-patch.mjs`](apply-x-button-patch.mjs)（基于 `upstream/original-extension-9.0.58/wMJG0TnYEZ.js` 重新生成）。

## 安装并使用

1. 下载本仓库（Code → Download ZIP，或 `git clone`）。
2. Chrome 打开 `chrome://extensions`，打开右上角「开发者模式」。
3. 点击「加载未打包的扩展程序」，选择仓库里的 `aix-downloader` 目录。
4. 如果之前安装了商店版 AIX，请先停用商店版，避免两个扩展同时注入；商店版原文件和设置不会被本补丁修改。
5. 打开或刷新 `x.com`，视频推文右上角会出现 AIX 下载按钮；点击后选择画质即可下载。

## 验证范围

- 环境：Windows 11、Chrome 157，X 时间线和个人主页，AIX X 修复版 9.0.58.2。
- 时间线视频右上角能稳定显示下载按钮；点击后出现 `mp4 (...)` 和 `Cover Image` 选项。
- 实际点击 `mp4 (480p)` 下载完成并校验为 MP4 文件头（`ftypisom…avc1mp41`）。
- 在被 `overflow:hidden` 裁切的个人主页上验证：面板完整显示，点击 `Cover Image` 成功下载 JPG。
- 测试文件和下载记录已从测试环境清理。

## 已知限制

- 这是**非官方本地补丁**，不会从 Chrome Web Store 自动更新；X 以后再次改版时可能需要继续调整。
- 本次只恢复了 X 上视频/GIF 推文的悬浮下载按钮和格式面板；纯图片推文不在此次范围内。
- 原版 `tw.js` 的旧 X 接口嗅探路径已失效，本补丁将其在 X 上停止加载；不要把它当作已适配的工具栏嗅探列表。
- 补丁副本是未打包扩展，扩展 ID 由本地目录路径生成，换目录后 ID 会变化；AIX 设置使用这份副本的默认值；原版设置保留在原扩展 ID 下。
- 未对其他支持网站做回归测试。

## 许可与版权

- **修改与新增部分**（`aix-downloader/x-fix.js`、补丁脚本以及对原版的修改部分）以 MIT License 发布，见 [`LICENSE`](LICENSE)。
- **原版 AIX 智能下载器代码和资源不属于上述 MIT 许可的授权范围。** 本仓库拿到的 9.0.58 安装包中未发现 `LICENSE` 文件或开源许可证声明，因此本项目不能、也没有对原版代码重新授权。原版代码、名称、图标和资源的权利仍归原作者所有。
- 本仓库公开源码用于兼容性修复记录、学习和研究交流。如果你是原权利人并认为某些内容不应被再分发，请通过仓库 Issue 联系，我们会配合处理。
