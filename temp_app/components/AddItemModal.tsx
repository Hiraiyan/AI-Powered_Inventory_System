import React, { useState } from 'react';
import { View, Text, Modal, TouchableOpacity, TextInput, KeyboardAvoidingView, ScrollView, Platform } from 'react-native';
import { X, Check } from 'lucide-react-native';
import { useInventoryStore } from '../store/inventoryStore';

interface AddItemModalProps {
  visible: boolean;
  onClose: () => void;
}

export const AddItemModal = ({ visible, onClose }: AddItemModalProps) => {
  const { addItem, showToast } = useInventoryStore();
  
  const [form, setForm] = useState({
      name: '',
      category: '',
      unit_type: 'pcs',
      quantity: '',
      cost_price: '',
      retail_price: '',
      profit: '',
      min_stock_threshold: '10'
  });

  const handleCostChange = (val: string) => {
      // Cost is anchor. We optionally update profit OR retail based on preference.
      // Usually, if cost changes, retail remains static, so profit drops. Let's do exactly that.
      const cost = parseFloat(val) || 0;
      const retail = parseFloat(form.retail_price) || 0;
      setForm({ 
          ...form, 
          cost_price: val,
          profit: form.retail_price ? (retail - cost).toFixed(2) : form.profit
      });
  };

  const handleRetailChange = (val: string) => {
      const retail = parseFloat(val) || 0;
      const cost = parseFloat(form.cost_price) || 0;
      setForm({ 
          ...form, 
          retail_price: val, 
          profit: val === '' ? '' : (retail - cost).toFixed(2) 
      });
  };

  const handleProfitChange = (val: string) => {
      const profit = parseFloat(val) || 0;
      const cost = parseFloat(form.cost_price) || 0;
      setForm({ 
          ...form, 
          profit: val, 
          retail_price: val === '' ? '' : (cost + profit).toFixed(2) 
      });
  };

  const handleSave = async () => {
      if(!form.name || !form.category) {
          showToast('Please fill out the name and category fields.', 'error');
          return; 
      }
      
      await addItem({
          name: form.name,
          category: form.category,
          unit_type: form.unit_type,
          quantity: parseFloat(form.quantity) || 0,
          cost_price: parseFloat(form.cost_price) || 0,
          retail_price: parseFloat(form.retail_price) || 0,
          min_stock_threshold: parseFloat(form.min_stock_threshold) || 10,
          supplier_id: null
      });
      
      showToast(`${form.name} was successfully added!`, 'success');

      setForm({
          name: '', category: '', unit_type: 'pcs', quantity: '', cost_price: '', retail_price: '', profit: '', min_stock_threshold: '10'
      });
      onClose();
  };

  return (
    <Modal
      animationType="slide"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1 justify-end bg-background-base/80">
        <View className="bg-background-elevated rounded-t-3xl border-t border-border-default pt-2 px-6 pb-12 shadow-[0_-10px_40px_rgba(0,0,0,0.5)] max-h-[90%]">
          
          {/* Header */}
          <View className="flex-row justify-between items-center mt-4 mb-6">
            <View>
              <Text className="text-2xl font-semibold text-foreground tracking-tight">Add New Item</Text>
              <Text className="text-foreground-muted font-mono tracking-widest text-xs uppercase mt-1">Database Master File</Text>
            </View>
            <TouchableOpacity onPress={onClose} className="p-2 bg-surface rounded-full border border-border-default">
              <X size={20} color="#8A8F98" />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} className="gap-4">
              <View>
                  <Text className="text-foreground-muted text-xs mb-1 ml-1">Item Name</Text>
                  <TextInput 
                      nativeID="add-item-name-input"
                      className="bg-surface border border-border-default rounded-xl px-4 py-3 text-foreground"
                      placeholder="e.g. Coca-Cola 1.5L"
                      placeholderTextColor="#8A8F98"
                      value={form.name}
                      onChangeText={(t) => setForm({...form, name: t})}
                  />
              </View>
              
              <View className="flex-row gap-3">
                  <View className="flex-1">
                      <Text className="text-foreground-muted text-xs mb-1 ml-1">Category</Text>
                      <TextInput 
                          nativeID="add-item-category-input"
                          className="bg-surface border border-border-default rounded-xl px-4 py-3 text-foreground"
                          placeholder="Beverages"
                          placeholderTextColor="#8A8F98"
                          value={form.category}
                          onChangeText={(t) => setForm({...form, category: t})}
                      />
                  </View>
                  <View className="w-1/3">
                      <Text className="text-foreground-muted text-xs mb-1 ml-1">Initial Qty</Text>
                      <TextInput 
                          nativeID="add-item-qty-input"
                          className="bg-surface border border-border-default rounded-xl px-4 py-3 text-foreground font-bold"
                          keyboardType="numeric"
                          placeholder="0"
                          placeholderTextColor="#8A8F98"
                          value={form.quantity}
                          onChangeText={(t) => setForm({...form, quantity: t})}
                      />
                  </View>
              </View>

              <View className="flex-row gap-2">
                  <View className="flex-1">
                      <Text className="text-foreground-muted text-[10px] uppercase tracking-widest font-mono mb-1 ml-1">Cost</Text>
                      <TextInput 
                          nativeID="add-item-cost-input"
                          className="bg-surface border border-border-default rounded-xl px-3 py-3 text-foreground"
                          keyboardType="numeric"
                          placeholder="0.00"
                          placeholderTextColor="#8A8F98"
                          value={form.cost_price}
                          onChangeText={handleCostChange}
                      />
                  </View>
                  <View className="flex-1">
                      <Text className="text-foreground-muted text-[10px] uppercase tracking-widest font-mono mb-1 ml-1">Retail</Text>
                      <TextInput 
                          nativeID="add-item-retail-input"
                          className="bg-surface border border-border-default rounded-xl px-3 py-3 text-foreground font-bold"
                          keyboardType="numeric"
                          placeholder="0.00"
                          placeholderTextColor="#8A8F98"
                          value={form.retail_price}
                          onChangeText={handleRetailChange}
                      />
                  </View>
                  <View className="flex-1">
                      <Text className="text-[#10b981] text-[10px] uppercase tracking-widest font-mono mb-1 ml-1">Profit</Text>
                      <TextInput 
                          nativeID="add-item-profit-input"
                          className="bg-surface border border-[#10b981]/30 rounded-xl px-3 py-3 text-[#10b981] font-bold bg-[#10b981]/5"
                          keyboardType="numeric"
                          placeholder="0.00"
                          placeholderTextColor="#10b981"
                          value={form.profit}
                          onChangeText={handleProfitChange}
                      />
                  </View>
              </View>

              <View className="flex-row gap-3">
                  <View className="w-1/3">
                      <Text className="text-foreground-muted text-xs mb-1 ml-1">Unit Type</Text>
                      <TextInput 
                          nativeID="add-item-unit-type-input"
                          className="bg-surface border border-border-default rounded-xl px-4 py-3 text-foreground"
                          value={form.unit_type}
                          onChangeText={(t) => setForm({...form, unit_type: t})}
                      />
                  </View>
                  <View className="flex-1">
                      <Text className="text-foreground-muted text-xs mb-1 ml-1">Low Stock Warning Threshold</Text>
                      <TextInput 
                          nativeID="add-item-min-threshold-input"
                          className="bg-surface border border-border-default rounded-xl px-4 py-3 text-foreground text-status-critical"
                          keyboardType="numeric"
                          value={form.min_stock_threshold}
                          onChangeText={(t) => setForm({...form, min_stock_threshold: t})}
                      />
                  </View>
              </View>

              <TouchableOpacity onPress={handleSave} className="bg-accent rounded-xl py-4 flex-row items-center justify-center mt-4 mb-2 shadow-[0_0_15px_rgba(94,106,210,0.3)]">
                  <Check size={20} color="#ffffff" />
                  <Text className="text-white font-bold ml-2">Add to Database</Text>
              </TouchableOpacity>
          </ScrollView>

        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};
