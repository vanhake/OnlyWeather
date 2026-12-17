package de.onlyweather.app.alerts;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

import de.onlyweather.app.MainActivity;
import de.onlyweather.app.R;

/** Zeigt eine Benachrichtigung für eine neue amtliche Warnung. */
final class AlertNotifier {
    static final String CHANNEL = "warnings";

    private AlertNotifier() {}

    static void show(Context context, String key, String placeName, AlertRules.Warning w) {
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || !nm.areNotificationsEnabled()) return;
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Unwetterwarnungen",
                    NotificationManager.IMPORTANCE_HIGH));
            b = new Notification.Builder(context, CHANNEL);
        } else {
            b = new Notification.Builder(context).setPriority(Notification.PRIORITY_HIGH);
        }
        Intent open = new Intent(context, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent tap = PendingIntent.getActivity(context, 0, open,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        String period = period(w.onset, w.expires);
        String body = (w.description != null ? w.description + "\n\n" : "") + "Quelle: Deutscher Wetterdienst";
        b.setSmallIcon(R.drawable.ic_stat_warning)
                .setContentTitle(w.headline + " – " + placeName)
                .setContentText(period.isEmpty() ? body : period)
                .setStyle(new Notification.BigTextStyle().bigText(period.isEmpty() ? body : period + "\n" + body))
                .setContentIntent(tap)
                .setAutoCancel(true)
                .setCategory(Notification.CATEGORY_STATUS);
        nm.notify(key.hashCode(), b.build());
    }

    /** z. B. "Mi. 15:00 bis Do. 09:00"; leer, wenn unbekannt. */
    static String period(long onset, long expires) {
        SimpleDateFormat f = new SimpleDateFormat("EE HH:mm", Locale.GERMANY);
        if (onset > 0 && expires > 0) return f.format(new Date(onset)) + " bis " + f.format(new Date(expires));
        if (onset > 0) return "ab " + f.format(new Date(onset));
        if (expires > 0) return "bis " + f.format(new Date(expires));
        return "";
    }
}
