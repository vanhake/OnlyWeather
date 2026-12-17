package de.onlyweather.app.alerts;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.TimeZone;

/**
 * Reine Logik der Unwetter-Benachrichtigungen, ohne Android-Abhängigkeiten: Abfrage-URL, Auswertung
 * der DWD-Antwort, Zuordnung zu den Arten und Erkennung neuer Warnungen.
 */
public final class AlertRules {
    public static final String STORM = "storm";
    public static final String HAIL = "hail";
    public static final String FOG = "fog";
    public static final String FROST = "frost";
    public static final String ICE = "ice";
    public static final String HEAT = "heat";
    public static final List<String> ALL = Collections.unmodifiableList(
            java.util.Arrays.asList(STORM, HAIL, FOG, FROST, ICE, HEAT));

    private static final String WMS = "https://maps.dwd.de/geoserver/dwd/wms";
    private static final String LAYER = "dwd:Warnungen_Gemeinden";

    /** Eine amtliche Warnung an einem Punkt. Zeiten in ms seit 1970, 0 = unbekannt. */
    public static final class Warning {
        public final String event;
        public final String headline;
        public final String description;
        public final String severity;
        public final long onset;
        public final long expires;

        Warning(String event, String headline, String description, String severity, long onset, long expires) {
            this.event = event;
            this.headline = headline;
            this.description = description;
            this.severity = severity;
            this.onset = onset;
            this.expires = expires;
        }
    }

    private AlertRules() {}

    /** Arten, zu denen eine Warnung gehört (siehe Entwurf). */
    public static Set<String> categories(String event, String severity) {
        Set<String> out = new LinkedHashSet<>();
        String e = event == null ? "" : event.toUpperCase(Locale.ROOT);
        boolean severe = "Severe".equalsIgnoreCase(severity) || "Extreme".equalsIgnoreCase(severity);
        if (severe || e.contains("GEWITTER")) out.add(STORM);
        if (e.contains("HAGEL")) out.add(HAIL);
        if (e.contains("NEBEL")) out.add(FOG);
        if (e.contains("FROST")) out.add(FROST);
        if (e.contains("GLÄTTE") || e.contains("GLATTEIS")) out.add(ICE);
        if (e.contains("HITZE")) out.add(HEAT);
        return out;
    }

    public static boolean wanted(Warning w, Set<String> enabledCategories) {
        for (String c : categories(w.event, w.severity)) {
            if (enabledCategories.contains(c)) return true;
        }
        return false;
    }

    /** Schlüssel gegen doppelte Benachrichtigungen: Ort und Ereignis, nicht die Kennung der Warnung. */
    public static String key(String placeKey, String event) {
        return placeKey + "|" + (event == null ? "" : event.toUpperCase(Locale.ROOT));
    }

    public static Set<String> newKeys(Set<String> previous, Set<String> current) {
        Set<String> out = new HashSet<>(current);
        out.removeAll(previous);
        return out;
    }

    /** GetFeatureInfo für eine winzige Box um den Punkt, Koordinaten auf ca. 1 km gerundet. */
    public static String url(double lat, double lon) {
        double la = Math.round(lat * 100) / 100.0;
        double lo = Math.round(lon * 100) / 100.0;
        String bbox = String.format(Locale.ROOT, "%.3f,%.3f,%.3f,%.3f", lo - 0.001, la - 0.001, lo + 0.001, la + 0.001);
        return WMS + "?service=WMS&version=1.3.0&request=GetFeatureInfo"
                + "&layers=" + enc(LAYER) + "&query_layers=" + enc(LAYER)
                + "&styles=&crs=" + enc("CRS:84") + "&bbox=" + bbox
                + "&width=3&height=3&i=1&j=1"
                + "&info_format=" + enc("application/json") + "&feature_count=20";
    }

    private static String enc(String s) {
        try {
            return java.net.URLEncoder.encode(s, "UTF-8");
        } catch (java.io.UnsupportedEncodingException e) {
            throw new IllegalStateException(e);
        }
    }

    public static List<Warning> parse(String json) throws JSONException {
        // Ohne Feature-Liste ist es keine gültige Antwort (z. B. eine Fehlermeldung): nicht als
        // "keine Warnung" werten, sonst käme eine noch laufende Warnung später erneut.
        JSONArray features = new JSONObject(json).getJSONArray("features");
        List<Warning> out = new ArrayList<>();
        for (int i = 0; i < features.length(); i++) {
            JSONObject f = features.optJSONObject(i);
            JSONObject p = f == null ? null : f.optJSONObject("properties");
            if (p == null) continue;
            String event = str(p, "EVENT");
            String headline = str(p, "HEADLINE");
            if (event == null && headline == null) continue;
            out.add(new Warning(event, headline != null ? headline : event, str(p, "DESCRIPTION"),
                    str(p, "SEVERITY"), time(str(p, "ONSET")), time(str(p, "EXPIRES"))));
        }
        return out;
    }

    private static String str(JSONObject o, String name) {
        if (!o.has(name) || o.isNull(name)) return null;
        String s = o.optString(name, "").trim();
        return s.isEmpty() ? null : s;
    }

    /** ISO-Zeit wie "2026-12-16T22:00:00Z" oder mit Bruchteilen/Offset; 0 wenn unlesbar. */
    static long time(String iso) {
        if (iso == null) return 0;
        String s = iso.replaceFirst("\\.\\d+", "");
        if (s.endsWith("Z")) s = s.substring(0, s.length() - 1) + "+00:00";
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ssXXX", Locale.ROOT);
        f.setTimeZone(TimeZone.getTimeZone("UTC"));
        try {
            return f.parse(s).getTime();
        } catch (ParseException e) {
            return 0;
        }
    }
}
