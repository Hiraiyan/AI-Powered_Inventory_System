import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import Animated, { useAnimatedStyle, withTiming, Easing } from 'react-native-reanimated';
import { ShoppingCart, ChevronUp } from 'lucide-react-native';
import { useCartStore } from '../store/cartStore';

interface CartBarProps {
  onViewCart: () => void;
  onCheckout: () => void;
  /** When true, CartBar hides itself — used while CartItemsList sheet is open */
  hidden?: boolean;
}

export const CartBar = ({ onViewCart, onCheckout, hidden = false }: CartBarProps) => {
  const cart = useCartStore(s => s.cart);
  const getTotal = useCartStore(s => s.getTotal);
  const getItemCount = useCartStore(s => s.getItemCount);

  const itemCount = getItemCount();
  const total = getTotal();

  const shouldShow = itemCount > 0 && !hidden;

  // Fast, no-bounce timing — snappy for POS use
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: withTiming(shouldShow ? 1 : 0, {
      duration: 100,
      easing: Easing.out(Easing.linear),
    }),
    transform: [
      {
        translateY: withTiming(shouldShow ? 0 : 80, {
          duration: 100,
          easing: Easing.out(Easing.linear),
        }),
      },
    ],
  }));

  // Don't render at all when cart is empty (saves layout cost)
  if (itemCount === 0) return null;

  return (
    <Animated.View
      pointerEvents={shouldShow ? 'auto' : 'none'}
      style={[animatedStyle, {
        position: 'absolute',
        bottom: 68, // just above tab bar
        left: 16,
        right: 16,
        zIndex: 100,
      }]}
    >
      <View
        style={{
          backgroundColor: 'rgba(14,14,18,0.97)',
          borderWidth: 1,
          borderColor: 'rgba(94,106,210,0.3)',
          borderRadius: 20,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 16,
          paddingVertical: 12,
          shadowColor: '#5E6AD2',
          shadowOffset: { width: 0, height: 0 },
          shadowOpacity: 0.25,
          shadowRadius: 16,
          elevation: 12,
        }}
      >
        {/* Left — cart meta */}
        <TouchableOpacity
          onPress={onViewCart}
          style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}
          activeOpacity={0.7}
        >
          <View
            style={{
              backgroundColor: 'rgba(94,106,210,0.15)',
              borderRadius: 10,
              padding: 8,
              marginRight: 10,
              borderWidth: 1,
              borderColor: 'rgba(94,106,210,0.3)',
            }}
          >
            <ShoppingCart size={18} color="#5E6AD2" />
          </View>
          <View>
            <Text style={{ color: '#EDEDEF', fontWeight: '700', fontSize: 15 }}>
              {itemCount} {itemCount === 1 ? 'item' : 'items'}
            </Text>
            <Text style={{ color: '#8A8F98', fontSize: 11, fontFamily: 'monospace' }}>
              Tap to review cart
            </Text>
          </View>
          <ChevronUp size={16} color="#8A8F98" style={{ marginLeft: 8 }} />
        </TouchableOpacity>

        {/* Right — checkout button */}
        <TouchableOpacity
          onPress={onCheckout}
          activeOpacity={0.85}
          style={{
            backgroundColor: '#5E6AD2',
            borderRadius: 14,
            paddingHorizontal: 20,
            paddingVertical: 12,
            shadowColor: '#5E6AD2',
            shadowOffset: { width: 0, height: 0 },
            shadowOpacity: 0.5,
            shadowRadius: 10,
          }}
        >
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>
            ₱{total.toFixed(2)}
          </Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
};
