package com.qingning.kebiao;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;

/** 桌面小组件 3：本周课表概览。 */
public class WidgetWeekProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        RemoteViews rv = build(ctx);
        for (int id : ids) mgr.updateAppWidget(id, rv);
    }

    public static void updateAll(Context ctx) {
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
            int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, WidgetWeekProvider.class));
            if (ids == null || ids.length == 0) return;
            RemoteViews rv = build(ctx);
            for (int id : ids) mgr.updateAppWidget(id, rv);
        } catch (Throwable ignore) { }
    }

    static RemoteViews build(Context ctx) {
        RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_week);
        String title = "本周课表";
        String body = "打开青柠课表同步课表";
        int jumpWeek = 0, jumpDay = 0;
        try {
            JSONObject data = WidgetData.load(ctx);
            if (data != null) {
                Calendar now = Calendar.getInstance();
                int week = WidgetData.weekOf(data, now);
                jumpWeek = Math.max(0, week);
                title = week > 0 ? "本周课表 · 第" + week + "周" : "本周课表";
                if (week < 1) {
                    body = "还没开学，好好享受假期 🎉";
                } else {
                    int[] counts = new int[8];
                    for (int off = 0; off < 7; off++) {
                        Calendar day = (Calendar) now.clone();
                        day.add(Calendar.DAY_OF_MONTH, off - (WidgetData.weekday(now) - 1));
                        counts[WidgetData.weekday(day)] = WidgetData.forDay(data, day).size();
                    }
                    StringBuilder sb = new StringBuilder();
                    for (int d = 1; d <= 7; d++) {
                        if (d == 5) sb.append('\n');
                        if (d > 1 && d != 5) sb.append("   ");
                        sb.append("周").append(WidgetData.WN[d - 1]).append(" ").append(counts[d]).append("门");
                    }
                    WidgetData.Item next = WidgetData.findNext(data);
                    if (next != null) {
                        Calendar at = next.at;
                        boolean todayNext = at.get(Calendar.YEAR) == now.get(Calendar.YEAR)
                                && at.get(Calendar.DAY_OF_YEAR) == now.get(Calendar.DAY_OF_YEAR);
                        sb.append("\n下一节 ").append(todayNext ? "今天" : ("周" + WidgetData.WN[WidgetData.weekday(at) - 1]))
                          .append(" ").append(next.time).append(" ").append(next.name);
                        if (!next.room.isEmpty()) sb.append(" @").append(next.room);
                    } else {
                        sb.append("\n本周已没有更多课程");
                    }
                    body = sb.toString();
                }
            }
        } catch (Throwable ignore) { }
        rv.setTextViewText(R.id.widgetWeekTitle, title);
        rv.setTextViewText(R.id.widgetWeekBody, body);
        rv.setOnClickPendingIntent(R.id.widgetWeekRoot, WidgetProvider.openApp(ctx, 11, jumpWeek, jumpDay));
        return rv;
    }
}
