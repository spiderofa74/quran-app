import { NativeAudio } from "@mediagrid/capacitor-native-audio";
window.QuranNativeAudio = NativeAudio;
import("./app.js").catch(error => {
  console.error("Failed to start Quran app", error);
});
