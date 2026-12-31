package com.qingning.kebiao;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.Comparator;
import java.util.Date;
import java.util.Locale;

/** 桌面小组件共用的课表数据读取与「下一节」计算。 */
final class WidgetData {
    static final String[] WN = {"一", "二", "三", "四", "五", "六", "日"};

    private WidgetData() { }

    static JSONObject load(Context ctx) {
        try {
            SharedPreferences sp = ctx.getSharedPreferences("qingning_schedule", Context.MODE_PRIVATE);
            String raw = sp.getString("data", "");
            if (raw == null || raw.trim().isEmpty()) return null;
            return new JSONObject(raw);
        } catch (Throwable t) {
            return null;
        }
    }

    static int weekday(Calendar c) {
        int wd = c.get(Calendar.DAY_OF_WEEK);
        return wd == Calendar.SUNDAY ? 7 : wd - 1;
    }

    static int weekOf(JSONObject data, Calendar day) {
        try {
            String startStr = data.optString("semesterStart", "");
            if (!startStr.matches("\\d{4}-\\d{2}-\\d{2}")) return 0;
            Date start = new SimpleDateFormat("yyyy-MM-dd", Locale.CHINA).parse(startStr);
            Calendar s = Calendar.getInstance();
            s.setTime(start);
            s.set(Calendar.HOUR_OF_DAY, 0); s.set(Calendar.MINUTE, 0);
            s.set(Calendar.SECOND, 0); s.set(Calendar.MILLISECOND, 0);
            Calendar t = (Calendar) day.clone();
            t.set(Calendar.HOUR_OF_DAY, 0); t.set(Calendar.MINUTE, 0);
            t.set(Calendar.SECOND, 0); t.set(Calendar.MILLISECOND, 0);
            long diff = (t.getTimeInMillis() - s.getTimeInMillis()) / 86400000L;
            return (int) Math.floor(diff / 7.0) + 1;
        } catch (Throwable t) {
            return 0;
        }
    }

    static class Item {
        String name = "", room = "", teacher = "", time = "";
        int day = 0, start = 0, end = 0;
        Calendar at = null;
    }

    static String timeOf(JSONArray times, int start) {
        if (times == null || start < 1 || start - 1 >= times.length()) return "";
        return times.optString(start - 1, "");
    }

    static ArrayList<Item> forDay(JSONObject data, Calendar day) {
        ArrayList<Item> list = new ArrayList<>();
        if (data == null) return list;
        int week = weekOf(data, day);
        if (week < 1 || week > 60) return list;
        int wd = weekday(day);
        JSONArray courses = data.optJSONArray("courses");
        JSONArray times = data.optJSONArray("periodTimes");
        if (courses == null) return list;
        for (int i = 0; i < courses.length(); i++) {
            JSONObject c = courses.optJSONObject(i);
            if (c == null || c.optInt("day", 0) != wd) continue;
            JSONArray ws = c.optJSONArray("weeks");
            boolean hit = false;
            if (ws != null) for (int k = 0; k < ws.length(); k++) if (ws.optInt(k, -1) == week) { hit = true; break; }
            if (!hit) continue;
            Item it = new Item();
            it.day = wd;
            it.start = c.optInt("start", 1);
            it.end = c.optInt("end", it.start);
            it.name = c.optString("name", "");
            it.room = c.optString("room", "");
            it.teacher = c.optString("teacher", "");
            it.time = timeOf(times, it.start);
            if (it.time.matches("^([01]?\\d|2[0-3]):[0-5]\\d$")) {
                String[] hm = it.time.split(":");
                Calendar at = (Calendar) day.clone();
                at.set(Calendar.HOUR_OF_DAY, Integer.parseInt(hm[0]));
                at.set(Calendar.MINUTE, Integer.parseInt(hm[1]));
                at.set(Calendar.SECOND, 0);
                at.set(Calendar.MILLISECOND, 0);
                it.at = at;
            }
            list.add(it);
        }
        Collections.sort(list, new Comparator<Item>() {
            public int compare(Item a, Item b) { return a.start - b.start; }
        });
        return list;
    }

    /** 从现在起 8 天内最近一节还没开始的课。 */
    static Item findNext(JSONObject data) {
        if (data == null) return null;
        Calendar now = Calendar.getInstance();
        for (int off = 0; off <= 8; off++) {
            Calendar day = (Calendar) now.clone();
            day.add(Calendar.DAY_OF_MONTH, off);
            ArrayList<Item> items = forDay(data, day);
            for (Item it : items) {
                if (it.at == null) continue;
                if (it.at.getTimeInMillis() > now.getTimeInMillis()) return it;
            }
        }
        return null;
    }

    static String countdownText(long ms) {
        long min = Math.max(1, Math.round(ms / 60000.0));
        if (min < 60) return "还有 " + min + " 分钟";
        long h = min / 60, m = min % 60;
        if (h < 24) return "还有 " + h + " 小时" + (m > 0 ? " " + m + " 分钟" : "");
        long d = h / 24, hh = h % 24;
        return "还有 " + d + " 天" + (hh > 0 ? " " + hh + " 小时" : "");
    }

    static String section(int start, int end) {
        return "第" + start + (end > start ? "-" + end : "") + "节";
    }
}
