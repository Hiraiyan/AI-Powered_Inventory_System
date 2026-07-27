import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  FlatList, KeyboardAvoidingView, Platform, StyleSheet,
  SafeAreaView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Send, Bot, User, Zap, Cpu, Trash2 } from 'lucide-react-native';
import { useChatStore, AiMode, ChatMessage } from '../../store/chatStore';
import { useInventoryStore } from '../../store/inventoryStore';
import { normalizeText, classifyIntent, extractEntities } from '../../services/nluEngine';
import { resolveItem } from '../../services/itemResolver';
import { executeCommand } from '../../services/commandExecutor';
import { translateToEnglish } from '../../services/translationService';

type ActiveMode = AiMode;

const MODE_CONFIG: Record<ActiveMode, { label: string; color: string; icon: React.ReactNode; description: string }> = {
  basic_ai: {
    label: 'Basic AI',
    color: '#5E6AD2',
    icon: <Zap size={13} color="#5E6AD2" />,
    description: 'Fast keyword & voice commands',
  },
  llm: {
    label: 'Advanced LLM',
    color: '#10b981',
    icon: <Cpu size={13} color="#10b981" />,
    description: 'On-device Gemma (coming soon)',
  },
};

export default function AIChatScreen() {
  const insets = useSafeAreaInsets();
  const {
    messages, addMessage, clearMessages,
    aiMode, setAiMode,
    isAiProcessing, setAiProcessing,
  } = useChatStore();
  const { items } = useInventoryStore();

  const [inputText, setInputText] = useState('');
  const flatListRef = useRef<FlatList>(null);

  // Scroll to bottom on new messages
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 80);
    }
  }, [messages.length]);

  const handleSend = async () => {
    const text = inputText.trim();
    if (!text || isAiProcessing) return;
    setInputText('');

    addMessage({ role: 'user', text });

    if (aiMode === 'llm') {
      addMessage({
        role: 'assistant',
        text: '🚧 Gemma LLM integration is coming in Phase 3. Currently running on Basic AI (NLU) mode.',
      });
      return;
    }

    // --- Basic AI Mode: NLU Pipeline ---
    setAiProcessing(true);
    try {
      const englishText = await translateToEnglish(text);
      const normalized = normalizeText(englishText);
      const intent = classifyIntent(normalized);
      const entities = extractEntities(normalized);

      if (entities.length === 0 && intent !== 'CHECKOUT' && intent !== 'QUERY') {
        addMessage({
          role: 'assistant',
          text: "🤔 Couldn't detect any items. Try: \"Add 2 Coke\", \"Remove Pepsi\", or \"Total\".",
        });
        return;
      }

      const resolvedEntities = entities
        .map(ent => ({
          quantity: ent.quantity,
          resolvedItem: resolveItem(ent.itemString, items),
        }))
        .filter(ent => ent.resolvedItem !== null && ent.resolvedItem!.confidence >= 0.5) as any;

      if (resolvedEntities.length === 0 && entities.length > 0) {
        const searched = entities.map(e => `"${e.itemString}"`).join(', ');
        addMessage({
          role: 'assistant',
          text: `❌ Item not found: ${searched}. Check the name and try again.`,
        });
        return;
      }

      const result = executeCommand(intent, resolvedEntities);
      addMessage({
        role: 'assistant',
        text: result.success ? `✅ ${result.message}` : `⚠️ ${result.message}`,
      });
    } catch (e: any) {
      addMessage({ role: 'assistant', text: `❌ Error: ${e.message || 'Something went wrong.'}` });
    } finally {
      setAiProcessing(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Bot size={22} color="#5E6AD2" />
          <View style={{ marginLeft: 10 }}>
            <Text style={styles.headerTitle}>AI Assistant</Text>
            <Text style={styles.headerSubtitle}>
              {MODE_CONFIG[aiMode].description}
            </Text>
          </View>
        </View>
        {messages.length > 0 && (
          <TouchableOpacity onPress={clearMessages} style={styles.clearBtn}>
            <Trash2 size={16} color="#8A8F98" />
          </TouchableOpacity>
        )}
      </View>

      {/* Mode Switcher */}
      <View style={styles.modeSwitcher}>
        {(['basic_ai', 'llm'] as ActiveMode[]).map((mode) => {
          const config = MODE_CONFIG[mode];
          const active = aiMode === mode;
          return (
            <TouchableOpacity
              key={mode}
              onPress={() => setAiMode(mode)}
              style={[
                styles.modeBtn,
                active && {
                  backgroundColor: `${config.color}20`,
                  borderColor: `${config.color}60`,
                },
              ]}
              activeOpacity={0.7}
            >
              {config.icon}
              <Text style={[styles.modeBtnText, active && { color: config.color }]}>
                {config.label}
              </Text>
              {mode === 'llm' && (
                <View style={styles.comingSoonBadge}>
                  <Text style={styles.comingSoonText}>Soon</Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Messages */}
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={item => item.id}
        contentContainerStyle={[
          styles.messageList,
          messages.length === 0 && styles.messageListEmpty,
        ]}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Bot size={48} color="#1E1E28" />
            <Text style={styles.emptyTitle}>Start a conversation</Text>
            <Text style={styles.emptySubtitle}>
              Try: "Add 2 Coke and 1 Pepsi" or "What's the total?"
            </Text>
            <View style={styles.exampleChips}>
              {['Add 2 Coke', 'Remove Pepsi', 'Checkout', 'Total'].map(ex => (
                <TouchableOpacity
                  key={ex}
                  onPress={() => setInputText(ex)}
                  style={styles.exampleChip}
                >
                  <Text style={styles.exampleChipText}>{ex}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        }
        renderItem={({ item }: { item: ChatMessage }) => (
          <View
            style={[
              styles.bubbleRow,
              item.role === 'user' ? styles.bubbleRowUser : styles.bubbleRowAssistant,
            ]}
          >
            {item.role === 'assistant' && (
              <View style={styles.avatarBadge}>
                <Bot size={13} color="#5E6AD2" />
              </View>
            )}
            <View
              style={[
                styles.bubble,
                item.role === 'user' ? styles.bubbleUser : styles.bubbleAssistant,
              ]}
            >
              <Text
                style={[
                  styles.bubbleText,
                  item.role === 'user' ? styles.bubbleTextUser : styles.bubbleTextAssistant,
                ]}
              >
                {item.text}
              </Text>
              <Text style={styles.bubbleTime}>
                {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>
            {item.role === 'user' && (
              <View style={styles.avatarBadge}>
                <User size={13} color="#8A8F98" />
              </View>
            )}
          </View>
        )}
      />

      {/* Input bar */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={insets.bottom + 60}
      >
        <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, 16) + 75 }]}>
          {isAiProcessing && (
            <View style={styles.processingBar}>
              <Text style={styles.processingText}>Thinking...</Text>
            </View>
          )}
          <View style={styles.inputRow}>
            <TextInput
              nativeID="ai-chat-input"
              value={inputText}
              onChangeText={setInputText}
              placeholder={aiMode === 'llm' ? 'LLM coming soon — switch to Basic AI' : 'Type a command or question...'}
              placeholderTextColor="#3A3A48"
              style={styles.textInput}
              editable={aiMode !== 'llm' && !isAiProcessing}
              onSubmitEditing={handleSend}
              blurOnSubmit={false}
              returnKeyType="send"
              multiline={false}
            />
            <TouchableOpacity
              onPress={handleSend}
              disabled={!inputText.trim() || isAiProcessing || aiMode === 'llm'}
              activeOpacity={0.8}
              style={[
                styles.sendBtn,
                (!inputText.trim() || isAiProcessing || aiMode === 'llm') && { opacity: 0.35 },
              ]}
            >
              <Send size={17} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050506',
  },
  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitle: {
    color: '#EDEDEF',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    color: '#8A8F98',
    fontSize: 11,
    marginTop: 1,
  },
  clearBtn: {
    padding: 8,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 10,
  },
  // Mode switcher
  modeSwitcher: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.04)',
  },
  modeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  modeBtnText: {
    color: '#8A8F98',
    fontSize: 12,
    fontWeight: '700',
  },
  comingSoonBadge: {
    backgroundColor: 'rgba(16,185,129,0.15)',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  comingSoonText: {
    color: '#10b981',
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  // Messages
  messageList: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
  },
  messageListEmpty: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    color: '#3A3A48',
    fontSize: 16,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 6,
  },
  emptySubtitle: {
    color: '#2A2A38',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  exampleChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 20,
  },
  exampleChip: {
    backgroundColor: 'rgba(94,106,210,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(94,106,210,0.2)',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  exampleChipText: {
    color: '#5E6AD2',
    fontSize: 12,
    fontWeight: '600',
  },
  // Bubbles
  bubbleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 12,
    gap: 8,
  },
  bubbleRowUser: {
    flexDirection: 'row-reverse',
  },
  bubbleRowAssistant: {
    flexDirection: 'row',
  },
  avatarBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  bubble: {
    maxWidth: '78%',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 8,
  },
  bubbleUser: {
    backgroundColor: '#5E6AD2',
    borderBottomRightRadius: 4,
  },
  bubbleAssistant: {
    backgroundColor: '#0E0E12',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    borderBottomLeftRadius: 4,
  },
  bubbleText: {
    fontSize: 14,
    lineHeight: 20,
  },
  bubbleTextUser: {
    color: '#fff',
    fontWeight: '500',
  },
  bubbleTextAssistant: {
    color: '#EDEDEF',
  },
  bubbleTime: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 10,
    marginTop: 4,
    textAlign: 'right',
  },
  // Input bar
  inputBar: {
    backgroundColor: '#050506',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.05)',
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  processingBar: {
    alignItems: 'center',
    paddingBottom: 8,
  },
  processingText: {
    color: '#5E6AD2',
    fontSize: 12,
    fontStyle: 'italic',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  textInput: {
    flex: 1,
    backgroundColor: '#0E0E12',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingVertical: 12,
    color: '#EDEDEF',
    fontSize: 14,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#5E6AD2',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#5E6AD2',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
  },
});
