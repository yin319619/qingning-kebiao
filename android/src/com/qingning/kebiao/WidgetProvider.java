package com.qingning.kebiao;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;

/** 桌面小组件 1：今日课表。 */
public class WidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        RemoteViews rv = build(ctx);
        for (int id : ids) mgr.updateAppWidget(id, rv);
    }

    public static void updateAll(Context ctx) {
        WidgetNextProvider.updateAll(ctx);
        WidgetWeekProvider.updateAll(ctx);
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
            int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, WidgetProvider.class));
            if (ids == null || ids.length == 0) return;
            RemoteViews rv = build(ctx);
            for (int id : ids) mgr.updateAppWidget(id, rv);
        } catch (Throwable ignore) { }
    }

    static PendingIntent openApp(Context ctx, int requestCode, int jumpWeek, int jumpDay) {
        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (jumpWeek > 0) open.putExtra("jump_week", jumpWeek);
        if (jumpDay > 0) open.putExtra("jump_day", jumpDay);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (android.os.Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getActivity(ctx, requestCode, open, flags);
    }

    static RemoteViews build(Context ctx) {
        RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget);
        String title = "今日课表";
        String body = "打开青柠课表同步课表";
        int jumpWeek = 0, jumpDay = 0;
        try {
            JSONObject data = WidgetData.load(ctx);
            if (data != null) {
                Calendar now = Calendar.getInstance();
                int wd = WidgetData.weekday(now);
                int week = WidgetData.weekOf(data, now);
                jumpWeek = Math.max(0, week);
                jumpDay = wd;
                title = "今天 · 周" + WidgetData.WN[wd - 1] + (week > 0 ? " · 第" + week + "周" : "");
                ArrayList<WidgetData.Item> list = WidgetData.forDay(data, now);
                if (list.isEmpty()) {
                    body = week > 20 ? "假期中，今天没有课 🎉" : "今天没有课，好好休息 🎉";
                } else {
                    StringBuilder sb = new StringBuilder();
                    for (int i = 0; i < list.size() && i < 5; i++) {
                        WidgetData.Item it = list.get(i);
                        if (i > 0) sb.append('\n');
                        sb.append(it.time.isEmpty() ? "" : it.time + "  ")
                          .append(WidgetData.section(it.start, it.end)).append("  ").append(it.name);
                        if (!it.room.isEmpty()) sb.append("  @").append(it.room);
                    }
                    if (list.size() > 5) sb.append("\n… 共 ").append(list.size()).append(" 节");
                    body = sb.toString();
                }
            }
        } catch (Throwable ignore) { }
        rv.setTextViewText(R.id.widgetTitle, title);
        rv.setTextViewText(R.id.widgetBody, body);
        rv.setOnClickPendingIntent(R.id.widgetRoot, openApp(ctx, 9, jumpWeek, jumpDay));
        return rv;
    }
}
