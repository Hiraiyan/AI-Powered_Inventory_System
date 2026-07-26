import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, Easing, StyleSheet } from 'react-native';

interface VoiceFeedbackProps {
  status: 'idle' | 'listening' | 'processing' | 'result';
  resultText?: string;
}

export const VoiceFeedback: React.FC<VoiceFeedbackProps> = ({ status, resultText }) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (status === 'listening') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.3,
            duration: 800,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          })
        ])
      ).start();
    } else {
      pulseAnim.stopAnimation();
      pulseAnim.setValue(1);
    }
  }, [status, pulseAnim]);

  if (status === 'idle') return null;

  return (
    <View style={styles.container}>
      {status === 'listening' && (
        <Animated.View style={[styles.pulseRing, { transform: [{ scale: pulseAnim }] }]} />
      )}
      {status === 'processing' && (
        <Text style={styles.processingText}>Processing...</Text>
      )}
      {status === 'result' && resultText && (
        <View style={styles.resultToast}>
          <Text style={styles.resultText}>{resultText}</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 60,
    right: 70, // Next to the mic button
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  pulseRing: {
    position: 'absolute',
    top: -24,
    right: -24,
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: 'rgba(94,106,210,0.6)',
    backgroundColor: 'rgba(94,106,210,0.2)',
  },
  processingText: {
    color: '#5E6AD2',
    fontSize: 12,
    fontWeight: '600',
    backgroundColor: 'rgba(94,106,210,0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  resultToast: {
    backgroundColor: '#333',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginTop: 4,
  },
  resultText: {
    color: '#fff',
    fontSize: 12,
  }
});
