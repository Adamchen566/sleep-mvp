package com.sleepmvp.app;

import com.getcapacitor.BridgeActivity;
import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.sleepmvp.app.audio.SleepAudioPlugin;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SleepAudioPlugin.class);
        for (Class<? extends com.getcapacitor.Plugin> plugin : Channel.plugins()) registerPlugin(plugin);
        super.onCreate(savedInstanceState);
        // Back first closes an open sheet. With nothing to close the app goes to the background instead of finishing,
        // because finishing unbinds the playback service and the sound would stop.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                if (bridge == null || bridge.getWebView() == null) { moveTaskToBack(true); return; }
                bridge.getWebView().evaluateJavascript("!!(window.__sleepBack&&window.__sleepBack())", handled -> { if (!"true".equals(handled)) moveTaskToBack(true); });
            }
        });
    }
}
