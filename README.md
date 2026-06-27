# 行动志｜手机优先个人行动力仪表盘

一个不需要后端、不需要登录的 PWA。用于记录每日任务、情绪、摄影灵感、AI 视频提示词、消费与月度复盘。

数据默认保存在当前设备、当前浏览器的 `localStorage` 中，不会自动上传到任何服务器。

## 项目文件

```text
action-dashboard/
├─ index.html
├─ style.css
├─ app.js
├─ manifest.json
├─ service-worker.js
├─ icon.svg
└─ README.md
```

`desktop-backup` 文件夹是升级前桌面版的备份，不参与 PWA 运行。

## 在电脑上运行

### 方法一：直接预览

双击 `index.html` 即可使用主要功能。

注意：浏览器出于安全限制，不允许 `file://` 页面注册 Service Worker。因此直接双击可以记录数据，但不能完整测试离线缓存和“安装到桌面”。

### 方法二：完整运行 PWA（推荐）

在项目文件夹打开终端，运行：

```powershell
python -m http.server 8080
```

然后访问：

```text
http://localhost:8080
```

保持终端窗口打开。结束时按 `Ctrl + C`。

如果电脑上的 Python 命令不可用，也可以使用 VS Code 的 Live Server，或者部署到下面任一静态托管平台。

## 基本使用

- **今日**：查看完成率、情绪、核心任务和存钱提醒；记录当天感受。
- **任务**：新增、分类、完成和删除任务。每天首次打开会生成 5 个默认任务。
- **灵感**：保存摄影灵感，按标题、地点或关键词搜索。
- **AI 创作**：填写人物、场景等信息，自动生成视频提示词并一键复制。
- **存钱**：设置月收入和目标，记录消费并查看预计可存金额。
- **我的**：查看月度统计、写月度总结、安装应用、备份或恢复数据。

## 部署到 GitHub Pages

1. 在 GitHub 新建一个仓库。
2. 将本目录中的文件上传到仓库根目录。
3. 打开仓库的 **Settings → Pages**。
4. 在 **Build and deployment** 中选择 **Deploy from a branch**。
5. 选择包含代码的分支（通常是 `main`）和根目录 `/ (root)`，然后保存。
6. 等待 GitHub 生成 HTTPS 地址。

GitHub Pages 可以直接从指定分支发布静态站点，不需要构建命令。官方说明：
https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## 部署到 Netlify

最简单的方法：

1. 登录 Netlify。
2. 进入团队的 **Projects** 页面。
3. 选择 **Add new project → Deploy manually**。
4. 将整个 `action-dashboard` 文件夹拖入上传区域。
5. 等待生成 `netlify.app` HTTPS 地址。

更新时，再把更新后的文件夹拖到项目的 Deploys 上传区域。Netlify 官方说明：
https://docs.netlify.com/deploy/create-deploys/

## 部署到 Vercel

### 使用 Git 仓库

1. 先把项目上传到 GitHub、GitLab 或 Bitbucket。
2. 登录 Vercel，选择 **Add New → Project**。
3. 导入该仓库。
4. 该项目不需要构建命令，根目录选择当前项目目录。
5. 点击部署。

### 使用命令行

安装 Vercel CLI 后，在项目目录运行：

```powershell
vercel --prod
```

Vercel 支持直接部署静态 HTML、CSS 和 JavaScript。官方说明：
https://vercel.com/docs/deployments/overview

## iPhone 添加到主屏幕

必须先通过 HTTPS 地址访问，例如 GitHub Pages、Netlify 或 Vercel 地址。

1. 使用 **Safari** 打开部署后的网页。
2. 点击底部的“分享”按钮。
3. 向下滚动，选择“添加到主屏幕”。
4. 确认名称，点击“添加”。
5. 以后从桌面图标打开，会以接近独立 App 的方式显示。

如果没有看到“添加到主屏幕”，请确认使用的是 Safari，而不是微信内置浏览器。

## 安卓手机添加到桌面

1. 使用 Chrome 打开部署后的 HTTPS 地址。
2. 如果页面内“我的”页出现“添加到桌面”，可以直接点击。
3. 也可以打开 Chrome 右上角菜单，选择“安装应用”或“添加到主屏幕”。
4. 确认安装。

不同品牌手机的文字可能略有不同。若在微信中打开，请先选择“在浏览器中打开”。

## 离线使用

首次通过 HTTPS 或 `localhost` 打开后，Service Worker 会缓存应用文件。之后即使短暂断网，也可以打开已经安装的应用。

数据本身保存在浏览器中。离线使用期间新增的记录也会保存在本机。

更新代码后，如果仍看到旧页面：

1. 完全关闭已安装的应用并重新打开。
2. 或清除该站点缓存后重新访问。
3. 不要清除“网站数据”，除非已经导出备份，否则可能同时删除记录。

## 导出数据

1. 打开底部“我的”。
2. 点击“导出全部数据”。
3. 浏览器会下载一个 `行动志备份-日期.json` 文件。
4. 将文件保存到网盘、电脑或其他安全位置。

建议每周或每月导出一次。

## 导入数据

1. 打开“我的”。
2. 建议先导出当前数据。
3. 点击“导入备份数据”。
4. 选择以前导出的 JSON 文件。
5. 确认后，当前数据会被备份内容替换。

换手机时，先在旧手机导出 JSON，再把文件传到新手机并导入。

## 清空数据

“我的”页面底部提供清空功能。应用会连续要求两次确认，避免误触。

清空后无法撤销，因此操作前务必导出备份。

## 修改默认任务

打开 `app.js`，修改文件顶部的 `DEFAULT_TASKS`：

```js
const DEFAULT_TASKS = [
  { title: "拍一张照片", type: "摄影", priority: "中" }
];
```

修改只影响以后首次打开的新日期，不会覆盖已经生成的历史任务。

## 隐私与数据安全

- 应用没有后端，不会自动同步数据。
- 浏览器缓存被清除、应用被卸载或手机被更换时，本地数据可能丢失。
- 不建议使用无痕模式。
- JSON 备份可能包含情绪、消费和私人记录，请妥善保管。
