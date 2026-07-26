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

export const requestSpeechPermissions = async () => {
  if (Platform.OS === 'web' || !SpeechModule) {
    return false;
  }
  const result = await SpeechModule.requestPermissionsAsync();
  return result.granted;
};

export const startListening = async (onResult: (text: string, isFinal: boolean) => void, onError: (err: string) => void) => {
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
    const resultListener = SpeechModule.addListener('result', (event: any) => {
      onResult(event.transcript, event.isFinal);
    });

    const errorListener = SpeechModule.addListener('error', (event: any) => {
      onError(event.message || 'Speech recognition error');
    });

    SpeechModule.start({
      lang: 'fil-PH',
      interimResults: true,
      requiresOnDeviceRecognition: true, // Offline mode
    });
  } catch (error: any) {
    onError(error.message || 'Failed to start speech recognition');
  }
};

export const stopListening = () => {
  if (Platform.OS === 'web' || !SpeechModule) return;
  SpeechModule.stop();
};

export const abortListening = () => {
  if (Platform.OS === 'web' || !SpeechModule) return;
  SpeechModule.abort();
};

