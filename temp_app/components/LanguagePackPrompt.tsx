import React, { useState, useEffect } from 'react';
import { View, Text, Modal, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { isTranslationModelReady, downloadTranslationModels } from '../services/translationService';

interface LanguagePackPromptProps {
  onModelsReady: () => void;
}

export const LanguagePackPrompt: React.FC<LanguagePackPromptProps> = ({ onModelsReady }) => {
  const [isVisible, setIsVisible] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [progressText, setProgressText] = useState('');

  useEffect(() => {
    checkModels();
  }, []);

  const checkModels = async () => {
    const ready = await isTranslationModelReady();
    if (!ready) {
      setIsVisible(true);
    } else {
      onModelsReady();
    }
  };

  const handleDownload = async () => {
    setIsDownloading(true);
    const success = await downloadTranslationModels((lang) => setProgressText(`Downloading ${lang} pack...`));
    setIsDownloading(false);
    if (success) {
      setIsVisible(false);
      onModelsReady();
    } else {
      setProgressText('Failed to download packs. Try again.');
    }
  };

  return (
    <Modal visible={isVisible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.dialog}>
          <Text style={styles.title}>Offline AI Setup</Text>
          <Text style={styles.body}>
            To use the Voice POS offline, we need to download the English and Tagalog language packs (approx. 60 MB).
          </Text>
          
          {isDownloading ? (
            <View style={styles.progressContainer}>
              <ActivityIndicator size="large" color="#5E6AD2" />
              <Text style={styles.progressText}>{progressText || 'Downloading...'}</Text>
            </View>
          ) : (
            <View style={styles.actions}>
              <TouchableOpacity onPress={() => setIsVisible(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelText}>Not Now</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleDownload} style={styles.downloadBtn}>
                <Text style={styles.downloadText}>Download</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dialog: {
    width: '80%',
    backgroundColor: '#1C1C1E',
    borderRadius: 16,
    padding: 24,
  },
  title: {
    color: '#EDEDEF',
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 12,
  },
  body: {
    color: '#8A8F98',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 24,
  },
  progressContainer: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  progressText: {
    color: '#5E6AD2',
    marginTop: 12,
    fontSize: 14,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  cancelText: {
    color: '#8A8F98',
    fontSize: 16,
    fontWeight: '600',
  },
  downloadBtn: {
    backgroundColor: '#5E6AD2',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  downloadText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
