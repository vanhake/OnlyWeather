package de.onlyweather.app.alerts;

import android.Manifest;
import android.app.NotificationManager;
import android.content.Context;
import android.os.Build;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Die Web-App reicht hierüber Orte und Einstellungen der Unwetter-Benachrichtigungen weiter. */
@CapacitorPlugin(
        name = "Alerts",
        permissions = @Permission(alias = "notifications", strings = {Manifest.permission.POST_NOTIFICATIONS}))
public class AlertPlugin extends Plugin {

    @PluginMethod
    public void setPlaces(PluginCall call) {
        JSArray arr = call.getArray("places", new JSArray());
        List<AlertStore.Place> places = new ArrayList<>();
        try {
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.getJSONObject(i);
                double lat = o.getDouble("lat");
                double lon = o.getDouble("lon");
                if (Double.isNaN(lat) || Double.isNaN(lon)) continue;
                places.add(new AlertStore.Place(o.optString("name", "Ort"), lat, lon));
            }
        } catch (JSONException e) {
            call.reject("places ist ungültig");
            return;
        }
        boolean wasEmpty = AlertStore.getPlaces(getContext()).isEmpty();
        AlertStore.setPlaces(getContext(), places);
        AlertScheduler.apply(getContext(), wasEmpty && !places.isEmpty());
        call.resolve();
    }

    @PluginMethod
    public void getSettings(PluginCall call) {
        Context c = getContext();
        // Hat der Nutzer die Benachrichtigungen in Android abgeschaltet, gilt der Schalter als aus.
        if (AlertStore.isEnabled(c) && !systemAllows()) {
            AlertStore.setEnabled(c, false);
            AlertScheduler.apply(c, false);
        }
        call.resolve(settings(false));
    }

    @PluginMethod
    public void setSettings(PluginCall call) {
        Context c = getContext();
        JSArray cats = call.getArray("categories", null);
        if (cats != null) {
            Set<String> set = new HashSet<>();
            for (int i = 0; i < cats.length(); i++) set.add(cats.optString(i));
            AlertStore.setCategories(c, set);
        }
        boolean enable = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        if (!enable) {
            AlertStore.setEnabled(c, false);
            AlertScheduler.apply(c, false);
            call.resolve(settings(false));
            return;
        }
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "onPermission");
            return;
        }
        finishEnable(call);
    }

    @PermissionCallback
    private void onPermission(PluginCall call) {
        finishEnable(call);
    }

    private void finishEnable(PluginCall call) {
        Context c = getContext();
        boolean allowed = systemAllows();
        boolean was = AlertStore.isEnabled(c);
        AlertStore.setEnabled(c, allowed);
        if (allowed && !AlertScheduler.apply(c, !was)) {
            // Ohne geplante Prüfung kämen keine Benachrichtigungen: Schalter wieder aus.
            AlertStore.setEnabled(c, false);
            JSObject r = settings(false);
            r.put("failed", true);
            call.resolve(r);
            return;
        }
        call.resolve(settings(!allowed));
    }

    private boolean systemAllows() {
        NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        return nm != null && nm.areNotificationsEnabled();
    }

    private JSObject settings(boolean denied) {
        JSObject r = new JSObject();
        r.put("enabled", AlertStore.isEnabled(getContext()));
        JSArray cats = new JSArray();
        for (String id : AlertRules.ALL) {
            if (AlertStore.getCategories(getContext()).contains(id)) cats.put(id);
        }
        r.put("categories", cats);
        r.put("denied", denied);
        return r;
    }
}
