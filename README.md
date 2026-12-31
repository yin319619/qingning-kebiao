# 青柠课表 · 烟台南山学院

一个给**烟台南山学院**学生用的课表工具：网页版 + 安卓 App（可离线）+ 课表爬虫。
数据直接来自**喜鹊儿 App 背后的青果云接口**，不需要打开教务网站、不需要抓包或验证码，只要学号和密码就能把整学期课表同步到手机上。

<p>
  <img src="docs/screenshots/dark.png" width="30%" alt="深色模式课表">
  <img src="docs/screenshots/sync.png" width="30%" alt="在线同步新课表">
  <img src="docs/screenshots/update_banner.png" width="30%" alt="自动检查更新">
</p>

## 功能

- **周课表**：周一～周日 × 12 节，自动定位当前教学周，支持左右切周、「回到本周」、周次快速选择
- **课程详情 / 手动编辑**：点课程看老师、教室、周次；支持手动添加和修改，手动课程在同步时不会被覆盖
- **在线同步**（App 内）：填学号 + 喜鹊儿密码 + 学期代码，直接拉整学期课表（按周遍历 `getKb`，自动合并同一门课的周次，支持单双周与调补课）
- **差异预览**：同步/导入后先列出新增、变更、移除，确认后「应用更新」才写入
- **自动检查更新**：打开 App 时每 12 小时最多静默检查一次，有变化在顶部提示，不自动改动课表
- **学期自动校准**：同步时读取接口返回的开学第一周日期（`qssj`）自动修正设置
- **深色模式**：跟随系统 / 浅色 / 深色
- **上课提醒**：课前 5～60 分钟本地通知，重启手机后自动恢复
- **桌面小组件**：显示今天星期、周次和当天课程
- **导出课表长图**：生成当前周课表图片，保存到相册并系统分享
- **备份恢复**：导出/恢复 JSON 备份
- **考试安排**：通过 `oriKsap` 接口查询排考（时间、地点、座位、轮次）
- 密码「记住」时用 Android Keystore 的 AES-GCM 密钥加密保存，不落明文

## 目录结构

```
.
├── web/index.html          单文件网页版（无外部依赖，可直接浏览器打开）
├── android/                安卓 App 源码（WebView 壳 + 原生能力桥接，无 Gradle）
│   ├── src/com/qingning/kebiao/
│   │   ├── MainActivity.java      WebView + JS 桥（同步 / 提醒 / 图片分享 / 权限）
│   │   ├── XdianSyncer.java       喜鹊儿协议：信封加密、RSA 签名、AES 解密、getKb / oriKsap
│   │   ├── SecretStore.java       密码 AES-GCM 加密（Android Keystore）
│   │   ├── ReminderScheduler.java / ReminderReceiver.java / BootReceiver.java  上课提醒
│   │   └── WidgetProvider.java    今日课表桌面小组件
│   ├── res/                图标、小组件布局与资源
│   ├── AndroidManifest.xml
│   └── build.sh            不使用 Gradle 的 APK 构建脚本
├── crawler/                电脑端课表爬虫（Python，纯 API）
└── docs/screenshots/       README 截图
```

## 使用方式

### 1. 网页版

直接用浏览器打开 [`web/index.html`](web/index.html) 即可。网页版自带一份内嵌课表，也可点右上角「导入」：

- 粘贴/选择爬虫生成的 `timetable.json`；
- 或粘贴教务课表网页的 HTML 源码。

### 2. 安卓 App

从 Releases 下载 APK 安装（或自行构建，见下文）。安装后：

1. 点右上角「导入」→「在线同步新课表」，填学号、喜鹊儿密码、学期代码（默认按当前日期推算，如 `20260` = 2026-2027 学年第 1 学期）；
2. 点「立即同步」，约 15 秒后列出差异，核对后点「应用更新」；
3. 设置里可以打开深色模式、上课提醒、自动检查更新；桌面长按 → 小组件 → 青柠课表，添加今日课表小组件。

### 3. 课表爬虫（电脑端）

```bash
cd crawler
pip install -r requirements.txt
python crawl_timetable.py --user 你的学号 --pass 你的喜鹊儿密码 --inject ../web/index.html
```

更多参数见 [`crawler/README.md`](crawler/README.md)。

## 自行构建 APK

项目**不依赖 Gradle / Android Studio**，只需要 JDK、Android build-tools 和 `android.jar`：

```bash
# 例：build-tools 取 34.0.0，android.jar 取 platform 35
export ANDROID_BUILD_TOOLS=$ANDROID_HOME/build-tools/34.0.0
export ANDROID_PLATFORM_JAR=$ANDROID_HOME/platforms/android-35/android.jar
export JAVAC=$JAVA_HOME/bin/javac
cd android
./build.sh
```

构建前需要准备签名密钥（脚本默认读 `../qingning.keystore`，保证升级安装用同一签名；**不要把自己的密钥提交到仓库**）：

```bash
keytool -genkeypair -keystore ../qingning.keystore -storepass 你的密码 -keypass 你的密码 \
  -alias qn -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=QingNing"
```

`build.sh` 做的事：`aapt2 compile/link` 生成资源 → `javac` 编译 Java（含生成 `R.java`）→ `d8` 转 dex → `zip` 合包 → `zipalign` → `apksigner` 签名并验证。

## 数据来源与协议说明

- 接口：`https://api.xiqueer.com/manager/wap/wapController.jsp`（喜鹊儿 / 青果云），学校代码 `12332`（烟台南山学院）
- 登录：`getLoginInfoNew`；课表：`getKb` + `step=kbdetail_bz&xnxq=<学期>&week=<周>`；考试：`oriKsap`（`step=list` / `step=detail&kslc=<轮次>`）
- 请求信封：`param` 自定义混淆编码、`param2` 双重 MD5、`encrptSecretKey` RSA-PKCS1 加密、`xqerSign` RSA-PKCS1 签名；响应 AES-128-CBC 加密（偶发空响应/截断会自动重试）
- 协议常量提取自开源项目 [`MoicLoi/XiaoQue-UniversityTimetable`](https://github.com/MoicLoi/XiaoQue-UniversityTimetable) 的发布包及其协议文档，另参考了 `Sakana07X/kingosoft-api-notes`、`lizhengqiang/kingosoft_api`

## 注意事项

- 本项目仅用于个人课表查询，接口与协议可能随喜鹊儿更新失效；
- 请使用自己的账号，密码只用于登录请求；App 勾选「记住」时仅保存在本机并加密；
- 仓库中的网页版内置了一份示例课表（作者本人的 2026-2027 学年第一学期课表，不含姓名学号），同步一次就会被替换。

## License

[MIT](LICENSE)
