package de.onlyweather.app.alerts;

import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;

/** Plant die Hintergrundprüfung alle 30 Minuten, solange sie eingeschaltet ist und es Orte gibt. */
public final class AlertScheduler {
    private static final int PERIODIC_ID = 4711;
    private static final int NOW_ID = 4712;
    private static final long PERIOD_MS = 30 * 60 * 1000L;

    private AlertScheduler() {}

    /**
     * Plant den Job ein oder aus, je nach Einstellung.
     * @param checkNow zusätzlich gleich einmal prüfen, z. B. nach dem Einschalten
     */
    static void apply(Context context, boolean checkNow) {
        JobScheduler js = (JobScheduler) context.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null) return;
        boolean on = AlertStore.isEnabled(context) && !AlertStore.getPlaces(context).isEmpty();
        if (!on) {
            js.cancel(PERIODIC_ID);
            js.cancel(NOW_ID);
            return;
        }
        ComponentName service = new ComponentName(context, AlertJobService.class);
        if (js.getPendingJob(PERIODIC_ID) == null) {
            js.schedule(new JobInfo.Builder(PERIODIC_ID, service)
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                    .setPeriodic(PERIOD_MS)
                    .setPersisted(true)
                    .build());
        }
        if (checkNow) {
            js.schedule(new JobInfo.Builder(NOW_ID, service)
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                    .setOverrideDeadline(60 * 1000L)
                    .build());
        }
    }
}
