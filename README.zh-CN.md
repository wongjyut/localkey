<div align="center">

<img src="chrome-extension/icons/icon-128.png" width="72" height="72" alt="LocalKey 图标" />

# LocalKey

**极简、离线优先的本地加密密码库，覆盖 iOS、微信小程序与 Chrome 扩展三端互通。**

[English](./README.md) | 简体中文

</div>

---

## 核心特性

- **100% 离线本地加密** — 无云端服务器、无数据追踪、无账号绑定，所有敏感记录仅在本机加密保存。
- **三端字节级加密互通** — iOS、微信小程序、Chrome 扩展采用完全一致的加密参数（`PBKDF2-HMAC-SHA256` 120,000 次 + `AES-256-GCM`，12 字节 Nonce + 密文 + 16 字节 Tag），`.localkey` 加密备份（向下兼容旧版 `.locker`）可在三端无缝互导并智能合并。
- **邮箱后缀与常见产品自动识别图标** — 离线本地识别标题、网址域名及邮箱后缀，自动匹配 28+ 常见国内外邮箱与产品徽标（支持 Gmail、iCloud、Outlook、Proton、QQ 邮箱、网易 163/126、Foxmail、飞书、钉钉、阿里云、新浪、GitHub、Notion、Figma、支付宝、微信等），零网络请求不泄露隐私。
- **零依赖、免构建** — Chrome 扩展（Manifest V3）与微信小程序均无需 `npm install` 或打包构建，开箱即用。

---

## 三端能力总览

| 平台 | 目录 | 技术栈 | 核心能力 |
| --- | --- | --- | --- |
| **iOS** | [`Locker/`](./Locker) | SwiftUI · CryptoKit · CommonCrypto · Keychain | 面容/触控 ID 解锁、切后台自动锁定、剪贴板倒计时清空、强密码生成器、`.localkey` 备份 |
| **微信小程序** | [`miniprogram/`](./miniprogram) | 原生 JS · 纯 JS AES-256-GCM & PBKDF2 | SOTER 生物识别解锁、零外部依赖、直接通过微信聊天导入/导出 `.localkey` 备份 |
| **Chrome 扩展** | [`chrome-extension/`](./chrome-extension) | Manifest V3 · Web Crypto API | Raycast/Linear 风格命令面板（`↑↓`、`Enter`、`⌘C`、`⌘1–9`）、弹窗 + 侧边栏双形态、当前网页域名匹配与按需一键填充（仅 `activeTab` 权限） |

---

## 快速上手

### Chrome / Edge 浏览器扩展

1. 打开 Chrome 访问 `chrome://extensions/`（Edge 访问 `edge://extensions/`）。
2. 打开右上角「**开发者模式**」。
3. 点击「**加载已解压的扩展程序**」，选择本仓库下的 `chrome-extension/` 目录。
4. 建议固定到工具栏，或使用快捷键 `⌘ + Shift + L`（Windows：`Alt + Shift + L`）快速唤起。

### iOS 客户端

1. 使用 Xcode 打开 `Locker.xcodeproj`（或通过 `project.yml` 运行 `xcodegen` 生成工程）。
2. 在 Signing & Capabilities 中选择你的个人 Apple Developer 签名团队。
3. 连接真机或模拟器编译运行。

### 微信小程序

1. 打开**微信开发者工具** → 选择「导入项目」→ 选择本仓库下的 `miniprogram/` 目录并填入你的 AppID（本地预览可用游客模式）。
2. 无需安装 npm 或构建，直接预览/上传体验版。
3. 个人自用体验版详细指引见 [`miniprogram/README.md`](./miniprogram/README.md)。

---

## 三端 `.localkey` 备份与合并

三端共享统一的 `.localkey` 加密备份格式（向下兼容旧版 `.locker` 备份文件）：

```json
{
  "version": 1,
  "exportedAt": "2026-12-13T10:00:00.000Z",
  "salt": "<16字节随机盐 Base64>",
  "ciphertext": "<12字节Nonce + 密文 + 16字节Tag Base64>"
}
```

- **导出**：进入「设置与备份」→「导出加密备份」，设置至少 4 位的备份密码，保存 `.localkey` 文件。
- **导入并合并**：进入「设置与备份」→「导入并合并记录」，选择 `.localkey`（或 `.locker`）文件并输入备份密码。系统会自动新增缺失记录，并根据 `updatedAt` 时间戳保留较新版本，不会覆盖更新的本地条目。

---

## 安全设计

- **密钥派生**：`PBKDF2-HMAC-SHA256`（120,000 次迭代 + 16 字节加密安全随机盐）。
- **认证加密**：`AES-256-GCM`，每次写入生成全新 12 字节随机 Nonce 与 128-bit 认证标签，任何字节篡改都会被拒绝解密。
- **内存会话隔离（Chrome）**：解锁后的会话密钥仅存于浏览器内存 `chrome.storage.session`，关闭浏览器或闲置超时（`chrome.alarms`）后自动清除。
- **最小权限原则（Chrome）**：仅在用户主动点击「填充」时通过 `activeTab` + `scripting` 按需注入填充脚本，不申请全站 `<all_urls>` 权限。

---

## 验证测试

运行跨端加解密一致性与邮箱后缀图标匹配测试（需要 Node.js ≥ 18）：

```bash
node chrome-extension/tests/crypto.test.mjs
node miniprogram/tests/crypto.test.js
```
