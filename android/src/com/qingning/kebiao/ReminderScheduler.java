package com.qingning.kebiao;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

/** 上课提醒：把 JS 算好的提醒时间存起来并交给 AlarmManager 定时。 */
final class ReminderScheduler {
    private static final String SP = "qingning_reminders";
    private static final String K_ITEMS = "items";
    private static final String K_IDS = "ids";

    private ReminderScheduler() { }

    static void setReminders(Context ctx, String json) {
        SharedPreferences sp = ctx.getSharedPreferences(SP, Context.MODE_PRIVATE);
        cancelAll(ctx, sp);
        StringBuilder ids = new StringBuilder("[");
        JSONArray arr;
        try {
            arr = new JSONArray(json == null || json.isEmpty() ? "[]" : json);
        } catch (Exception e) {
            arr = new JSONArray();
        }
        sp.edit().putString(K_ITEMS, arr.toString()).apply();
        scheduleAll(ctx, sp, arr, ids);
        ids.append("]");
        sp.edit().putString(K_IDS, ids.toString()).apply();
    }

    /** 重启 / 更新 App 后按已存清单重新排闹钟。 */
    static void reschedule(Context ctx) {
        SharedPreferences sp = ctx.getSharedPreferences(SP, Context.MODE_PRIVATE);
        try {
            JSONArray arr = new JSONArray(sp.getString(K_ITEMS, "[]"));
            cancelAll(ctx, sp);
            StringBuilder ids = new StringBuilder("[");
            scheduleAll(ctx, sp, arr, ids);
            ids.append("]");
            sp.edit().putString(K_IDS, ids.toString()).apply();
        } catch (Exception ignore) { }
    }

    private static int reqCode(String id) {
        int h = 17;
        for (int i = 0; i < id.length(); i++) h = h * 31 + id.charAt(i);
        return h & 0x7fffffff;
    }

    private static PendingIntent pending(Context ctx, String id, String title, String body) {
        Intent i = new Intent(ctx, ReminderReceiver.class);
        i.putExtra("id", id);
        i.putExtra("title", title);
        i.putExtra("body", body);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(ctx, reqCode(id), i, flags);
    }

    private static void cancelAll(Context ctx, SharedPreferences sp) {
        try {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            JSONArray old = new JSONArray(sp.getString(K_IDS, "[]"));
            JSONArray oldItems = new JSONArray(sp.getString(K_ITEMS, "[]"));
            for (int i = 0; i < oldItems.length(); i++) {
                JSONObject o = oldItems.optJSONObject(i);
                if (o == null) continue;
                am.cancel(pending(ctx, o.optString("id"), "", ""));
            }
            for (int i = 0; i < old.length(); i++) {
                am.cancel(pending(ctx, old.optString(i), "", ""));
            }
        } catch (Exception ignore) { }
    }

    private static void scheduleAll(Context ctx, SharedPreferences sp, JSONArray arr, StringBuilder idsOut) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        long now = System.currentTimeMillis();
        boolean exact = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
        boolean first = true;
        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.optJSONObject(i);
            if (o == null) continue;
            long at = o.optLong("at", 0L);
            if (at <= now + 1000L) continue;
            String id = o.optString("id", "r" + i);
            String title = o.optString("title", "上课提醒");
            String body = o.optString("body", "");
            PendingIntent pi = pending(ctx, id, title, body);
            try {
                if (Build.VERSION.SDK_INT >= 23) {
                    if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
                    else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
                } else {
                    am.set(AlarmManager.RTC_WAKEUP, at, pi);
                }
                if (!first) idsOut.append(',');
                idsOut.append(JSONObject.quote(id));
                first = false;
            } catch (SecurityException se) {
                try { am.set(AlarmManager.RTC_WAKEUP, at, pi); } catch (Exception ignore) { }
            }
        }
    }
}
