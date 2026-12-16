package de.onlyweather.app.alerts;

import android.app.NotificationManager;
import android.app.job.JobParameters;
import android.app.job.JobService;
import android.content.Context;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Hintergrundprüfung: fragt für jeden Ort die amtlichen DWD-Warnungen ab und meldet die, die seit
 * der letzten erfolgreichen Prüfung neu sind.
 */
public class AlertJobService extends JobService {
    private static final String USER_AGENT = "OnlyWeather/0.1 (+https://github.com/vanhake/OnlyWeather)";

    @Override
    public boolean onStartJob(JobParameters params) {
        final Context app = getApplicationContext();
        new Thread(() -> {
            try {
                check(app);
            } catch (RuntimeException e) {
                // Ein Fehler im Hintergrund darf die App nicht beenden; beim nächsten Lauf erneut.
            } finally {
                jobFinished(params, false);
            }
        }, "OnlyWeather-Alerts").start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return true;
    }

    /**
     * synchronized: der einmalige und der periodische Job können gleichzeitig starten und würden
     * sonst dieselbe neue Warnung zweimal melden.
     */
    static synchronized void check(Context context) {
        if (!AlertStore.isEnabled(context)) return;
        // Sind Benachrichtigungen in Android blockiert, nichts als "gemeldet" verbuchen, damit
        // laufende Warnungen nach dem Wiedererlauben noch gemeldet werden.
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || !nm.areNotificationsEnabled()) return;
        List<AlertStore.Place> places = AlertStore.getPlaces(context);
        AlertStore.pruneActive(context, places);
        Set<String> categories = AlertStore.getCategories(context);
        for (AlertStore.Place place : places) {
            List<AlertRules.Warning> warnings;
            try {
                warnings = AlertRules.parse(fetch(AlertRules.url(place.lat, place.lon)));
            } catch (Exception e) {
                continue; // Stand bleibt, beim nächsten Mal erneut
            }
            Map<String, AlertRules.Warning> current = new HashMap<>();
            for (AlertRules.Warning w : warnings) {
                if (AlertRules.wanted(w, categories)) current.put(AlertRules.key(place.key(), w.event), w);
            }
            Set<String> fresh = AlertRules.newKeys(AlertStore.getActive(context, place), current.keySet());
            for (String key : fresh) AlertNotifier.show(context, key, place.name, current.get(key));
            AlertStore.setActive(context, place, new HashSet<>(current.keySet()));
        }
    }

    private static String fetch(String url) throws IOException {
        HttpURLConnection con = (HttpURLConnection) new URL(url).openConnection();
        con.setConnectTimeout(10_000);
        con.setReadTimeout(15_000);
        con.setRequestProperty("User-Agent", USER_AGENT);
        try {
            int code = con.getResponseCode();
            if (code != 200) throw new IOException("HTTP " + code);
            try (InputStream in = con.getInputStream()) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                return out.toString(StandardCharsets.UTF_8.name());
            }
        } finally {
            con.disconnect();
        }
    }
}
