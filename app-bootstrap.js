import { AudioPlayer } from "@mediagrid/capacitor-native-audio";
import { Filesystem, Directory } from "@capacitor/filesystem";
window.QuranNativeAudio = AudioPlayer;
window.QuranFileSystem = { Filesystem, Directory };
import("./app.js").catch(error => {
  console.error("Failed to start Quran app", error);
});
