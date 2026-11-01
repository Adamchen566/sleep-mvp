package com.sleepmvp.app;

import com.getcapacitor.BridgeActivity;
import android.os.Bundle;
import com.sleepmvp.app.audio.SleepAudioPlugin;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SleepAudioPlugin.class);
        registerPlugin(AppUpdatePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
