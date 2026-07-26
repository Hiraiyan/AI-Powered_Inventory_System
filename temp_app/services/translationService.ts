import { Platform } from 'react-native';

export const TRANSLATE_LANGUAGES = {
  ENGLISH: 'en',
  TAGALOG: 'tl',
};

let TranslateModule: any = null;

if (Platform.OS !== 'web') {
  try {
    const mlkit = require('ye-expo-mlkit-translate');
    TranslateModule = mlkit.default || mlkit;
  } catch (e) {
    console.warn('ye-expo-mlkit-translate native module not available:', e);
  }
}

export const isTranslationModelReady = async (): Promise<boolean> => {
  if (Platform.OS === 'web' || !TranslateModule) {
    return true;
  }
  try {
    const isEnglishDownloaded = await TranslateModule.isModelDownloaded(TRANSLATE_LANGUAGES.ENGLISH);
    const isTagalogDownloaded = await TranslateModule.isModelDownloaded(TRANSLATE_LANGUAGES.TAGALOG);
    return isEnglishDownloaded && isTagalogDownloaded;
  } catch (error) {
    console.error('Error checking models:', error);
    return false;
  }
};

export const downloadTranslationModels = async (onProgress?: (lang: string) => void): Promise<boolean> => {
  if (Platform.OS === 'web' || !TranslateModule) {
    return true;
  }
  try {
    const isEnglishReady = await TranslateModule.isModelDownloaded(TRANSLATE_LANGUAGES.ENGLISH);
    if (!isEnglishReady) {
      if (onProgress) onProgress('English');
      await TranslateModule.downloadModel(TRANSLATE_LANGUAGES.ENGLISH, { allowsCellularAccess: true });
    }

    const isTagalogReady = await TranslateModule.isModelDownloaded(TRANSLATE_LANGUAGES.TAGALOG);
    if (!isTagalogReady) {
      if (onProgress) onProgress('Tagalog');
      await TranslateModule.downloadModel(TRANSLATE_LANGUAGES.TAGALOG, { allowsCellularAccess: true });
    }

    return true;
  } catch (error) {
    console.error('Error downloading models:', error);
    return false;
  }
};

export const translateToEnglish = async (tagalogText: string): Promise<string> => {
  if (Platform.OS === 'web' || !TranslateModule) {
    return tagalogText;
  }
  try {
    const result = await TranslateModule.translate(
      tagalogText,
      TRANSLATE_LANGUAGES.TAGALOG,
      TRANSLATE_LANGUAGES.ENGLISH
    );
    return result;
  } catch (error) {
    console.error('Error translating text:', error);
    return tagalogText;
  }
};

