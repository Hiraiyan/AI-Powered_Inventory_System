import React, { useState, useEffect } from 'react';
import {
  View, Text, Modal, TouchableOpacity, TextInput,
  KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, CheckCircle2 } from 'lucide-react-native';
import { useCartStore } from '../store/cartStore';
import { useInventoryStore } from '../store/inventoryStore';
import { getDb } from '../database/db';

interface CheckoutModalProps {
  visible: boolean;
  onClose: () => void;
}

// 3x3 grid: 1, 5, 10, 20, 50, 100, 200, 500, 1000
const BILL_DENOMINATIONS = [1, 5, 10, 20, 50, 100, 200, 500, 1000];

type BillMode = 'replace' | 'add' | 'subtract';

export const CheckoutModal = ({ visible, onClose }: CheckoutModalProps) => {
  const insets = useSafeAreaInsets();
  const cart = useCartStore(s => s.cart);
  const getTotal = useCartStore(s => s.getTotal);
  const clearCart = useCartStore(s => s.clearCart);
  const { showToast, loadItems, loadTransactions, isCheckingOut } = useInventoryStore();
  const setCheckingOut = (val: boolean) => useInventoryStore.setState({ isCheckingOut: val });

  const [cashReceived, setCashReceived] = useState('');
  const [billMode, setBillMode] = useState<BillMode>('replace');

  // Recompute total fresh each render so it always reflects qty * price
  const total = cart.reduce((sum, item) => sum + item.retail_price * item.qty, 0);
  const cash = parseFloat(cashReceived) || 0;
  const change = cash - total;

  // Reset state when modal opens
  useEffect(() => {
    if (visible) {
      setCashReceived('');
      setBillMode('replace');
    }
  }, [visible]);

  const handleBillTap = (denom: number) => {
    const current = parseFloat(cashReceived) || 0;
    if (billMode === 'replace') {
      setCashReceived(denom.toString());
    } else if (billMode === 'add') {
      setCashReceived((current + denom).toFixed(0));
    } else {
      // subtract — floor at 0
      setCashReceived(Math.max(0, current - denom).toFixed(0));
    }
  };

  const handleClose = () => {
    setCashReceived('');
    setBillMode('replace');
    onClose();
  };

  const handleConfirm = async () => {
    // Guard: global lock prevents double-tap and concurrent voice triggers
    if (isCheckingOut || cash < total || cart.length === 0) return;
    setCheckingOut(true);

    const db = await getDb();
    try {
      await db.withTransactionAsync(async () => {
        const txResult = await db.runAsync(
          `INSERT INTO transactions (action_type, total_amount) VALUES (?, ?)`,
          ['SALE', total]
        );
        const txId = txResult.lastInsertRowId;

        for (const item of cart) {
          // Live stock validation inside the transaction
          const row = await db.getFirstAsync<{ quantity: number }>(
            'SELECT quantity FROM inventory_items WHERE item_id = ?',
            [item.item_id]
          );
          if (!row || row.quantity < item.qty) {
            throw new Error(`Insufficient stock for "${item.name}"`);
          }

          await db.runAsync(
            `INSERT INTO transaction_details (transaction_id, item_id, quantity_changed, unit_price_at_time) VALUES (?, ?, ?, ?)`,
            [txId, item.item_id, -item.qty, item.retail_price]
          );
          await db.runAsync(
            `UPDATE inventory_items SET quantity = quantity - ? WHERE item_id = ?`,
            [item.qty, item.item_id]
          );
        }
      });

      // All DB operations committed — now update UI state
      clearCart();
      loadItems();
      loadTransactions();
      showToast('Transaction saved successfully!', 'success');
      handleClose();
    } catch (error: any) {
      // withTransactionAsync auto-rolled back on throw
      showToast(error?.message || 'Transaction failed. No changes were made.', 'error');
      console.error('Checkout failed:', error);
    } finally {
      setCheckingOut(false);
    }
  };

  const canConfirm = cash >= total && cart.length > 0 && !isCheckingOut;

  const modeColors: Record<BillMode, string> = {
    replace: '#5E6AD2',
    add: '#10b981',
    subtract: '#f43f5e',
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={handleClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.7)' }}
      >
        <View
          style={{
            backgroundColor: '#0E0E12',
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            borderTopWidth: 1,
            borderColor: 'rgba(94,106,210,0.25)',
            maxHeight: '96%',
            // Dynamic safe area so Confirm button clears home indicator / nav bar
            paddingBottom: Math.max(insets.bottom, 16),
          }}
        >
          {/* Header */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' }}>
            <View>
              <Text style={{ color: '#EDEDEF', fontSize: 20, fontWeight: '800' }}>Checkout</Text>
              <Text style={{ color: '#8A8F98', fontSize: 11, fontFamily: 'monospace', letterSpacing: 1, textTransform: 'uppercase', marginTop: 2 }}>
                {cart.length} item{cart.length !== 1 ? 's' : ''}
              </Text>
            </View>
            <TouchableOpacity onPress={handleClose} style={{ padding: 8, backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 20 }}>
              <X size={18} color="#8A8F98" />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

            {/* Section 1: Receipt */}
            <View style={{ paddingHorizontal: 20, paddingTop: 16 }}>
              <Text style={{ color: '#8A8F98', fontSize: 10, fontFamily: 'monospace', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 10 }}>
                Transaction Summary
              </Text>
              {cart.map(item => (
                <View key={item.item_id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.04)' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: '#EDEDEF', fontWeight: '600', fontSize: 13 }} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={{ color: '#8A8F98', fontSize: 11 }}>
                      {item.qty} × ₱{item.retail_price.toFixed(2)}
                    </Text>
                  </View>
                  <Text style={{ color: '#EDEDEF', fontWeight: '700', fontSize: 14, alignSelf: 'center', marginLeft: 12 }}>
                    ₱{(item.retail_price * item.qty).toFixed(2)}
                  </Text>
                </View>
              ))}

              {/* Total Due */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 14, paddingBottom: 8, marginTop: 4 }}>
                <Text style={{ color: '#8A8F98', fontFamily: 'monospace', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1, alignSelf: 'center' }}>
                  Total Due
                </Text>
                <Text style={{ color: '#5E6AD2', fontWeight: '900', fontSize: 26 }}>
                  ₱{total.toFixed(2)}
                </Text>
              </View>
            </View>

            {/* Divider */}
            <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.06)', marginHorizontal: 20, marginVertical: 8 }} />

            {/* Section 2: Cash Input */}
            <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
              <Text style={{ color: '#8A8F98', fontSize: 10, fontFamily: 'monospace', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 10 }}>
                Cash Received
              </Text>
              <View style={{
                backgroundColor: 'rgba(255,255,255,0.04)',
                borderWidth: 1,
                borderColor: cashReceived === ''
                  ? 'rgba(255,255,255,0.1)'
                  : cash >= total
                    ? 'rgba(16,185,129,0.5)'
                    : 'rgba(244,63,94,0.5)',
                borderRadius: 16,
                paddingHorizontal: 20,
                paddingVertical: 4,
                marginBottom: 6,
              }}>
                <TextInput
                  nativeID="cash-received-input"
                  value={cashReceived}
                  onChangeText={setCashReceived}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  placeholderTextColor="#3A3A48"
                  style={{
                    color: '#EDEDEF', fontSize: 32, fontWeight: '800',
                    textAlign: 'center', paddingVertical: 12,
                  }}
                />
              </View>
              {cashReceived !== '' && cash < total && (
                <Text style={{ color: '#f43f5e', fontSize: 12, fontWeight: '600', textAlign: 'center', marginBottom: 10 }}>
                  ⚠️ Cash received must be ≥ total amount (₱{total.toFixed(2)})
                </Text>
              )}

              {/* Bill mode toggle — Replace / Add / Subtract */}
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 6 }}>
                <Text style={{ color: '#8A8F98', fontSize: 11, marginRight: 4, fontFamily: 'monospace' }}>
                  Bills:
                </Text>
                <View style={{ flexDirection: 'row', flex: 1, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 10, padding: 2 }}>
                  {(['replace', 'add', 'subtract'] as BillMode[]).map(mode => (
                    <TouchableOpacity
                      key={mode}
                      onPress={() => setBillMode(mode)}
                      style={{
                        flex: 1, alignItems: 'center',
                        paddingVertical: 6, borderRadius: 8,
                        backgroundColor: billMode === mode ? modeColors[mode] : 'transparent',
                      }}
                    >
                      <Text style={{ color: billMode === mode ? '#fff' : '#8A8F98', fontSize: 11, fontWeight: '700', textTransform: 'capitalize' }}>
                        {mode}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* 3×3 Bill grid */}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 4 }}>
                {BILL_DENOMINATIONS.map(denom => (
                  <TouchableOpacity
                    key={denom}
                    onPress={() => handleBillTap(denom)}
                    activeOpacity={0.7}
                    style={{
                      width: '30%',
                      backgroundColor: `${modeColors[billMode]}18`,
                      borderWidth: 1,
                      borderColor: `${modeColors[billMode]}40`,
                      borderRadius: 12,
                      paddingVertical: 11,
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ color: modeColors[billMode], fontWeight: '700', fontSize: 13 }}>
                      {denom >= 1 ? '₱' : ''}{denom}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Section 3: Change */}
            <View style={{
              marginHorizontal: 20, marginTop: 16, marginBottom: 8,
              padding: 16, borderRadius: 16,
              backgroundColor: cashReceived === ''
                ? 'rgba(255,255,255,0.03)'
                : change >= 0 ? 'rgba(16,185,129,0.08)' : 'rgba(244,63,94,0.08)',
              borderWidth: 1,
              borderColor: cashReceived === ''
                ? 'rgba(255,255,255,0.07)'
                : change >= 0 ? 'rgba(16,185,129,0.25)' : 'rgba(244,63,94,0.25)',
            }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: '#8A8F98', fontFamily: 'monospace', fontSize: 11, textTransform: 'uppercase', letterSpacing: 1 }}>
                  {cashReceived === '' ? 'Change' : change === 0 ? 'Exact Amount' : change > 0 ? 'Change' : 'Insufficient'}
                </Text>
                <Text style={{
                  fontSize: 22, fontWeight: '900',
                  color: cashReceived === '' ? '#3A3A48' : change >= 0 ? '#10b981' : '#f43f5e',
                }}>
                  {cashReceived === '' ? '—' : change === 0 ? '✓ Exact' : `₱${Math.abs(change).toFixed(2)}`}
                </Text>
              </View>
            </View>

            {/* Section 4: Confirm */}
            <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 }}>
              <TouchableOpacity
                onPress={handleConfirm}
                disabled={!canConfirm}
                activeOpacity={0.85}
                style={{
                  backgroundColor: canConfirm ? '#10b981' : 'rgba(255,255,255,0.07)',
                  borderRadius: 18,
                  paddingVertical: 18,
                  alignItems: 'center',
                  borderWidth: 1,
                  borderColor: canConfirm ? 'rgba(16,185,129,0.5)' : 'rgba(255,255,255,0.1)',
                  shadowColor: canConfirm ? '#10b981' : 'transparent',
                  shadowOffset: { width: 0, height: 0 },
                  shadowOpacity: 0.35,
                  shadowRadius: 14,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  {canConfirm && <CheckCircle2 size={20} color="#fff" style={{ marginRight: 8 }} />}
                  <Text style={{ color: canConfirm ? '#fff' : '#3A3A48', fontWeight: '900', fontSize: 17 }}>
                    {isCheckingOut ? 'Processing...' : 'Confirm Transaction'}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>

          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};
