import { Platform } from 'react-native';

let SpeechModule: any = null;

if (Platform.OS !== 'web') {
  try {
    const speech = require('expo-speech-recognition');
    SpeechModule = speech.ExpoSpeechRecognitionModule;
  } catch (e) {
    console.warn('expo-speech-recognition native module not available:', e);
  }
}

// Module-level listener references so they can be cleaned up
// from any call to stopListening / abortListening
let activeResultListener: { remove: () => void } | null = null;
let activeErrorListener: { remove: () => void } | null = null;

/** Cleans up both active listeners, if any. Safe to call multiple times. */
function cleanupListeners() {
  if (activeResultListener) {
    activeResultListener.remove();
    activeResultListener = null;
  }
  if (activeErrorListener) {
    activeErrorListener.remove();
    activeErrorListener = null;
  }
}

export const requestSpeechPermissions = async () => {
  if (Platform.OS === 'web' || !SpeechModule) {
    return false;
  }
  const result = await SpeechModule.requestPermissionsAsync();
  return result.granted;
};

export const startListening = async (
  onResult: (text: string, isFinal: boolean) => void,
  onError: (err: string) => void
) => {
  if (Platform.OS === 'web' || !SpeechModule) {
    onError('Speech recognition is only supported on native mobile devices');
    return;
  }

  const hasPermission = await requestSpeechPermissions();
  if (!hasPermission) {
    onError('Microphone permission denied');
    return;
  }

  try {
    // Always clean up any stale listeners from a previous session before
    // attaching new ones — prevents leak accumulation on rapid taps
    cleanupListeners();

    activeResultListener = SpeechModule.addListener('result', (event: any) => {
      onResult(event.transcript, event.isFinal);
    });

    activeErrorListener = SpeechModule.addListener('error', (event: any) => {
      onError(event.message || 'Speech recognition error');
      // Auto-cleanup on error so the next session starts fresh
      cleanupListeners();
    });

    SpeechModule.start({
      lang: 'fil-PH',
      interimResults: true,
      requiresOnDeviceRecognition: true, // Offline mode
    });
  } catch (error: any) {
    cleanupListeners();
    onError(error.message || 'Failed to start speech recognition');
  }
};

export const stopListening = () => {
  if (Platform.OS === 'web' || !SpeechModule) return;
  SpeechModule.stop();
  // Clean up listeners — this was the original bug where these were missing
  cleanupListeners();
};

export const abortListening = () => {
  if (Platform.OS === 'web' || !SpeechModule) return;
  SpeechModule.abort();
  // Clean up listeners on abort too
  cleanupListeners();
};
