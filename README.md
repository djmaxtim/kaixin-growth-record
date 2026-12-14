<div align="center">
  <img src="./www/assets/icon-512.png" width="108" height="108" alt="开心成长记录图标" style="border-radius: 24px;" />
  <h1>开心成长记录</h1>
  <p>一款温馨、轻快、支持家庭多人实时协同的婴幼儿日常成长与护理记录 Android 应用（适配 OPPO Find X8 Ultra 及主流 Android 全面屏机型）</p>
</div>

---

## 核心功能

- **宝宝档案与专属头像**：自动计算出生天数与精确月龄，支持拍照/相册上传宝宝照片（自动压缩持久保存）及可爱预设头像，支持设置记录人身份（妈妈/爸爸/奶奶/爷爷/外婆/阿姨等）。
- **当日状态概览**：支持切换任意历史日期，记录当日天气、精神状态与体温（含 ±0.1°C 快捷调节及正常/低热/高热色标提示）。
- **喝奶记录与总奶量**：记录每次喝奶时间、奶量（ml，含常用快捷值）、喂养方式与备注，实时统计当日总奶量与次数。
- **纸尿裤记录**：记录更换时间、排泄类型（小便 / 大便 / 大小便）及性状备注，自动汇总当日次数。
- **每日补剂**：内置维生素 D3、AD、DHA、益生菌、钙/铁/锌等常见补剂类别，支持自定义类别并自动记忆复用。
- **睡眠时间**：记录入睡与醒来时间（兼容跨午夜夜睡），自动计算单次时长与当日总睡眠时长。
- **早教与锻炼 / 当日护理**：内置抬头练习、俯趴训练、黑白卡追视、温水洗澡、抚触按摩、剪指甲、涂润肤露等高频项目，支持自定义扩展。
- **独立体重记录**：无需每日必填，称重时随时记录，首页常驻展示最新体重与较上次变化，汇总页自动对比较出生增重。
- **疫苗接种记录（支持最多 6 针）**：支持第 1 剂 ~ 第 6 剂及加强针、可选计划总针数（如 `第3剂 / 共6针` 进度展示）、下次提醒日期、反应备注，并附常见婴幼儿疫苗参考清单一键录入。
- **每周 / 每月汇总与月度总结**：
  - 按周/按月统计总奶量、日均奶量、总睡眠、日均睡眠、纸尿裤、补剂、早教与护理；
  - 交互式柱状图趋势 + 每日明细回看（点击直达对应日期）；
  - **专属月度总结**：自动提炼本月数据亮点，支持勾选/自定义成长里程碑、撰写月度总结与下月小目标；
  - **一键生成高清分享图**：2 倍超清 Canvas 海报，自动包含周期数据、柱状图与月度总结，支持调起系统原生分享发微信好友或保存相册。
- **家庭多人实时协同编辑（国内直连）**：
  - 通过 **6 位家庭共享码** 免登录加入同一家庭，离线优先 + 3 秒轻量心跳实时同步；
  - 采用 **记录级 LWW（Last-Write-Wins）冲突合并** 与 **墓碑删除机制**，多人同时编辑互不覆盖、删除记录不会复活；
  - 同时支持无云端模式下的 JSON 数据包一键复制与智能合并。

---

## 获取与打包 Android APK

### 方式一：GitHub Actions 云端自动打包（推荐，支持免卸载覆盖升级）
1. **一次性配置固定签名（只需做一次，以后永久免卸载直接覆盖升级）**：
   - 在 GitHub 仓库进入 **Actions → Generate Signing Keystore (仅需运行一次) → Run workflow**（设置一个 6 位以上密码，如 `kaixin2026`）；
   - 等待约 15 秒后在底部 **Artifacts** 下载 `kaixin-signing-keystore` 并解压，打开 `keystore-base64.txt` 复制全部内容；
   - 进入仓库 **Settings → Secrets and variables → Actions → New repository secret**，添加 2 个 Secret：
     - `ANDROID_KEYSTORE_BASE64` = `keystore-base64.txt` 的全部内容
     - `ANDROID_KEYSTORE_PASSWORD` = 你刚才设置的证书密码
2. **日常发版与直接覆盖升级**：
   - 每次将代码推送到 `main` 分支（或手动点 **Build Android APK → Run workflow**），会自动递增 `versionCode` 与 `versionName`，打出固定签名的正式版 APK 并自动发布到仓库的 **Releases** 页面；
   - 手机直接打开仓库 **Releases** 页面点击 `.apk` 下载，**无需解压、无需卸载旧版**，直接覆盖安装即可保留全部本地数据与家庭共享码。

### 方式二：本机打包
需提前安装 **Node.js 20+**、**JDK 17** 与 **Android SDK**：
```bash
npm install
npx cap add android
npx cap sync android
cd android
./gradlew assembleDebug
```
产物路径：`android/app/build/outputs/apk/debug/app-debug.apk`。

### 浏览器快速预览
直接用浏览器打开 `www/index.html` 即可预览完整界面与本地记录功能。

---

## 国内直连多人实时同步配置（腾讯云开发）

项目内置了面向国内网络优化的 **腾讯云开发 HTTP 云函数 + 文档型数据库** 同步后端，支持家庭成员在国内 5G / Wi-Fi 下免代理秒连。

1. **创建数据库集合**：在腾讯云开发控制台 → **文档型数据库** → 新建集合 `kaixin_families`。
2. **部署 HTTP 云函数**：
   - 进入 **云函数 / 托管** → 新建 **HTTP 云函数**（Node.js 20/24，监听端口 `9000`），命名为 `kaixinSync`；
   - 将 [`cloudfunctions/kaixinSync-http/index.js`](./cloudfunctions/kaixinSync-http/index.js) 与 [`package.json`](./cloudfunctions/kaixinSync-http/package.json) 粘贴并保存；
   - 在在线终端执行 `npm install`，点击右上角 **部署**；
   - 在 **函数配置 → 编辑** 中将执行超时改为 `10 秒`，并添加环境变量 `SECRET_ID` 与 `SECRET_KEY`（来自腾讯云 CAM API 密钥管理）后保存。
3. **配置 HTTP 网关**：
   - 进入 **HTTP 网关 → 域名及路由 → 添加路由**：访问路径填 `/kaixinSync`，关联资源选云函数 `kaixinSync`，关闭身份认证与网关跨域（由云函数自身返回跨域头）。
4. **写入同步地址**：
   - 将生成的 `https://<你的默认域名>/kaixinSync` 填入 [`www/js/cloud-config.js`](./www/js/cloud-config.js) 重新打包，或直接在手机 App 顶部「开启家庭实时协作 → 腾讯云/阿里云同步地址」粘贴并点击「测试连接并保存」。

> 项目同时在 [`aliyun/`](./aliyun/) 目录下提供了 **阿里云函数计算 FC 3.0 + OSS** 与 **阿里云 ECS 零依赖 Node.js** 两套可选后端方案，协议完全兼容。

---

## 目录结构

```text
kaixin-android-app/
├── .github/workflows/
│   └── build-apk.yml              # GitHub Actions 自动打包 Android APK 工作流
├── www/
│   ├── index.html                 # 应用主入口（适配全面屏安全区）
│   ├── styles.css                 # 暖杏色主题与移动端样式
│   ├── manifest.json              # PWA 配置
│   ├── assets/icon-512.png        # 512×512 应用启动图标
│   └── js/
│       ├── date.js                # 出生天数、月龄、周/月周期计算
│       ├── cloud-config.js        # 云端同步默认配置
│       ├── storage.js             # 本地存储、LWW 合并与墓碑删除
│       ├── realtime-sync.js       # 国内直连实时同步引擎
│       ├── poster.js              # 2x 高清周报/月报分享图 Canvas 绘制
│       └── app.js                 # 页面渲染与全部业务交互
├── cloudfunctions/
│   ├── kaixinSync-http/           # 腾讯云开发 HTTP 云函数（9000 端口，推荐）
│   └── kaixinSync/                # 腾讯云开发事件云函数版本
├── aliyun/
│   ├── fc-oss/                    # 阿里云函数计算 FC 3.0 + OSS 后端
│   └── ecs-server/                # 阿里云 ECS / 轻量服务器零依赖后端
├── capacitor.config.json          # Capacitor 6 配置（已启用 CapacitorHttp）
└── package.json
```
