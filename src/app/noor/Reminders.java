package app.noor;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Set;

/** Turns the events stored in the app data into exact Android alarms. */
final class Reminders {
    static final int TEST_ID = Integer.MAX_VALUE;

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("noor", Context.MODE_PRIVATE); }

    private static final class Item implements Comparable<Item> {
        long at; int id; String title, when;
        public int compareTo(Item o) { return Long.compare(at, o.at); }
    }

    static synchronized void reschedule(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        for (String s : prefs(c).getStringSet("alarms", new HashSet<String>())) {
            am.cancel(operation(c, Integer.parseInt(s), "", ""));
        }
        List<Item> items = new ArrayList<Item>();
        try {
            JSONObject days = new JSONObject(prefs(c).getString("data", "{}")).optJSONObject("days");
            if (days != null) {
                Iterator<String> it = days.keys();
                while (it.hasNext()) {
                    String key = it.next();
                    JSONArray events = days.getJSONObject(key).optJSONArray("events");
                    if (events == null) continue;
                    for (int i = 0; i < events.length(); i++) {
                        JSONObject e = events.getJSONObject(i);
                        if (!e.optBoolean("remind")) continue;
                        String[] d = key.split("-"), t = e.getString("time").split(":");
                        Calendar cal = Calendar.getInstance();
                        cal.clear();
                        cal.set(Integer.parseInt(d[0]), Integer.parseInt(d[1]) - 1, Integer.parseInt(d[2]),
                                Integer.parseInt(t[0]), Integer.parseInt(t[1]));
                        Item item = new Item();
                        item.at = cal.getTimeInMillis() - e.optInt("before") * 60000L;
                        item.id = e.getInt("id");
                        item.title = e.optString("title");
                        item.when = d[2] + "/" + d[1] + "  " + e.getString("time");
                        if (item.at > System.currentTimeMillis()) items.add(item);
                    }
                }
            }
        } catch (Exception ignored) {
            // malformed data: schedule whatever was read
        }
        Collections.sort(items);
        Set<String> ids = new HashSet<String>();
        // Android caps the number of alarms per app; the next ones are picked up on the following run
        for (int i = 0; i < Math.min(items.size(), 400); i++) {
            Item x = items.get(i);
            set(c, x.at, x.id, x.title, x.when);
            ids.add(String.valueOf(x.id));
        }
        prefs(c).edit().putStringSet("alarms", ids).apply();
    }

    static void set(Context c, long at, int id, String title, String when) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent show = PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        try {
            am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, show), operation(c, id, title, when));
        } catch (SecurityException e) {
            am.set(AlarmManager.RTC_WAKEUP, at, operation(c, id, title, when));
        }
    }

    private static PendingIntent operation(Context c, int id, String title, String when) {
        Intent i = new Intent(c, ReminderReceiver.class);
        i.putExtra("id", id);
        i.putExtra("title", title);
        i.putExtra("when", when);
        return PendingIntent.getBroadcast(c, id, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
