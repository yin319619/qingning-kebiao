# 青柠课表 · 烟台南山学院

一个给**烟台南山学院**学生用的开源课表工具：网页版 + 安卓 App（可离线）+ 电脑端课表爬虫。
数据直接来自**喜鹊儿 App 背后的青果云接口**，不需要打开教务网站、不需要抓包或验证码，只要学号和密码就能把整学期课表同步到手机上。

> 第三方开源工具，与烟台南山学院、喜鹊儿及青果云官方无关。课表/考试/成绩数据仅供参考，请以学校教务系统为准。

<p>
  <img src="docs/screenshots/dark.png" width="30%" alt="深色模式课表">
  <img src="docs/screenshots/sync.png" width="30%" alt="在线同步新课表">
  <img src="docs/screenshots/update_banner.png" width="30%" alt="自动检查更新">
</p>

## v3.0.1 功能

- **全新图标**：青柠切片 × 课表网格，支持 Android 8+ 自适应图标，多密度资源齐全
- **周课表**：周一～周日 × 12 节，自动定位当前教学周，支持左右切周、「回到本周」、周次快速选择、输入周次直接跳转
- **在线同步新课表**（App 内）：填学号 + 喜鹊儿密码 + 学期代码，直接拉取整学期课表（按周遍历 `getKb`，自动合并同一门课的周次，支持单双周与调补课）
- **差异预览**：同步/导入后先列出新增、变更、移除，确认后「应用更新」才写入；支持追加导入、完全替换
- **自动检查课表更新**：打开 App 时每 12 小时最多静默检查一次，有变化在顶部提示，不自动改动课表
- **同步更稳**：网络失败自动重试（最多 4 次请求）、HTTP 错误与登录失败给出可读原因；每次写入前自动保存上一份课表快照，可在设置里一键撤回
- **同步诊断**：设置 → 同步诊断，查看上次同步的耗时、请求数、重试次数、成功周数、课程数与错误信息（不记录密码和请求明文）
- **成绩查询**（App 内）：按学期查询各教学班成绩明细，字段做宽松展示
- **校历与周次**（App 内）：查询当前学期、各周日期与总周数，自动校准开学日，点周次直接跳到该周课表
- **考试安排**（App 内）：通过 `oriKsap` 接口查询排考（时间、地点、座位、轮次）
- **桌面小组件 3 个**：今日课表、下一节倒计时、本周概览（每天几门课）；点击小组件可跳到对应周/天
- **国产 ROM 后台引导**：设置里提供小米 / 华为 / 荣耀 / OPPO / 一加 / vivo 等自启动、省电与通知权限指引，并可一键打开系统电池设置
- **课表工具**：课程搜索、本周空档统计、同周次同节次冲突检查、`.ics` 导出（可导入系统日历）、3 种主题课表长图
- **上课提醒**：课前 5～60 分钟本地通知，重启手机后自动恢复；可查看通知/精确提醒权限状态
- **深色模式**：跟随系统 / 浅色 / 深色
- **备份恢复**：导出/恢复 JSON 备份，恢复默认作息
- **App 自动更新**：从 GitHub Releases 检查新版本、展示更新说明、下载 APK 安装（覆盖安装保留课表）
- **隐私与空课表**：首次启动为空课表；示例课表为虚构数据，不包含任何真实课表、学号或姓名；密码「记住」时用 Android Keystore AES-GCM 加密保存

## 目录结构

```
.
├── web/
│   ├── index.html          构建生成的单文件网页版（无外部依赖，可直接浏览器打开）
│   ├── build.mjs           把 src 合并成 index.html 的小构建脚本
│   └── src/                网页源码（shell.html / styles.css / parser.js / app.js）
├── android/                安卓 App 源码（WebView 壳 + 原生能力桥接，无 Gradle）
│   ├── src/com/qingning/kebiao/
│   │   ├── MainActivity.java      WebView + JS 桥（同步 / 成绩 / 校历 / 更新 / 分享 / 权限）
│   │   ├── SchoolConfig.java      学校、接口、GitHub 仓库、隐私页配置
│   │   ├── XdianSyncer.java       喜鹊儿协议：登录、getKb 课表、oriKsap 考试、成绩、校历
│   │   ├── AppUpdate.java         GitHub Releases 版本检查与 APK 下载
│   │   ├── SecretStore.java       密码 AES-GCM 加密（Android Keystore）
│   │   ├── ReminderScheduler.java / ReminderReceiver.java / BootReceiver.java  上课提醒
│   │   ├── WidgetProvider.java / WidgetNextProvider.java / WidgetWeekProvider.java  桌面小组件
│   │   └── WidgetData.java        小组件共用的课表读取与下一节计算
│   ├── res/                图标、小组件布局与资源
│   ├── AndroidManifest.xml
│   └── build.sh            不使用 Gradle 的 APK 构建脚本
├── crawler/                电脑端课表爬虫（Python，纯 API）
├── docs/
│   ├── PRIVACY.md          隐私与数据说明 / 权限 / 免责声明
│   ├── brand/              应用图标源文件与 512px 预览图
│   ├── release/            Release 美化模板、Banner、预览截图与版本说明
│   └── screenshots/        README 截图
├── tests/                  网页与构建回归测试
└── .github/workflows/      GitHub Actions：推送 v* 标签自动构建签名 APK 并发布 Release
```

## 使用方式

### 1. 网页版

在浏览器打开 [`web/index.html`](web/index.html) 即可。网页版首次为空课表，可以：

- 点「导入 / 同步课表」选择爬虫生成的 `timetable.json` / 教务课表网页 HTML，或粘贴内容；
- 点「手动添加」逐门录入；
- 点「载入示例课表」查看虚构示例效果。

网页版不含在线同步、成绩、校历和 App 更新（这些需要 Android App 原生能力）。

### 2. 安卓 App

从 [Releases](https://github.com/yin319619/qingning-kebiao/releases) 下载最新 APK 安装。安装后：

1. 点右上角「导入」→「在线同步新课表」，填学号、喜鹊儿密码、学期代码（如 `20260` = 2026-2027 学年第 1 学期）；
2. 点「立即同步」，失败会自动重试，约 20-40 秒后列出差异，核对后点「应用更新」；
3. 打开右上角「设置」可使用：搜索课程、本周空档、冲突检查、导出 `.ics`、课表长图、考试安排、成绩查询、校历周次、同步诊断、恢复上次操作前课表、App 检查更新、国产手机后台设置引导；
4. 桌面长按 → 小组件 → 青柠课表，可添加「今日课表」「下一节」「本周概览」三个小组件。

### 3. 课表爬虫（电脑端）

```bash
cd crawler
pip install -r requirements.txt
python crawl_timetable.py --user 你的学号 --pass 你的喜鹊儿密码
```

更多参数见 [`crawler/README.md`](crawler/README.md)。

## 自行构建

### 本地构建 APK

项目**不依赖 Gradle / Android Studio**，只需要 Node、JDK 17、Android build-tools 和 `android.jar`：

```bash
export ANDROID_BUILD_TOOLS=$ANDROID_HOME/build-tools/34.0.0
export ANDROID_PLATFORM_JAR=$ANDROID_HOME/platforms/android-35/android.jar
export JAVAC=$JAVA_HOME/bin/javac
# 签名密钥（默认读仓库外 ../qingning.keystore，不要提交到仓库）
# 可用 keytool 生成，示例：keytool -genkeypair -keystore ../qingning.keystore -storepass 你的密码 -keypass 你的密码 -alias qn -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=QingNing"
cd android
./build.sh
# 产物：android/build/青柠课表.apk
```

`build.sh` 会先运行 `node ../web/build.mjs` 生成最新的 `web/index.html`，再执行 `aapt2 compile/link → javac → d8 → zip → zipalign → apksigner`。

### GitHub Actions 自动发布（推荐）

仓库自带 [`.github/workflows/release.yml`](.github/workflows/release.yml)：推送 `v*` 标签（或在 Actions 页面手动填写版本号触发）后，自动构建网页版与**已签名 APK**，并创建/更新 GitHub Release，上传：
- `QingNing-Kebiao-<tag>.apk`
- `QingNing-Kebiao-<tag>-web.html`

一次性配置：在仓库 **Settings → Secrets and variables → Actions** 添加 3 个 Secrets：

| Secret | 内容 |
| --- | --- |
| `KEYSTORE_BASE64` | 签名密钥 `qingning.keystore` 的 base64：`base64 -w0 qingning.keystore`（macOS 用 `base64 -i qingning.keystore`） |
| `KS_PASS` | keystore 密码（同时也是 key 密码，`build.sh` 默认 `KS_ALIAS=qn`） |
| `KS_ALIAS` | 密钥别名，例如 `qn` |

> 以后发新版只需改好代码、提交并推送 `v3.1` 这样的标签；`versionCode` 会按版本号自动计算（如 `v3.0` → `30000`），请确保大于旧版本（v2.3 是 4，v3.0 手动构建是 5）。

### 运行测试

```bash
node web/build.mjs
node tests/check_build.mjs
# 可选：Playwright 网页回归（需要 python3 + playwright + chromium）
python3 tests/test_web.py
```

## 换学校 / 换仓库

- 网页端配置集中在 `web/src/app.js` 顶部的 `APP_CONFIG`（名称、学校、版本、GitHub 仓库、隐私页）。
- 安卓原生配置集中在 `android/src/com/qingning/kebiao/SchoolConfig.java`（学校名、青果云学校代码 `XXDM`、API 地址、GitHub 仓库与隐私页）。
- 同步协议在 `XdianSyncer.java`（登录、`getKb`、`oriKsap`、成绩三步接口、校历接口），换学校需确认学校代码与接口字段。

## 数据来源与协议说明

- 接口：`https://api.xiqueer.com/manager/wap/wapController.jsp`（喜鹊儿 / 青果云），学校代码 `12332`（烟台南山学院）
- 登录：`getLoginInfoNew`；课表：`getKb` + `step=kbdetail_bz&xnxq=<学期>&week=<周>`；考试：`oriKsap`（`step=list` / `step=detail&kslc=<轮次>`）
- 成绩：`getStucj(step=xnxq)` → `oriXscjfb(step=getSkbj_xscjfb)` → `oriXscjfb(step=getYscjfb_xscjfb)`
- 校历：`getXtgn(step=xnxq)` + `getKb(kbdetail_bz)` 取当前周与 `qssj` 反推开学第一周周一
- 请求信封：`param` 自定义混淆编码、`param2` 双重 MD5、`encrptSecretKey` RSA-PKCS1 加密、`xqerSign` RSA-PKCS1 签名；响应 AES-128-CBC 加密
- 协议常量参考开源项目 [`MoicLoi/XiaoQue-UniversityTimetable`](https://github.com/MoicLoi/XiaoQue-UniversityTimetable)，另参考 `Sakana07X/kingosoft-api-notes`、`lizhengqiang/kingosoft_api`

## 隐私与注意事项

- 详见 [`docs/PRIVACY.md`](docs/PRIVACY.md)。课表、设置只保存在本机；本仓库不含任何真实学生数据或真实课表；示例课表为虚构数据。
- 接口与协议可能随喜鹊儿更新失效；成绩/校历/考试字段因学校配置不同，页面做宽松展示，**一切以学校教务系统为准**。
- 请使用自己的账号，不要把密码分享给他人；公开仓库和 Issue 里也不要贴学号、密码或含个人信息的截图。
- 从公开仓库下载 APK 后可用 `apksigner verify --print-certs` 校验签名，保证与旧版本为同一签名才能覆盖安装。

## License

[MIT](LICENSE)
