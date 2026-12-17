package de.onlyweather.app.widget;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Die Web-App meldet hierüber den angezeigten Ort und das gewählte Vorhersagemodell, damit das
 * Widget dasselbe zeigt.
 */
@CapacitorPlugin(name = "Widget")
public class WidgetPlugin extends Plugin {
    @PluginMethod
    public void setPlace(PluginCall call) {
        String name = call.getString("name");
        Double lat = call.getDouble("lat");
        Double lon = call.getDouble("lon");
        // Ältere App-Versionen schicken kein Modell; dann gilt "best_match".
        String model = call.getString("model");
        if (name == null || lat == null || lon == null || lat.isNaN() || lon.isNaN()) {
            call.reject("name, lat und lon sind erforderlich");
            return;
        }
        if (WidgetStore.setPlace(getContext(), name, lat, lon, model)) {
            WeatherWidgetProvider.requestUpdate(getContext(), true);
        }
        call.resolve();
    }
}
