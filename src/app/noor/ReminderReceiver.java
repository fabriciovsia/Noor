package app.noor;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

public class ReminderReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent in) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        Notification.Builder b = new Notification.Builder(c)
                .setSmallIcon(R.drawable.stat)
                .setContentTitle(in.getStringExtra("title"))
                .setContentText(in.getStringExtra("when"))
                .setContentIntent(PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE))
                .setAutoCancel(true)
                .setDefaults(Notification.DEFAULT_ALL)
                .setPriority(Notification.PRIORITY_HIGH);
        if (Build.VERSION.SDK_INT >= 26) {
            // Reflection keeps the project buildable with an API 23 android.jar
            try {
                Class<?> channel = Class.forName("android.app.NotificationChannel");
                Object ch = channel.getConstructor(String.class, CharSequence.class, int.class).newInstance("events", "Noor", 4);
                NotificationManager.class.getMethod("createNotificationChannel", channel).invoke(nm, ch);
                Notification.Builder.class.getMethod("setChannelId", String.class).invoke(b, "events");
            } catch (Exception e) {
                return;
            }
        }
        nm.notify(in.getIntExtra("id", 0), b.build());
    }
}
