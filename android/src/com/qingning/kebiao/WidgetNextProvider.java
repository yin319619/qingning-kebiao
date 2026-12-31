package com.qingning.kebiao;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.util.Calendar;

/** 桌面小组件 2：下一节课倒计时。 */
public class WidgetNextProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        RemoteViews rv = build(ctx);
        for (int id : ids) mgr.updateAppWidget(id, rv);
    }

    public static void updateAll(Context ctx) {
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
            int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, WidgetNextProvider.class));
            if (ids == null || ids.length == 0) return;
            RemoteViews rv = build(ctx);
            for (int id : ids) mgr.updateAppWidget(id, rv);
        } catch (Throwable ignore) { }
    }

    static RemoteViews build(Context ctx) {
        RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_next);
        String title = "下一节课";
        String name = "打开青柠课表同步课表";
        String detail = "";
        String countdown = "";
        int jumpWeek = 0, jumpDay = 0;
        try {
            JSONObject data = WidgetData.load(ctx);
            if (data != null) {
                WidgetData.Item next = WidgetData.findNext(data);
                if (next == null) {
                    name = "近几天没有课 🎉";
                    detail = "好好休息，或打开 App 检查课表是否已更新";
                } else {
                    Calendar at = next.at;
                    int wd = WidgetData.weekday(at);
                    int week = WidgetData.weekOf(data, at);
                    jumpWeek = week;
                    jumpDay = wd;
                    boolean today = at.get(Calendar.YEAR) == Calendar.getInstance().get(Calendar.YEAR)
                            && at.get(Calendar.DAY_OF_YEAR) == Calendar.getInstance().get(Calendar.DAY_OF_YEAR);
                    title = "下一节 · " + (today ? "今天" : ("周" + WidgetData.WN[wd - 1])) + " " + next.time;
                    name = next.name;
                    detail = WidgetData.section(next.start, next.end) + (next.room.isEmpty() ? "" : " · " + next.room)
                            + (next.teacher.isEmpty() ? "" : " · " + next.teacher);
                    countdown = WidgetData.countdownText(at.getTimeInMillis() - System.currentTimeMillis());
                }
            }
        } catch (Throwable ignore) { }
        rv.setTextViewText(R.id.widgetNextTitle, title);
        rv.setTextViewText(R.id.widgetNextName, name);
        rv.setTextViewText(R.id.widgetNextDetail, detail);
        rv.setTextViewText(R.id.widgetNextCount, countdown);
        rv.setOnClickPendingIntent(R.id.widgetNextRoot, WidgetProvider.openApp(ctx, 10, jumpWeek, jumpDay));
        return rv;
    }
}
