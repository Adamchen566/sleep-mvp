import Capacitor
import UIKit

// Plugins inside the app target are not auto-discovered by cap sync, so SleepAudio is registered by hand.
class MainViewController: CAPBridgeViewController {
    override func capacitorDidLoad() { bridge?.registerPluginInstance(SleepAudioPlugin()) }
}
