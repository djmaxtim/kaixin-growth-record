# 开心成长记录（安卓 APK 工程 · 适配 OPPO Find X8 Ultra）

基于方案一（独立移动 Web + Capacitor 安卓原生封装）构建的 **「开心成长记录」** 安卓应用，完全脱离微信独立运行，适配 OPPO Find X8 Ultra（ColorOS / Android 15 挖孔屏安全区与全面屏手势条）。

## 已包含的全部功能
- 宝宝档案与自定义照片/可爱头像、出生天数与精确月龄
- 每日天气、精神状态、体温记录
- 喝奶记录与每日总奶量统计
- 纸尿裤记录（小便 / 大便 / 大小便）
- 每日补剂类别（支持自定义类别）
- 睡眠时间记录（自动计算单次与每日总睡眠，支持跨午夜）
- 每日早教与锻炼、当日护理记录
- 独立体重记录（无需每日必填，自动计算较上次与较出生增重）
- 疫苗接种记录与常见参考清单
- 每周汇总 / 每月汇总、柱状图趋势、**一键生成高清汇总分享图**（支持调起 OPPO 系统原生分享发微信或保存相册）
- **家庭多人实时协同编辑**（6 位家庭共享码免登录加入，Supabase Realtime 1 秒实时推送 + 冲突合并 + 墓碑删除防复活，支持断线重连与离线缓存）

## 如何开启「国内直连多人实时同步」（推荐腾讯云开发，约 2 分钟）

国内手机网络直接连接海外数据库容易失败，本工程已切换为 **腾讯云开发云函数 HTTP 访问服务**（直接复用你已有的云开发环境 `cloud1-d6gra09rxc3a6ff91` 和 `kaixin_families` 集合，**且微信小程序与安卓 APK 可共用同一份家庭数据**）：

1. 打开 **微信开发者工具**（或腾讯云开发控制台），进入你的环境 `cloud1-d6gra09rxc3a6ff91` → **云开发 → 云函数** → 新建云函数，命名为 `kaixinSync`。
2. 将本工程的 [cloudfunctions/kaixinSync/index.js](./cloudfunctions/kaixinSync/index.js) 内容粘贴进去，点击「保存并安装依赖 / 上传并部署」。
3. 在腾讯云开发控制台 → **HTTP 访问服务** → 点击「新建」，选择触发云函数 `kaixinSync`，复制生成的访问地址（形如 `https://cloud1-xxx.ap-shanghai.app.tcloudbase.com/kaixinSync`）。
4. 把该地址填到 `www/js/cloud-config.js` 的 `url`（或直接在手机 App 顶部「开启家庭实时协作 → 腾讯云/阿里云同步地址」粘贴并点「测试连接并保存」）。
5. 一位家人点「创建家庭并生成 6 位共享码」，其他家人输入共享码加入，之后任意一人编辑/删除记录，国内 5G/Wi-Fi 下 **3 秒内自动同步刷新**。

## 如何生成 `.apk` 安装到 OPPO Find X8 Ultra

### 方法 A：免装 Android Studio，用 GitHub Actions 云端免费自动打包（最推荐，约 3 分钟）
1. 在 GitHub 新建一个仓库，把本目录 `kaixin-android-app` 推送上去。
2. 打开仓库顶部的 **Actions** → 点击 **Build Android APK (开心成长记录)** → 点击 **Run workflow**。
3. 等待约 3 分钟构建完成，在页面底部 **Artifacts** 下载 `kaixin-growth-record-apk` 解压得到 `app-debug.apk`。
4. 将 `app-debug.apk` 发到 OPPO Find X8 Ultra 点击安装即可（首次安装允许「未知来源应用」）。

### 方法 B：在 Windows 本机打包 APK
1. 安装 **JDK 17** 和 **Android Studio**（勾选 Android SDK）。
2. 在本目录运行：
   ```powershell
   npm install
   npx cap add android
   npx cap sync android
   cd android
   .\gradlew.bat assembleDebug
   ```
3. 生成的 APK 位于 `android\app\build\outputs\apk\debug\app-debug.apk`，传到 OPPO Find X8 Ultra 安装即可。

### 方法 C：立刻在电脑或手机浏览器预览
直接双击打开 `www/index.html` 即可立即体验全部功能。
