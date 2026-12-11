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
- 记录人身份标记与家人数据一键导入合并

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
