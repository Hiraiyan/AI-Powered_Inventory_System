import React, { useEffect, useState } from 'react';
import {
  View, Text, TouchableOpacity, FlatList,
  Pressable, StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { X, Trash2, Plus, Minus, RotateCcw } from 'lucide-react-native';
import { useCartStore } from '../store/cartStore';

interface CartItemsListProps {
  visible: boolean;
  onClose: () => void;
  onCheckout: () => void;
}

// Animation constants — kept short for a snappy POS feel
const ANIMATION_DURATION = 100; // ms — no-bounce linear

export const CartItemsList = ({ visible, onClose, onCheckout }: CartItemsListProps) => {
  const insets = useSafeAreaInsets();
  const cart = useCartStore(s => s.cart);
  const addToCart = useCartStore(s => s.addToCart);
  const reduceFromCart = useCartStore(s => s.reduceFromCart);
  const removeFromCart = useCartStore(s => s.removeFromCart);
  const clearCart = useCartStore(s => s.clearCart);

  const [isRendered, setIsRendered] = useState(visible);
  const translateY = useSharedValue(600);
  const backdropOpacity = useSharedValue(0);

  // Animate in/out when `visible` changes
  useEffect(() => {
    if (visible) {
      setIsRendered(true);
      backdropOpacity.value = withTiming(1, { duration: ANIMATION_DURATION });
      translateY.value = withTiming(0, {
        duration: ANIMATION_DURATION,
        easing: Easing.out(Easing.linear),
      });
    } else {
      backdropOpacity.value = withTiming(0, { duration: ANIMATION_DURATION });
      translateY.value = withTiming(600, {
        duration: ANIMATION_DURATION,
        easing: Easing.in(Easing.linear),
      });
      const timer = setTimeout(() => setIsRendered(false), ANIMATION_DURATION);
      return () => clearTimeout(timer);
    }
  }, [visible]);

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  // Compute total locally to ensure qty * price accuracy
  const total = cart.reduce((sum, item) => sum + item.retail_price * item.qty, 0);

  if (!isRendered) return null;

  return (
    <View style={StyleSheet.absoluteFillObject} pointerEvents={visible ? 'auto' : 'none'}>
      {/* Backdrop — tap to close */}
      <Pressable onPress={onClose} style={StyleSheet.absoluteFillObject}>
        <Animated.View
          style={[
            StyleSheet.absoluteFillObject,
            { backgroundColor: 'rgba(0,0,0,0.6)' },
            backdropStyle,
          ]}
        />
      </Pressable>

      {/* Sheet — positioned above the tab bar (60px) + device home indicator */}
      <Animated.View
        style={[
          {
            position: 'absolute',
            // Sit above the absolute tab bar (60px) + any device home indicator
            bottom: 60 + insets.bottom,
            left: 0,
            right: 0,
            backgroundColor: '#0E0E12',
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            borderTopWidth: 1,
            borderColor: 'rgba(255,255,255,0.07)',
            maxHeight: '70%',
            paddingBottom: 16,
          },
          sheetStyle,
        ]}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Cart Review</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {cart.length > 0 && (
              <TouchableOpacity onPress={clearCart} style={styles.resetBtn}>
                <RotateCcw size={13} color="#f43f5e" />
                <Text style={styles.resetBtnText}>Reset</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color="#8A8F98" />
            </TouchableOpacity>
          </View>
        </View>

        <FlatList
          data={cart}
          keyExtractor={item => item.item_id.toString()}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8 }}
          renderItem={({ item }) => {
            const itemTotal = item.retail_price * item.qty;
            return (
              <View style={styles.cartRow}>
                {/* Left column — name + price breakdown */}
                <View style={styles.cartRowLeft}>
                  <Text style={styles.itemName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.itemMeta}>
                    ₱{item.retail_price.toFixed(2)} × {item.qty} {item.unit_type}
                  </Text>
                </View>

                {/* Center/Right — total price */}
                <Text style={styles.itemTotal}>
                  ₱{itemTotal.toFixed(2)}
                </Text>

                {/* Far right — stepper + trash */}
                <View style={styles.stepperGroup}>
                  <TouchableOpacity
                    onPress={() => reduceFromCart(item.item_id)}
                    style={styles.stepperBtn}
                  >
                    <Minus size={13} color="#EDEDEF" />
                  </TouchableOpacity>
                  <Text style={styles.stepperQty}>{item.qty}</Text>
                  <TouchableOpacity
                    onPress={() => addToCart({ ...item })}
                    style={[styles.stepperBtn, styles.stepperBtnPlus]}
                  >
                    <Plus size={13} color="#5E6AD2" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => removeFromCart(item.item_id)}
                    style={styles.trashBtn}
                  >
                    <Trash2 size={15} color="#f43f5e" />
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={{ alignItems: 'center', paddingVertical: 40 }}>
              <Text style={{ color: '#8A8F98' }}>Cart is empty</Text>
            </View>
          }
        />

        {/* Footer */}
        {cart.length > 0 && (
          <View style={{ paddingHorizontal: 20, paddingTop: 16 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 }}>
              <Text style={styles.totalLabel}>Total Due</Text>
              <Text style={styles.totalAmount}>₱{total.toFixed(2)}</Text>
            </View>
            <TouchableOpacity
              onPress={() => { onClose(); onCheckout(); }}
              style={styles.checkoutBtn}
            >
              <Text style={styles.checkoutBtnText}>Proceed to Checkout</Text>
            </TouchableOpacity>
          </View>
        )}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  headerTitle: {
    color: '#EDEDEF',
    fontSize: 18,
    fontWeight: '700',
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: 'rgba(244,63,94,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(244,63,94,0.3)',
    borderRadius: 10,
    gap: 4,
  },
  resetBtnText: {
    color: '#f43f5e',
    fontSize: 11,
    fontWeight: '700',
  },
  closeBtn: {
    padding: 6,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 20,
  },
  // Cart item row
  cartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
    gap: 8,
  },
  cartRowLeft: {
    flex: 1,
  },
  itemName: {
    color: '#EDEDEF',
    fontWeight: '600',
    fontSize: 14,
    marginBottom: 3,
  },
  itemMeta: {
    color: '#8A8F98',
    fontSize: 11,
  },
  itemTotal: {
    color: '#EDEDEF',
    fontWeight: '800',
    fontSize: 16,
    minWidth: 72,
    textAlign: 'right',
  },
  stepperGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginLeft: 6,
  },
  stepperBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBtnPlus: {
    backgroundColor: 'rgba(94,106,210,0.2)',
    borderColor: 'rgba(94,106,210,0.4)',
  },
  stepperQty: {
    color: '#EDEDEF',
    fontWeight: '700',
    fontSize: 14,
    minWidth: 20,
    textAlign: 'center',
  },
  trashBtn: {
    padding: 4,
    marginLeft: 2,
  },
  // Footer
  totalLabel: {
    color: '#8A8F98',
    fontFamily: 'monospace',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 1,
    alignSelf: 'center',
  },
  totalAmount: {
    color: '#5E6AD2',
    fontWeight: '800',
    fontSize: 20,
  },
  checkoutBtn: {
    backgroundColor: '#5E6AD2',
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#5E6AD2',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
  },
  checkoutBtnText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 16,
  },
});
