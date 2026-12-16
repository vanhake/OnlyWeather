package de.onlyweather.app.alerts;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Gespeicherter Zustand der Unwetter-Benachrichtigungen: Schalter, gewählte Arten, die Orte aus der
 * App und je Ort die zuletzt aktiven Warnungen (gegen doppelte Benachrichtigungen).
 */
final class AlertStore {
    private static final String PREFS = "onlyweather.alerts";
    private static final String ENABLED = "enabled";
    private static final String CATEGORIES = "categories";
    private static final String PLACES = "places";
    private static final String ACTIVE = "active.";

    static final class Place {
        final String name;
        final double lat;
        final double lon;

        Place(String name, double lat, double lon) {
            this.name = name;
            this.lat = lat;
            this.lon = lon;
        }

        /** Auf ca. 1 km gerundet, wie die Abfrage selbst. */
        String key() {
            return String.format(Locale.ROOT, "%.2f,%.2f", lat, lon);
        }
    }

    private AlertStore() {}

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static boolean isEnabled(Context c) {
        return prefs(c).getBoolean(ENABLED, false);
    }

    static void setEnabled(Context c, boolean enabled) {
        prefs(c).edit().putBoolean(ENABLED, enabled).apply();
    }

    /** Gewählte Arten; am Anfang alle. */
    static Set<String> getCategories(Context c) {
        Set<String> s = prefs(c).getStringSet(CATEGORIES, null);
        return s == null ? new HashSet<>(AlertRules.ALL) : new HashSet<>(s);
    }

    static void setCategories(Context c, Set<String> categories) {
        Set<String> clean = new HashSet<>(categories);
        clean.retainAll(AlertRules.ALL);
        prefs(c).edit().putStringSet(CATEGORIES, clean).apply();
    }

    static List<Place> getPlaces(Context c) {
        List<Place> out = new ArrayList<>();
        try {
            JSONArray a = new JSONArray(prefs(c).getString(PLACES, "[]"));
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                out.add(new Place(o.getString("name"), o.getDouble("lat"), o.getDouble("lon")));
            }
        } catch (JSONException e) {
            return Collections.emptyList();
        }
        return out;
    }

    static void setPlaces(Context c, List<Place> places) {
        JSONArray a = new JSONArray();
        try {
            for (Place p : places) {
                a.put(new JSONObject().put("name", p.name).put("lat", p.lat).put("lon", p.lon));
            }
        } catch (JSONException e) {
            return;
        }
        prefs(c).edit().putString(PLACES, a.toString()).apply();
    }

    static Set<String> getActive(Context c, Place place) {
        return new HashSet<>(prefs(c).getStringSet(ACTIVE + place.key(), Collections.<String>emptySet()));
    }

    static void setActive(Context c, Place place, Set<String> keys) {
        prefs(c).edit().putStringSet(ACTIVE + place.key(), new HashSet<>(keys)).apply();
    }

    /** Vergisst den Stand von Orten, die nicht mehr in der Liste stehen. */
    static void pruneActive(Context c, List<Place> places) {
        Set<String> keep = new HashSet<>();
        for (Place p : places) keep.add(ACTIVE + p.key());
        SharedPreferences p = prefs(c);
        SharedPreferences.Editor e = p.edit();
        for (String k : p.getAll().keySet()) {
            if (k.startsWith(ACTIVE) && !keep.contains(k)) e.remove(k);
        }
        e.apply();
    }
}
