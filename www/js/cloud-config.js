/**
 * 安卓 APK 实时云同步配置（Supabase 免费版）
 *
 * 3步开通（约2分钟，无需绑卡）：
 * 1. 打开 https://supabase.com 注册并创建免费项目
 * 2. 进入左侧 SQL Editor，粘贴运行根目录下的 supabase-setup.sql
 * 3. 进入 Project Settings -> API，复制 Project URL 和 anon public key 填到下方
 *    （也可以不改代码，直接在手机 App「家庭实时协作 -> 云端连接配置」里粘贴保存！）
 */
(function (global) {
  global.KAIXIN_CLOUD_DEFAULTS = {
    url: '',       // 例如：https://abcdefghijk.supabase.co
    anonKey: '',   // 例如：eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
    tableName: 'kaixin_families'
  };
})(window);
