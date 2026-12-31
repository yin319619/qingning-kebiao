<div align="center">

<img src="{{BANNER_URL}}" alt="青柠课表 {{TAG}} 发布横幅" width="100%" />

<img alt="version" src="https://img.shields.io/badge/version-{{TAG}}-0E8C63?style=for-the-badge">
<img alt="android" src="https://img.shields.io/badge/Android-7.0%2B-2FB98C?style=for-the-badge&logo=android&logoColor=white">
<img alt="signed apk" src="https://img.shields.io/badge/APK-signed-C8F56B?style=for-the-badge&logo=android&logoColor=0B3D30">
<img alt="license" src="https://img.shields.io/badge/License-MIT-3E6F5E?style=for-the-badge">

**烟台南山学院学生的开源课表工具**

在线同步喜鹊儿课表 · 成绩查询 · 校历周次 · 桌面小组件

</div>

## 下载

| 文件 | 说明 | 大小 |
| --- | --- | ---: |
| [QingNing-Kebiao-{{TAG}}.apk]({{APK_URL}}) | 安卓安装包 · Android 7.0+ · 已签名 | {{APK_SIZE}} |
| [QingNing-Kebiao-{{TAG}}-web.html]({{WEB_URL}}) | 单文件网页版 · 浏览器直接打开 | {{WEB_SIZE}} |

> **APK SHA-256**：`{{APK_SHA256}}`  
> APK 与 v2.3 / v3.0 使用同一签名，可直接覆盖安装并保留课表数据。

{{CHANGELOG}}

## 功能亮点

| 课表与同步 | 学习助手 |
| --- | --- |
| 周课表：周一～周日 × 12 节，自动定位当前教学周 | 成绩查询：按学期查看各科成绩明细 |
| 在线同步新课表：学号 + 喜鹊儿密码拉取整学期课表 | 校历周次：自动校准开学日，点周次跳转 |
| 自动检查课表更新：有变化在顶部提示，不自动改动 | 考试安排：查询排考时间、地点与座位 |
| 差异预览：新增 / 变更 / 移除确认后再写入 | 上课提醒：课前 5～60 分钟本地通知 |

| 效率体验 | 隐私与安全 |
| --- | --- |
| 3 个桌面小组件：今日课表、下一节倒计时、本周概览 | 首次启动为空课表，示例课表使用虚构数据 |
| 课程搜索、本周空档、冲突检查、`.ics` 导出 | 密码通过 Android Keystore AES-GCM 加密保存 |
| 3 种风格课表长图、深色模式、备份恢复 | 课表与设置只存本机，不收集上传 |
| 国产 ROM 自启动 / 省电 / 通知权限引导 | 清除全部课程可撤销、写入前自动快照 |

## 界面预览

<p align="center">
  <img src="https://raw.githubusercontent.com/yin319619/qingning-kebiao/main/docs/release/screenshot-timetable.png" width="30%" alt="浅色课表">
  <img src="https://raw.githubusercontent.com/yin319619/qingning-kebiao/main/docs/release/screenshot-dark.png" width="30%" alt="深色课表">
  <img src="https://raw.githubusercontent.com/yin319619/qingning-kebiao/main/docs/release/screenshot-settings.png" width="30%" alt="设置与课表工具">
</p>

## 安装说明

1. 下载上方的 APK 文件，允许「安装未知应用」后安装；已安装 v2.3 / v3.0 可直接覆盖升级。
2. 首次打开为空课表：点右上角「导入」→「在线同步新课表」，填写学号、喜鹊儿密码和学期代码（如 `20260`）。
3. 同步完成后先核对差异，再点「应用更新」；也可以载入虚构示例课表先体验。
4. 桌面长按 → 小组件 → 青柠课表，可添加「今日课表」「下一节课」「本周课表」。

---

<div align="center">
<sub>第三方开源工具，与烟台南山学院、喜鹊儿及青果云官方无关；课表 / 成绩数据仅供参考，请以学校教务系统为准。</sub><br>
<sub><a href="https://github.com/yin319619/qingning-kebiao">项目主页</a> · <a href="https://github.com/yin319619/qingning-kebiao/blob/main/docs/PRIVACY.md">隐私与数据说明</a> · <a href="https://github.com/yin319619/qingning-kebiao/blob/main/LICENSE">MIT License</a></sub>
</div>
