import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { useInventoryStore } from '../../store/inventoryStore';
import { ItemDetailModal } from '../../components/ItemDetailModal';

export default function DashboardScreen() {
  const { loadItems, loadTransactions, items, transactions } = useInventoryStore();
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [isDetailModalVisible, setDetailModalVisible] = useState(false);

  useEffect(() => {
    loadItems();
    loadTransactions();
  }, []);

  const totalRevenue = useMemo(() => {
    return transactions
      .filter(t => t.action_type === 'SALE')
      .reduce((sum, t) => sum + t.total_amount, 0);
  }, [transactions]);

  const criticalItemsCount = useMemo(() => {
    return items.filter(item => item.quantity <= item.min_stock_threshold).length;
  }, [items]);

  const pendingAlerts = useMemo(() => {
      // Pull both Low and Critical, sort so Critical comes first
      return items.filter(i => i.quantity <= i.min_stock_threshold * 1.5)
                  .sort((a, b) => {
                      const aCritical = a.quantity <= a.min_stock_threshold ? 1 : 0;
                      const bCritical = b.quantity <= b.min_stock_threshold ? 1 : 0;
                      return bCritical - aCritical; // 1 pushes to top
                  })
                  .slice(0, 5); 
  }, [items]);

  const openDetailModal = (item: any) => {
    setSelectedItem(item);
    setDetailModalVisible(true);
  };

  return (
    <ScrollView className="flex-1 bg-background-base p-6 pt-16">
      <Text className="text-3xl font-semibold text-foreground tracking-tight mb-8">Dashboard</Text>

      {/* Hero Card */}
      <View className="bg-surface rounded-2xl p-6 border border-border-default mb-6 shadow-sm">
        <Text className="text-foreground-muted text-sm font-mono tracking-widest uppercase mb-2">Total Revenue</Text>
        <Text className="text-5xl font-semibold text-accent-bright">₱{totalRevenue.toLocaleString(undefined, {minimumFractionDigits: 2})}</Text>
      </View>

      <View className="flex-row gap-4 mb-6">
        {/* Metric Card */}
        <View className="bg-surface rounded-2xl p-5 border border-border-default flex-1 shadow-sm">
          <Text className="text-foreground-muted text-xs font-mono uppercase mb-1">Critical Stock</Text>
          <Text className="text-3xl font-semibold text-status-critical">{criticalItemsCount}</Text>
        </View>

        <View className="bg-surface rounded-2xl p-5 border border-border-default flex-1 shadow-sm">
          <Text className="text-foreground-muted text-xs font-mono uppercase mb-1">Total Items</Text>
          <Text className="text-3xl font-semibold text-foreground">{items.length}</Text>
        </View>
      </View>

      <Text className="text-xl font-semibold text-foreground-subtle mb-4">Pending Alerts</Text>
      
      {pendingAlerts.length > 0 ? (
          pendingAlerts.map((item) => {
              const isCritical = item.quantity <= item.min_stock_threshold;
              return (
                  <TouchableOpacity 
                      key={item.item_id} 
                      onPress={() => openDetailModal(item)}
                      className={`rounded-xl p-4 mb-3 border flex-row justify-between items-center shadow-sm active:opacity-70 transition-opacity ${isCritical ? 'border-[#f43f5e]/30 bg-surface' : 'border-[#f59e0b]/30 bg-surface'}`}
                  >
                      <View className="flex-1">
                          <Text className="text-foreground font-semibold">{item.name}</Text>
                          <Text className="text-foreground-muted text-[10px] mt-0.5">Supplier: {item.supplier_name || 'N/A'} • Last Restock: {item.last_restock_date || 'Never'}</Text>
                      </View>
                      <View className="items-end ml-3">
                          <View className={`px-3 py-1 rounded-full border ${isCritical ? 'border-[#f43f5e] bg-[#f43f5e]/10' : 'border-[#f59e0b] bg-[#f59e0b]/10'}`}>
                              <Text className={`text-xs font-mono font-bold ${isCritical ? 'text-[#f43f5e]' : 'text-[#f59e0b]'}`}>
                                  {isCritical ? 'CRITICAL' : 'LOW'}
                              </Text>
                          </View>
                          <Text className="text-foreground-muted text-xs mt-1 font-mono">{item.quantity} {item.unit_type} left</Text>
                      </View>
                  </TouchableOpacity>
              )
          })
      ) : (
        <View className="bg-[#10b981]/10 rounded-2xl p-6 border border-[#10b981]/30 h-24 justify-center items-center">
          <Text className="text-[#10b981] font-bold">All stock levels are completely healthy!</Text>
        </View>
      )}
      
      <ItemDetailModal 
        visible={isDetailModalVisible}
        item={selectedItem}
        onClose={() => setDetailModalVisible(false)}
      />

      {/* Spacer for bottom tab */}
    </ScrollView>
  );
}
