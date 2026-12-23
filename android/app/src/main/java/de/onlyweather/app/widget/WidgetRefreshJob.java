package de.onlyweather.app.widget;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.util.Log;

/**
 * Aktualisiert das Widget im Hintergrund, sobald Netz da ist: alle 30 Minuten und zusätzlich nach
 * einer gescheiterten Abfrage. Der Takt des Systems (updatePeriodMillis) allein genügt nicht: Er kann
 * ausbleiben und nimmt keine Rücksicht darauf, ob die App gerade ins Netz darf.
 */
public class WidgetRefreshJob extends JobService {
    private static final int PERIODIC_ID = 4713;
    private static final int RETRY_ID = 4714;
    private static final long PERIOD_MS = 30 * 60 * 1000L;
    /** Wartezeit bis zum nächsten Versuch, wächst mit jedem Fehlschlag um denselben Betrag */
    private static final long BACKOFF_MS = 60 * 1000L;

    /** Plant die regelmäßige Aktualisierung ein, falls sie noch nicht läuft. */
    static void ensurePeriodic(Context context) {
        schedule(context, PERIODIC_ID, job(context, PERIODIC_ID)
                .setPeriodic(PERIOD_MS)
                .setPersisted(true));
    }

    /** Holt eine gescheiterte Abfrage nach. Ein schon wartender Versuch bleibt bestehen. */
    static void retry(Context context) {
        schedule(context, RETRY_ID, job(context, RETRY_ID));
    }

    /** Beendet alle Jobs, wenn das letzte Widget entfernt wurde. */
    static void cancel(Context context) {
        JobScheduler js = (JobScheduler) context.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null) return;
        js.cancel(PERIODIC_ID);
        js.cancel(RETRY_ID);
    }

    private static JobInfo.Builder job(Context context, int id) {
        return new JobInfo.Builder(id, new ComponentName(context, WidgetRefreshJob.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setBackoffCriteria(BACKOFF_MS, JobInfo.BACKOFF_POLICY_LINEAR);
    }

    private static void schedule(Context context, int id, JobInfo.Builder job) {
        JobScheduler js = (JobScheduler) context.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null || js.getPendingJob(id) != null) return;
        try {
            js.schedule(job.build());
        } catch (RuntimeException e) {
            // Dann bleibt es beim Takt des Systems.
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
        }, "OnlyWeather-Widget-Job").start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return true;
    }
}
