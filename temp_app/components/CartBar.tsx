import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import Animated, { useAnimatedStyle, withSpring, withTiming } from 'react-native-reanimated';
import { ShoppingCart, ChevronUp } from 'lucide-react-native';
import { useCartStore } from '../store/cartStore';

interface CartBarProps {
  onViewCart: () => void;
  onCheckout: () => void;
}

export const CartBar = ({ onViewCart, onCheckout }: CartBarProps) => {
  const cart = useCartStore(s => s.cart);
  const getTotal = useCartStore(s => s.getTotal);
  const getItemCount = useCartStore(s => s.getItemCount);

  const itemCount = getItemCount();
  const total = getTotal();

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: withSpring(itemCount > 0 ? 0 : 120, { damping: 20, stiffness: 200 }) },
    ],
    opacity: withTiming(itemCount > 0 ? 1 : 0, { duration: 200 }),
  }));

  if (itemCount === 0) return null;

  return (
    <Animated.View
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
          backgroundColor: 'rgba(14,14,18,0.96)',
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
