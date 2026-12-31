package com.qingning.kebiao;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.Comparator;
import java.util.Date;
import java.util.Locale;

/** 桌面小组件：今日课表。 */
public class WidgetProvider extends AppWidgetProvider {
    private static final String[] WN = {"一", "二", "三", "四", "五", "六", "日"};

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        RemoteViews rv = build(ctx);
        for (int id : ids) mgr.updateAppWidget(id, rv);
    }

    public static void updateAll(Context ctx) {
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
            int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, WidgetProvider.class));
            if (ids == null || ids.length == 0) return;
            RemoteViews rv = build(ctx);
            for (int id : ids) mgr.updateAppWidget(id, rv);
        } catch (Throwable ignore) { }
    }

    private static RemoteViews build(Context ctx) {
        RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget);
        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (android.os.Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getActivity(ctx, 9, open, flags);
        rv.setOnClickPendingIntent(R.id.widgetRoot, pi);

        String title = "今日课表";
        String body = "打开青柠课表同步课表";
        try {
            SharedPreferences sp = ctx.getSharedPreferences("qingning_schedule", Context.MODE_PRIVATE);
            String raw = sp.getString("data", "");
            if (raw != null && !raw.isEmpty()) {
                JSONObject d = new JSONObject(raw);
                String startStr = d.optString("semesterStart", "");
                JSONArray courses = d.optJSONArray("courses");
                JSONArray times = d.optJSONArray("periodTimes");
                Calendar now = Calendar.getInstance();
                int wd = now.get(Calendar.DAY_OF_WEEK);
                wd = (wd == Calendar.SUNDAY) ? 7 : wd - 1;
                int week = 0;
                if (startStr.matches("\\d{4}-\\d{2}-\\d{2}")) {
                    Date start = new SimpleDateFormat("yyyy-MM-dd", Locale.CHINA).parse(startStr);
                    Calendar s = Calendar.getInstance();
                    s.setTime(start); s.set(Calendar.HOUR_OF_DAY, 0); s.set(Calendar.MINUTE, 0);
                    s.set(Calendar.SECOND, 0); s.set(Calendar.MILLISECOND, 0);
                    Calendar t = Calendar.getInstance();
                    t.set(Calendar.HOUR_OF_DAY, 0); t.set(Calendar.MINUTE, 0);
                    t.set(Calendar.SECOND, 0); t.set(Calendar.MILLISECOND, 0);
                    long diff = (t.getTimeInMillis() - s.getTimeInMillis()) / 86400000L;
                    week = (int) Math.floor(diff / 7.0) + 1;
                    if (week < 1) week = 1;
                }
                title = "今天 · 周" + WN[wd - 1] + (week > 0 ? " · 第" + week + "周" : "");
                final class It { String time, text; int start; }
                ArrayList<It> list = new ArrayList<>();
                if (courses != null) {
                    for (int i = 0; i < courses.length(); i++) {
                        JSONObject c = courses.optJSONObject(i);
                        if (c == null) continue;
                        if (c.optInt("day", 0) != wd) continue;
                        JSONArray ws = c.optJSONArray("weeks");
                        boolean hit = false;
                        if (ws != null) for (int k = 0; k < ws.length(); k++) if (ws.optInt(k, -1) == week) hit = true;
                        if (!hit) continue;
                        It it = new It();
                        it.start = c.optInt("start", 1);
                        int end = c.optInt("end", it.start);
                        String time = "";
                        if (times != null && it.start - 1 < times.length() && it.start >= 1) {
                            time = times.optString(it.start - 1, "");
                        }
                        it.time = time;
                        String room = c.optString("room", "");
                        it.text = (time.isEmpty() ? "" : time + "  ") + "第" + it.start + (end > it.start ? "-" + end : "") + "节  " +
                                c.optString("name", "") + (room.isEmpty() ? "" : "  @" + room);
                        list.add(it);
                    }
                }
                if (list.isEmpty()) {
                    body = week > 20 ? "假期中，今天没有课 🎉" : "今天没有课，好好休息 🎉";
                } else {
                    Collections.sort(list, new Comparator<It>() {
                        public int compare(It a, It b) { return a.start - b.start; }
                    });
                    StringBuilder sb = new StringBuilder();
                    for (int i = 0; i < list.size() && i < 4; i++) {
                        if (i > 0) sb.append('\n');
                        sb.append(list.get(i).text);
                    }
                    if (list.size() > 4) sb.append("\n… 共 ").append(list.size()).append(" 节");
                    body = sb.toString();
                }
            }
        } catch (Throwable ignore) { }
        rv.setTextViewText(R.id.widgetTitle, title);
        rv.setTextViewText(R.id.widgetBody, body);
        return rv;
    }
}
