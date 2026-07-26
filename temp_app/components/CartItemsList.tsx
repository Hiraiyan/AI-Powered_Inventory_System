import React from 'react';
import { View, Text, Modal, TouchableOpacity, FlatList } from 'react-native';
import { X, Trash2, Plus, Minus, RotateCcw } from 'lucide-react-native';
import { useCartStore } from '../store/cartStore';

interface CartItemsListProps {
  visible: boolean;
  onClose: () => void;
  onCheckout: () => void;
}

export const CartItemsList = ({ visible, onClose, onCheckout }: CartItemsListProps) => {
  const cart = useCartStore(s => s.cart);
  const addToCart = useCartStore(s => s.addToCart);
  const reduceFromCart = useCartStore(s => s.reduceFromCart);
  const removeFromCart = useCartStore(s => s.removeFromCart);
  const clearCart = useCartStore(s => s.clearCart);

  // Compute total locally to ensure qty * price accuracy
  const total = cart.reduce((sum, item) => sum + item.retail_price * item.qty, 0);

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' }}>
        <View
          style={{
            backgroundColor: '#0E0E12',
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            borderTopWidth: 1,
            borderColor: 'rgba(255,255,255,0.07)',
            maxHeight: '70%',
            paddingBottom: 32,
          }}
        >
          {/* Header */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' }}>
            <Text style={{ color: '#EDEDEF', fontSize: 18, fontWeight: '700' }}>Cart Review</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {/* Quick Reset */}
              {cart.length > 0 && (
                <TouchableOpacity
                  onPress={clearCart}
                  style={{
                    flexDirection: 'row', alignItems: 'center',
                    paddingHorizontal: 10, paddingVertical: 6,
                    backgroundColor: 'rgba(244,63,94,0.12)',
                    borderWidth: 1, borderColor: 'rgba(244,63,94,0.3)',
                    borderRadius: 10, gap: 4,
                  }}
                >
                  <RotateCcw size={13} color="#f43f5e" />
                  <Text style={{ color: '#f43f5e', fontSize: 11, fontWeight: '700' }}>Reset</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={onClose} style={{ padding: 6, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 20 }}>
                <X size={18} color="#8A8F98" />
              </TouchableOpacity>
            </View>
          </View>

          <FlatList
            data={cart}
            keyExtractor={item => item.item_id.toString()}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8 }}
            renderItem={({ item }) => (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingVertical: 14,
                  borderBottomWidth: 1,
                  borderBottomColor: 'rgba(255,255,255,0.05)',
                }}
              >
                {/* Item info */}
                <View style={{ flex: 1 }}>
                  <Text style={{ color: '#EDEDEF', fontWeight: '600', fontSize: 14 }} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={{ color: '#8A8F98', fontSize: 11, marginTop: 2 }}>
                    ₱{item.retail_price.toFixed(2)} × {item.qty} = ₱{(item.retail_price * item.qty).toFixed(2)}
                  </Text>
                </View>

                {/* Stepper */}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <TouchableOpacity
                    onPress={() => reduceFromCart(item.item_id)}
                    style={{
                      width: 30, height: 30, borderRadius: 8,
                      backgroundColor: 'rgba(255,255,255,0.07)',
                      borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
                      alignItems: 'center', justifyContent: 'center',
                    }}
                  >
                    <Minus size={14} color="#EDEDEF" />
                  </TouchableOpacity>
                  <Text style={{ color: '#EDEDEF', fontWeight: '700', fontSize: 15, minWidth: 28, textAlign: 'center' }}>
                    {item.qty}
                  </Text>
                  <TouchableOpacity
                    onPress={() => addToCart({ ...item })}
                    style={{
                      width: 30, height: 30, borderRadius: 8,
                      backgroundColor: 'rgba(94,106,210,0.2)',
                      borderWidth: 1, borderColor: 'rgba(94,106,210,0.4)',
                      alignItems: 'center', justifyContent: 'center',
                    }}
                  >
                    <Plus size={14} color="#5E6AD2" />
                  </TouchableOpacity>

                  {/* Delete */}
                  <TouchableOpacity
                    onPress={() => removeFromCart(item.item_id)}
                    style={{ marginLeft: 8, padding: 6 }}
                  >
                    <Trash2 size={16} color="#f43f5e" />
                  </TouchableOpacity>
                </View>
              </View>
            )}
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
                <Text style={{ color: '#8A8F98', fontFamily: 'monospace', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1 }}>
                  Total Due
                </Text>
                <Text style={{ color: '#5E6AD2', fontWeight: '800', fontSize: 20 }}>
                  ₱{total.toFixed(2)}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => { onClose(); onCheckout(); }}
                style={{
                  backgroundColor: '#5E6AD2',
                  borderRadius: 16,
                  paddingVertical: 16,
                  alignItems: 'center',
                  shadowColor: '#5E6AD2',
                  shadowOffset: { width: 0, height: 0 },
                  shadowOpacity: 0.4,
                  shadowRadius: 12,
                }}
              >
                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>Proceed to Checkout</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};
