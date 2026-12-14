/**
 * 安卓 APK 实时云同步配置（国内直连：推荐使用腾讯云开发云函数 HTTP 访问服务）
 *
 * 3步开通（直接复用你已有的腾讯云开发环境 cloud1-d6gra09rxc3a6ff91，国内 5G/Wi-Fi 极速直连）：
 * 1. 将本工程的 cloudfunctions/kaixinSync 上传并部署到你的腾讯云开发环境（或在微信开发者工具云函数中新建 kaixinSync 粘贴 index.js 部署）
 * 2. 在腾讯云开发控制台（或微信开发者工具 -> 云开发 -> 云函数 -> kaixinSync）开启「HTTP 访问服务」，复制生成的访问地址
 *    例如：https://cloud1-d6gra09rxc3a6ff91-xxxxx.ap-shanghai.app.tcloudbase.com/kaixinSync
 * 3. 把地址填到下方 url（或直接在手机 App 顶部「开启家庭实时协作 -> 云端同步地址」里粘贴保存即可，无需重新打包！）
 */
(function (global) {
  global.KAIXIN_CLOUD_DEFAULTS = {
    url: 'https://cloud1-d6gra09rxc3a6-d1a46a8760b-1258415304.ap-shanghai.app.tcloudbase.com/kaixinSync',
    syncToken: '',   // 可选：如在云函数里设置了 SYNC_TOKEN，这里填相同口令；默认留空
    anonKey: '',     // 仅在使用 Supabase 时需要，腾讯云/阿里云留空即可
    tableName: 'kaixin_families'
  };
})(window);
