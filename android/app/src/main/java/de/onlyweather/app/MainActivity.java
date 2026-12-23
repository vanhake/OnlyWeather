package de.onlyweather.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

import de.onlyweather.app.alerts.AlertPlugin;
import de.onlyweather.app.widget.WeatherWidgetProvider;
import de.onlyweather.app.widget.WidgetPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Eigene Plugins vor super.onCreate() registrieren, damit die Bridge sie kennt.
        registerPlugin(WidgetPlugin.class);
        registerPlugin(AlertPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public void onStart() {
        super.onStart();
        // Beim Öffnen der App auch das Widget auffrischen, falls seine Daten veraltet sind.
        WeatherWidgetProvider.requestUpdate(this, false);
    }
}
