package app.unreel.focus;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(UnreelBlockerPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
