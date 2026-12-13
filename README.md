# 边缘便签 uTools 插件

这是可导入 uTools 开发者工具的插件项目。无需 Xcode 或 npm。运行时便签保存在 uTools 提供的插件本地数据目录；直接用浏览器打开 `index.html` 时回退保存到浏览器本地存储。

## 导入并运行

1. 打开 uTools，安装并打开「uTools 开发者工具」。
2. 在开发者工具中选择导入/打开本地插件项目，选择本文件夹里的 `plugin.json`（或选择包含它的项目文件夹）。
3. 点击「安装（开发模式）」后点击「打开」。
4. 之后在 uTools 搜索框输入「便签」「边缘便签」「notes」「bq」或「MyEdgeNote_77」均可唤起。

需要分发时，在开发者工具中使用「打包」生成 `.upx`；本项目本身不需要编译步骤。

## 项目文件

- `plugin.json`：uTools 插件入口和「便签」唤起指令
- `index.html`、`styles.css`、`app.js`：便签文件列表与编辑预览
- `float.html`、`float.css`、`float.js`：独立悬浮便签窗
- `preload.js`：本地数据读写与主窗口/悬浮窗通信
- `logo.png`：插件图标
