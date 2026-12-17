package de.onlyweather.app.alerts;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

public class AlertRulesTest {
    private static Set<String> set(String... s) {
        return new HashSet<>(Arrays.asList(s));
    }

    @Test
    public void hagelUnwetterIstSturmUndHagel() {
        assertEquals(set("storm", "hail"), AlertRules.categories("UNWETTER mit HAGEL", "Severe"));
    }

    @Test
    public void hitzeInKleinbuchstaben() {
        assertEquals(set("heat"), AlertRules.categories("Starke Hitze", "Moderate"));
    }

    @Test
    public void nebelFrostUndGlaette() {
        assertEquals(set("fog"), AlertRules.categories("NEBEL", "Minor"));
        assertEquals(set("frost"), AlertRules.categories("STRENGER FROST", "Moderate"));
        assertEquals(set("ice"), AlertRules.categories("GLÄTTE", "Minor"));
        assertEquals(set("ice"), AlertRules.categories("Glatteis", "Moderate"));
        assertEquals(set(), AlertRules.categories("STURMBÖEN", "Moderate"));
    }

    @Test
    public void gewitterOhneUnwetterstufe() {
        assertEquals(set("storm"), AlertRules.categories("GEWITTER", "Moderate"));
    }

    @Test
    public void extremeStufeZaehltAlsUnwetter() {
        assertEquals(set("storm"), AlertRules.categories("ORKANBÖEN", "Extreme"));
    }

    @Test
    public void fehlendeFelder() {
        assertEquals(set(), AlertRules.categories(null, null));
    }

    @Test
    public void nurNeueSchluessel() {
        assertEquals(set("c"), AlertRules.newKeys(set("a", "b"), set("b", "c")));
        assertEquals(set(), AlertRules.newKeys(set("a"), set()));
    }

    @Test
    public void gleichesEreignisMitNeuerKennungIstNichtNeu() {
        String key = AlertRules.key("50.12,8.68", "GEWITTER");
        assertEquals(set(), AlertRules.newKeys(set(key), set(AlertRules.key("50.12,8.68", "GEWITTER"))));
    }

    @Test
    public void parseLiestFeatures() throws Exception {
        String json = "{\"type\":\"FeatureCollection\",\"features\":["
                + "{\"properties\":{\"EVENT\":\"FROST\",\"HEADLINE\":\"Amtliche WARNUNG vor FROST\","
                + "\"SEVERITY\":\"Minor\",\"ONSET\":\"2026-12-16T22:00:00Z\",\"EXPIRES\":\"2026-12-17T09:00:00Z\","
                + "\"DESCRIPTION\":\"Es tritt Frost auf.\"}},"
                + "{\"properties\":{\"EVENT\":\"NEBEL\",\"SEVERITY\":\"Minor\"}}]}";
        List<AlertRules.Warning> list = AlertRules.parse(json);
        assertEquals(2, list.size());
        AlertRules.Warning w = list.get(0);
        assertEquals("FROST", w.event);
        assertEquals("Amtliche WARNUNG vor FROST", w.headline);
        assertEquals("Es tritt Frost auf.", w.description);
        assertEquals(1797458400000L, w.onset);
        assertEquals(1797498000000L, w.expires);
        assertEquals("NEBEL", list.get(1).headline);
        assertEquals(0L, list.get(1).onset);
    }

    @Test
    public void parseOhneFeatures() throws Exception {
        assertTrue(AlertRules.parse("{\"features\":[]}").isEmpty());
    }

    @Test(expected = Exception.class)
    public void parseOhneFeatureListeWirft() throws Exception {
        // z. B. eine Fehlermeldung des GeoServers als JSON: darf nicht als "keine Warnung" gelten
        AlertRules.parse("{\"exceptions\":[{\"code\":\"InvalidParameterValue\"}]}");
    }

    @Test(expected = Exception.class)
    public void parseHtmlWirft() throws Exception {
        AlertRules.parse("<html>Fehler</html>");
    }

    @Test
    public void wantedRichtetSichNachHaekchen() throws Exception {
        AlertRules.Warning hagel = AlertRules.parse(
                "{\"features\":[{\"properties\":{\"EVENT\":\"UNWETTER mit HAGEL\",\"SEVERITY\":\"Severe\"}}]}").get(0);
        assertTrue(AlertRules.wanted(hagel, set("hail")));
        assertFalse(AlertRules.wanted(hagel, set("fog")));
        assertFalse(AlertRules.wanted(hagel, Collections.<String>emptySet()));
    }

    @Test
    public void urlRundetKoordinaten() {
        String url = AlertRules.url(50.1234, 8.6789);
        assertTrue(url, url.startsWith("https://maps.dwd.de/geoserver/dwd/wms?"));
        assertTrue(url, url.contains("8.68"));
        assertTrue(url, url.contains("50.12"));
        assertFalse(url, url.contains("50.1234"));
        assertTrue(url, url.contains("request=GetFeatureInfo"));
        assertTrue(url, url.contains("dwd%3AWarnungen_Gemeinden") || url.contains("dwd:Warnungen_Gemeinden"));
        assertTrue(url, url.contains("info_format=application%2Fjson") || url.contains("info_format=application/json"));
    }
}
