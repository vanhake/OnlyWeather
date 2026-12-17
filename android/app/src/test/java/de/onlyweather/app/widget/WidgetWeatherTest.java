package de.onlyweather.app.widget;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class WidgetWeatherTest {
    @Test
    public void gewaehltesModellLandetInDerAbfrage() {
        String url = WidgetWeather.url(52.521, 13.409, "dwd_icon_seamless");
        assertTrue(url, url.contains("&models=dwd_icon_seamless&"));
        assertTrue(url, url.contains("latitude=52.52&longitude=13.41"));
    }

    @Test
    public void ohneModellGiltBestMatch() {
        assertEquals("best_match", WidgetWeather.safeModel(null));
        assertTrue(WidgetWeather.url(52.52, 13.41, null).contains("&models=best_match&"));
    }

    @Test
    public void unsinnigeModellwerteWerdenZuBestMatch() {
        assertEquals("best_match", WidgetWeather.safeModel(""));
        assertEquals("best_match", WidgetWeather.safeModel("icon&forecast_days=16"));
        assertEquals("best_match", WidgetWeather.safeModel("ICON"));
        assertEquals("ecmwf_ifs", WidgetWeather.safeModel("ecmwf_ifs"));
    }
}
