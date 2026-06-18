# Pomodoro Timer 🍅

一个现代简约风格的桌面番茄钟应用，基于 Electron 构建。

## 功能

- **25 分钟专注计时** + **5 分钟休息计时**，自动切换循环
- 开始 / 暂停 / 重置 控制
- 进度圆环可视化
- 专注完成时系统通知提醒（点击通知可唤回主窗口）
- 窗口置顶开关
- 关闭窗口时最小化到系统托盘
- 键盘快捷键：`Space` 开始/暂停，`Escape` 重置
- 会话计数统计

## 快速开始

```bash
# 安装依赖
npm install

# 启动应用
npm start
```

## 打包分发

```bash
# 构建便携版（单个 exe）
npm run build

# 构建安装包（NSIS 安装向导）
npm run build:installer
```

构建产物位于 `dist/` 目录。

## 快捷键

| 按键 | 功能 |
|------|------|
| `Space` | 开始 / 暂停计时 |
| `Escape` | 重置计时器 |

## 技术栈

- **Electron** — 桌面应用框架
- **Vanilla JS** — 纯 JavaScript（无框架依赖）
- **CSS Custom Properties** — 设计系统主题变量
