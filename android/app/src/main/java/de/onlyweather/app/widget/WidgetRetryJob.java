package de.onlyweather.app.widget;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.util.Log;

/**
 * Holt eine gescheiterte Aktualisierung des Widgets nach, sobald wieder Netz da ist. Nötig, weil der
 * 30-Minuten-Takt des Systems keine Rücksicht aufs Netz nimmt: Direkt nach dem Aufwachen des Handys
 * oder im Stromsparmodus läuft die Abfrage oft ins Leere.
 */
public class WidgetRetryJob extends JobService {
    private static final int RETRY_ID = 4713;
    /** Wartezeit bis zum nächsten Versuch, wächst mit jedem Fehlschlag um denselben Betrag */
    private static final long BACKOFF_MS = 60 * 1000L;

    /** Plant das Nachholen ein. Ein schon wartender Versuch bleibt bestehen. */
    static void schedule(Context context) {
        JobScheduler js = (JobScheduler) context.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null || js.getPendingJob(RETRY_ID) != null) return;
        try {
            js.schedule(new JobInfo.Builder(RETRY_ID, new ComponentName(context, WidgetRetryJob.class))
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                    .setBackoffCriteria(BACKOFF_MS, JobInfo.BACKOFF_POLICY_LINEAR)
                    .build());
        } catch (RuntimeException e) {
            // Dann bleibt es beim nächsten regulären Takt.
            Log.e("OnlyWeather", "Widget-Aktualisierung konnte nicht geplant werden", e);
        }
    }

    @Override
    public boolean onStartJob(JobParameters params) {
        final Context app = getApplicationContext();
        new Thread(() -> {
            boolean ok = false;
            try {
                ok = WeatherWidgetProvider.refreshAll(app);
            } catch (RuntimeException e) {
                Log.e("OnlyWeather", "Widget-Aktualisierung fehlgeschlagen", e);
            } finally {
                jobFinished(params, !ok);
            }
        }, "OnlyWeather-Widget-Retry").start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return true;
    }
}
