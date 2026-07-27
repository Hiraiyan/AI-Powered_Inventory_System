import React, { useState, useMemo, useEffect } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity,
  Alert, BackHandler,
} from 'react-native';
import { Search } from 'lucide-react-native';
import { useInventoryStore } from '../../store/inventoryStore';
import { useCartStore } from '../../store/cartStore';
import { CartBar } from '../../components/CartBar';
import { CartItemsList } from '../../components/CartItemsList';
import { CheckoutModal } from '../../components/CheckoutModal';
import { Mic, Loader2 } from 'lucide-react-native';
import { VoiceFeedback } from '../../components/VoiceFeedback';
import { LanguagePackPrompt } from '../../components/LanguagePackPrompt';
import { startListening, stopListening, requestSpeechPermissions } from '../../services/speechService';
import { translateToEnglish } from '../../services/translationService';
import { normalizeText, classifyIntent, extractEntities } from '../../services/nluEngine';
import { resolveItem } from '../../services/itemResolver';
import { executeCommand } from '../../services/commandExecutor';

export default function POSScreen() {
  const { items, loadItems } = useInventoryStore();
  const cart = useCartStore(s => s.cart);                  // ← reactive: triggers re-render on every cart change
  const addToCart = useCartStore(s => s.addToCart);
  const reduceFromCart = useCartStore(s => s.reduceFromCart);
  const getItemCount = useCartStore(s => s.getItemCount);
  const { showToast } = useInventoryStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [isCartListVisible, setCartListVisible] = useState(false);
  const [isCheckoutVisible, setCheckoutVisible] = useState(false);
  
  // AI Voice State
  const [aiStatus, setAiStatus] = useState<'idle' | 'listening' | 'processing' | 'result'>('idle');
  const [aiResultText, setAiResultText] = useState('');
  const [isAiReady, setIsAiReady] = useState(false);

  useEffect(() => {
    loadItems();
  }, []);

  // Block back navigation with active cart
  useEffect(() => {
    const handler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (getItemCount() > 0) {
        Alert.alert(
          'Discard Cart?',
          'You have items in your cart. Do you want to discard this transaction?',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Discard', style: 'destructive', onPress: () => useCartStore.getState().clearCart() },
          ]
        );
        return true; // prevent default back
      }
      return false;
    });
    return () => handler.remove();
  }, [getItemCount]);

  const categories = useMemo(() => {
    return ['All', ...Array.from(new Set(items.map(i => i.category)))];
  }, [items]);

  const filteredItems = useMemo(() => {
    let result = items;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(i => i.name.toLowerCase().includes(q));
    }
    if (activeCategory !== 'All') {
      result = result.filter(i => i.category === activeCategory);
    }
    return result;
  }, [items, searchQuery, activeCategory]);

  const handleAddToCart = (item: any) => {
    if (item.quantity <= 0) {
      showToast('Out of stock. Please restock first.', 'error');
      return;
    }
    const success = addToCart({
      item_id: item.item_id,
      name: item.name,
      retail_price: item.retail_price,
      cost_price: item.cost_price,
      stock_available: item.quantity,
      unit_type: item.unit_type,
      category: item.category,
    });
    if (!success) {
      showToast(`Only ${item.quantity} ${item.unit_type} available.`, 'error');
    }
  };

  const renderItem = ({ item }: { item: any }) => {
    // Derive cart state from the reactive `cart` array — not from getCartItem() getter
    const cartItem = cart.find(c => c.item_id === item.item_id);
    const qty = cartItem?.qty ?? 0;
    const isOutOfStock = item.quantity <= 0;
    const isInCart = qty > 0;

    return (
      <TouchableOpacity
        onPress={() => !isOutOfStock && handleAddToCart(item)}
        activeOpacity={isOutOfStock ? 1 : 0.75}
        style={{
          flex: 1, margin: 6,
          backgroundColor: '#0E0E12',
          borderRadius: 18,
          padding: 14,
          borderWidth: 1.5,
          borderColor: isInCart
            ? 'rgba(94,106,210,0.6)'
            : isOutOfStock
              ? 'rgba(255,255,255,0.04)'
              : 'rgba(255,255,255,0.07)',
          opacity: isOutOfStock ? 0.38 : 1,
          shadowColor: isInCart ? '#5E6AD2' : 'transparent',
          shadowOffset: { width: 0, height: 0 },
          shadowOpacity: isInCart ? 0.3 : 0,
          shadowRadius: 10,
        }}
      >
        {/* Icon / placeholder */}
        <View style={{
          width: 42, height: 42, borderRadius: 12,
          backgroundColor: isInCart ? 'rgba(94,106,210,0.15)' : 'rgba(255,255,255,0.06)',
          justifyContent: 'center', alignItems: 'center', marginBottom: 10,
        }}>
          <Text style={{ fontSize: 20 }}>🛒</Text>
        </View>

        <Text style={{ color: '#EDEDEF', fontWeight: '700', fontSize: 13, marginBottom: 4 }} numberOfLines={2}>
          {item.name}
        </Text>
        <Text style={{ color: '#5E6AD2', fontWeight: '800', fontSize: 16, marginBottom: 4 }}>
          ₱{item.retail_price.toFixed(2)}
        </Text>
        <Text style={{ color: isOutOfStock ? '#f43f5e' : '#8A8F98', fontSize: 11 }}>
          {isOutOfStock ? 'Out of stock' : `Stock: ${item.quantity}`}
        </Text>

        {/* Smart Stepper — visible only when in cart */}
        {isInCart && (
          <View style={{
            flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
            marginTop: 10,
            backgroundColor: 'rgba(94,106,210,0.1)',
            borderRadius: 10, padding: 4,
            borderWidth: 1, borderColor: 'rgba(94,106,210,0.25)',
          }}>
            <TouchableOpacity
              onPress={() => reduceFromCart(item.item_id)}
              style={{
                width: 28, height: 28, borderRadius: 8,
                backgroundColor: 'rgba(255,255,255,0.08)',
                alignItems: 'center', justifyContent: 'center',
              }}
            >
              <Text style={{ color: '#EDEDEF', fontSize: 18, lineHeight: 22 }}>−</Text>
            </TouchableOpacity>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15, minWidth: 24, textAlign: 'center' }}>
              {qty}
            </Text>
            <TouchableOpacity
              onPress={() => handleAddToCart(item)}
              style={{
                width: 28, height: 28, borderRadius: 8,
                backgroundColor: '#5E6AD2',
                alignItems: 'center', justifyContent: 'center',
              }}
            >
              <Text style={{ color: '#fff', fontSize: 18, lineHeight: 22 }}>+</Text>
            </TouchableOpacity>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const handleVoiceCommand = async () => {
    if (aiStatus === 'listening') {
      stopListening();
      setAiStatus('idle');
      return;
    }
    
    setAiStatus('listening');
    
    await startListening(
      async (text, isFinal) => {
        if (!isFinal) return; // Wait for final transcript
        
        setAiStatus('processing');
        
        try {
          // Pipeline
          const englishText = await translateToEnglish(text);
          const normalized = normalizeText(englishText);
          const intent = classifyIntent(normalized);
          const entities = extractEntities(normalized);
          
          if (entities.length === 0 && intent !== 'CHECKOUT' && intent !== 'QUERY') {
             setAiStatus('result');
             setAiResultText('Could not detect any items');
             setTimeout(() => setAiStatus('idle'), 2500);
             return;
          }
          
          const resolvedEntities = entities.map(ent => ({
            quantity: ent.quantity,
            resolvedItem: resolveItem(ent.itemString, useInventoryStore.getState().items)
          })).filter(ent => ent.resolvedItem !== null && ent.resolvedItem.confidence >= 0.5) as any;
          
          if (resolvedEntities.length === 0 && entities.length > 0) {
             setAiStatus('result');
             setAiResultText('Item not found in inventory');
             setTimeout(() => setAiStatus('idle'), 2500);
             return;
          }
          
          const result = executeCommand(intent, resolvedEntities, () => setCheckoutVisible(true));
          setAiResultText(result.message);
          setAiStatus('result');
          setTimeout(() => setAiStatus('idle'), 2500);
          
        } catch (e) {
          console.error(e);
          setAiStatus('result');
          setAiResultText('Error processing command');
          setTimeout(() => setAiStatus('idle'), 2500);
        }
      },
      (err) => {
        setAiStatus('result');
        setAiResultText(err);
        setTimeout(() => setAiStatus('idle'), 2500);
      }
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#050506' }}>
      {!isAiReady && <LanguagePackPrompt onModelsReady={() => setIsAiReady(true)} />}

      {/* Sticky Header */}
      <View style={{ paddingHorizontal: 16, paddingTop: 56, paddingBottom: 12, backgroundColor: '#050506', zIndex: 5 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <Text style={{ color: '#EDEDEF', fontSize: 28, fontWeight: '700', letterSpacing: -0.5 }}>
            Point of Sale
          </Text>
          <VoiceFeedback status={aiStatus} resultText={aiResultText} />
          <TouchableOpacity 
            onPress={handleVoiceCommand}
            disabled={!isAiReady || aiStatus === 'processing' || aiStatus === 'result'}
            style={{
              width: 44, height: 44, borderRadius: 22,
              backgroundColor: aiStatus === 'listening' ? '#f43f5e' : '#5E6AD2',
              justifyContent: 'center', alignItems: 'center',
              opacity: isAiReady ? 1 : 0.5,
              zIndex: 20
            }}
          >
            {aiStatus === 'processing' ? (
              <Loader2 size={22} color="#fff" /> // Note: Loader2 needs to be animated, but static icon is fine for now
            ) : (
              <Mic size={22} color="#fff" />
            )}
          </TouchableOpacity>
        </View>

        {/* Search */}
        <View style={{
          flexDirection: 'row', alignItems: 'center',
          backgroundColor: '#0E0E12',
          borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
          borderRadius: 50, paddingHorizontal: 16, paddingVertical: 11,
          marginBottom: 12,
        }}>
          <Search size={18} color="#8A8F98" />
          <TextInput
            nativeID="pos-search-product-input"
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search products..."
            placeholderTextColor="#3A3A48"
            style={{ color: '#EDEDEF', flex: 1, marginLeft: 10, fontSize: 14 }}
          />
        </View>

        {/* Category pills */}
        <FlatList
          horizontal
          data={categories}
          keyExtractor={c => c}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingRight: 8 }}
          renderItem={({ item: cat }) => (
            <TouchableOpacity
              onPress={() => setActiveCategory(cat)}
              style={{
                paddingHorizontal: 16, paddingVertical: 8,
                borderRadius: 50,
                backgroundColor: activeCategory === cat ? '#5E6AD2' : 'rgba(255,255,255,0.06)',
                borderWidth: 1,
                borderColor: activeCategory === cat ? '#5E6AD2' : 'rgba(255,255,255,0.09)',
              }}
            >
              <Text style={{
                color: activeCategory === cat ? '#fff' : '#8A8F98',
                fontWeight: activeCategory === cat ? '700' : '500',
                fontSize: 13,
              }}>
                {cat}
              </Text>
            </TouchableOpacity>
          )}
        />
      </View>

      {/* Product Grid — extraData={cart} ensures cells re-render when cart changes */}
      <FlatList
        data={filteredItems}
        renderItem={renderItem}
        keyExtractor={item => item.item_id.toString()}
        numColumns={2}
        extraData={cart}
        contentContainerStyle={{ padding: 10, paddingBottom: 160 }}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews
        ListEmptyComponent={
          <View style={{ alignItems: 'center', paddingTop: 80 }}>
            <Text style={{ color: '#8A8F98', fontSize: 14 }}>No items found.</Text>
          </View>
        }
      />

      {/* Floating Cart Bar — hidden when cart review sheet is open */}
      <CartBar
        onViewCart={() => setCartListVisible(true)}
        onCheckout={() => setCheckoutVisible(true)}
        hidden={isCartListVisible}
      />

      {/* Modals */}
      <CartItemsList
        visible={isCartListVisible}
        onClose={() => setCartListVisible(false)}
        onCheckout={() => setCheckoutVisible(true)}
      />
      <CheckoutModal
        visible={isCheckoutVisible}
        onClose={() => setCheckoutVisible(false)}
      />
    </View>
  );
}
