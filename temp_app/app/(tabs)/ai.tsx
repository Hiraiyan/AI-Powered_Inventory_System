import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  FlatList, KeyboardAvoidingView, Platform, StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Send, Bot, User, Zap, Cpu, Trash2 } from 'lucide-react-native';
import { useChatStore, AiMode, ChatMessage } from '../../store/chatStore';
import { useInventoryStore } from '../../store/inventoryStore';
import { useCartStore } from '../../store/cartStore';
import { normalizeText, parseCommands } from '../../services/nluEngine';
import { resolveItems, ResolvedItem } from '../../services/itemResolver';
import { executeCommand } from '../../services/commandExecutor';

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

const SLASH_COMMANDS = [
  { command: '/add', description: 'Add item to cart', example: 'add 2 coke' },
  { command: '/remove', description: 'Remove item from cart', example: 'remove 1 pepsi' },
  { command: '/change', description: 'Change item quantity', example: 'gawing 5 coke' },
  { command: '/swap', description: 'Swap cart item', example: 'swap pepsi to coke' },
  { command: '/clear', description: 'Clear entire cart', example: 'clear cart' },
  { command: '/checkout', description: 'Proceed to checkout', example: 'checkout' },
  { command: '/price', description: 'Check item price', example: 'magkano coke' },
  { command: '/total', description: 'Get cart total', example: 'total' },
  { command: '/stock', description: 'Check item stock', example: 'stock of pepsi' },
  { command: '/lowstock', description: 'Show low stock items', example: 'low stock' },
  { command: '/search', description: 'Search by category', example: 'ano mga kape' },
  { command: '/compare', description: 'Compare prices', example: 'compare pepsi or coke' },
  { command: '/sales', description: 'View sales data', example: 'benta ngayon' },
  { command: '/bestseller', description: 'Show best sellers', example: 'best seller' },
  { command: '/lastsale', description: 'Last transaction', example: 'last sale' },
  { command: '/undo', description: 'Undo last cart action', example: 'undo' },
];

export default function AIChatScreen() {
  const insets = useSafeAreaInsets();
  const {
    messages, addMessage, clearMessages,
    aiMode, setAiMode,
    isAiProcessing, setAiProcessing,
    getPendingContext, setPendingContext, clearPendingContext,
  } = useChatStore();
  const cartStore = useCartStore();
  const inventoryStore = useInventoryStore();

  const [inputText, setInputText] = useState('');
  const flatListRef = useRef<FlatList>(null);

  const showSlashOverlay = inputText.startsWith('/');
  const slashQuery = showSlashOverlay ? inputText.slice(1).toLowerCase().trim() : '';
  const filteredSlashCommands = showSlashOverlay
    ? SLASH_COMMANDS.filter((cmd) => {
        if (!slashQuery) return true;
        const commandName = cmd.command.toLowerCase();
        const commandWithoutSlash = commandName.startsWith('/') ? commandName.slice(1) : commandName;
        const exampleText = cmd.example.toLowerCase();
        const descText = cmd.description ? cmd.description.toLowerCase() : '';
        return (
          commandName.includes(slashQuery) ||
          commandWithoutSlash.includes(slashQuery) ||
          exampleText.includes(slashQuery) ||
          descText.includes(slashQuery)
        );
      })
    : [];

  useEffect(() => {
    inventoryStore.loadItems();
  }, []);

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

    setAiProcessing(true);
    try {
      const cleanText = text.startsWith('/') ? text.slice(1).trimStart() : text;

      // 1. Check pendingContext FIRST (active disambiguation follow-ups)
      const pending = getPendingContext();
      if (pending !== null) {
        const candidates = pending.candidates;
        const matchedCandidates = resolveItems(cleanText, candidates.map(c => c.item), 1);

        if (matchedCandidates.length > 0) {
          const result = await executeCommand(
            pending.originalCommand,
            matchedCandidates,
            cartStore,
            inventoryStore
          );
          addMessage({
            role: 'assistant',
            text: result.success ? `✅ ${result.message}` : `⚠️ ${result.message}`,
          });
          clearPendingContext();
        } else {
          addMessage({
            role: 'assistant',
            text: `I couldn't match "${cleanText}" to any of the options. Please try again or type the full product name.`,
          });
        }
        return;
      }

      // 2. Pass raw user text directly to normalizeText (no translateToEnglish)
      const { text: normalized, protectedPhrases } = normalizeText(cleanText);

      // 3. Run parseCommands(normalized)
      const commands = parseCommands(normalized);

      if (commands.length === 0) {
        addMessage({
          role: 'assistant',
          text: "I didn't catch that. Type / to see available commands.",
        });
        return;
      }

      // 4. Loop over ParsedCommand[]
      const responses: string[] = [];

      for (const command of commands) {
        // Restore protected phrases in command.itemString
        let itemString = command.itemString;
        if (itemString) {
          for (const [placeholder, original] of protectedPhrases) {
            itemString = itemString.replace(placeholder, original);
          }
          command.itemString = itemString;
        }

        // Resolve items via resolveItems
        let resolvedItems: ResolvedItem[] = [];
        if (command.itemString && command.itemString.trim()) {
          resolvedItems = resolveItems(command.itemString, inventoryStore.items);
        }

        // Execute command
        const result = await executeCommand(
          command,
          resolvedItems,
          cartStore,
          inventoryStore
        );

        // If result.requiresDisambiguation
        if (result.requiresDisambiguation && result.disambiguationCandidates) {
          setPendingContext({
            type: 'DISAMBIGUATE',
            originalCommand: command,
            candidates: result.disambiguationCandidates,
            timestamp: Date.now(),
          });

          const options = result.disambiguationCandidates
            .map((c, i) => `${i + 1}. ${c.item.name}`)
            .join('\n');

          addMessage({
            role: 'assistant',
            text: `Which one did you mean?\n${options}`,
          });

          // Halt further command execution
          return;
        }

        const formattedMsg = result.success ? `✅ ${result.message}` : `⚠️ ${result.message}`;
        responses.push(formattedMsg);
      }

      // Aggregate responses and output assistant message to chat
      if (responses.length > 0) {
        addMessage({
          role: 'assistant',
          text: responses.join('\n'),
        });
      }
    } catch (error: any) {
      addMessage({
        role: 'assistant',
        text: `❌ Error: ${error?.message || 'Something went wrong.'}`,
      });
      console.error('NLU Pipeline Error:', error);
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
          {showSlashOverlay && filteredSlashCommands.length > 0 && (
            <View style={styles.slashOverlay}>
              <FlatList
                data={filteredSlashCommands}
                keyExtractor={(item) => item.command}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={true}
                nestedScrollEnabled={true}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.slashItem}
                    onPress={() => setInputText(item.example)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.slashItemHeader}>
                      <Text style={styles.slashCmdText}>{item.command}</Text>
                      <Text style={styles.slashDescText}>{item.description}</Text>
                    </View>
                    <Text style={styles.slashExampleText}>{item.example}</Text>
                  </TouchableOpacity>
                )}
              />
            </View>
          )}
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
  slashOverlay: {
    position: 'absolute',
    bottom: '100%',
    left: 16,
    right: 16,
    marginBottom: 8,
    backgroundColor: '#0E0E12',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    borderRadius: 14,
    maxHeight: 220,
    zIndex: 1000,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    overflow: 'hidden',
  },
  slashItem: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  slashItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  slashCmdText: {
    color: '#5E6AD2',
    fontWeight: '700',
    fontSize: 14,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  slashDescText: {
    color: '#8A8F98',
    fontSize: 12,
  },
  slashExampleText: {
    color: '#5E6AD2',
    fontStyle: 'italic',
    fontSize: 11,
    opacity: 0.7,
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

