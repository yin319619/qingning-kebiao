package com.qingning.kebiao;

/** 学校与发布渠道配置：换学校 / 换仓库时只需要改这里。 */
public final class SchoolConfig {
    private SchoolConfig() { }

    public static final String SCHOOL_NAME = "烟台南山学院";
    /** 青果云/喜鹊儿学校代码 */
    public static final String XXDM = "12332";
    public static final String API_URL = "https://api.xiqueer.com/manager/wap/wapController.jsp";

    public static final String APP_NAME = "青柠课表";
    public static final String GITHUB_REPO = "yin319619/qingning-kebiao";
    public static final String RELEASES_LATEST_API = "https://api.github.com/repos/" + GITHUB_REPO + "/releases/latest";
    public static final String RELEASES_PAGE = "https://github.com/" + GITHUB_REPO + "/releases";
    public static final String PRIVACY_PAGE = "https://github.com/" + GITHUB_REPO + "/blob/main/docs/PRIVACY.md";
}
