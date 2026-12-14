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

## 如何开启「多人实时同步编辑」（约 2 分钟，完全免费）

1. 打开 [Supabase](https://supabase.com) 注册并新建一个免费项目（无需绑卡）。
2. 进入左侧 **SQL Editor**，复制并运行本项目根目录的 [supabase-setup.sql](./supabase-setup.sql)。
3. 进入 **Project Settings → API**，复制 `Project URL` 和 `anon public key`：
   - **方式 A（推荐，打包前写入）**：填入 `www/js/cloud-config.js`，这样家人安装 APK 后开箱即用，只需输入 6 位家庭共享码即可加入；
   - **方式 B（免重新打包）**：直接点击 App 首页顶部的「开启家庭实时协作」→ 展开「云端实时数据库配置」粘贴保存即可立即生效。
4. 一位家人点「创建家庭并生成 6 位共享码」，其他家人输入该共享码点击「加入家庭」，之后任意一人新增/修改/删除记录（含更换宝宝头像），所有在线家人的手机都会在 **1 秒内自动刷新**。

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
