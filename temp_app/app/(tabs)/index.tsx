import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { useInventoryStore } from '../../store/inventoryStore';
import { ItemDetailModal } from '../../components/ItemDetailModal';

type TimeFilter = 'Day' | 'Week' | 'Month' | 'Year';

const TIME_FILTERS: TimeFilter[] = ['Day', 'Week', 'Month', 'Year'];

/** Returns the cutoff timestamp string for SQLite comparison */
function getTimeCutoff(filter: TimeFilter): Date {
  const now = new Date();
  switch (filter) {
    case 'Day':
      return new Date(now.getFullYear(), now.getMonth(), now.getDate());
    case 'Week': {
      const d = new Date(now);
      d.setDate(d.getDate() - 7);
      return d;
    }
    case 'Month':
      return new Date(now.getFullYear(), now.getMonth(), 1);
    case 'Year':
      return new Date(now.getFullYear(), 0, 1);
  }
}

export default function DashboardScreen() {
  const { loadItems, loadTransactions, items, transactions } = useInventoryStore();
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [isDetailModalVisible, setDetailModalVisible] = useState(false);
  const [revenueFilter, setRevenueFilter] = useState<TimeFilter>('Day');

  useEffect(() => {
    loadItems();
    loadTransactions();
  }, []);

  const totalRevenue = useMemo(() => {
    const cutoff = getTimeCutoff(revenueFilter);
    return transactions
      .filter(t => t.action_type === 'SALE' && new Date(t.timestamp) >= cutoff)
      .reduce((sum, t) => sum + t.total_amount, 0);
  }, [transactions, revenueFilter]);

  const lowStockItems = useMemo(() => {
    return items.filter(
      item => item.quantity > item.min_stock_threshold && item.quantity <= item.min_stock_threshold * 1.5
    );
  }, [items]);

  const criticalStockItems = useMemo(() => {
    return items.filter(item => item.quantity <= item.min_stock_threshold);
  }, [items]);

  const pendingAlerts = useMemo(() => {
    // Top 5 most urgent items (critical first, then low)
    return items
      .filter(i => i.quantity <= i.min_stock_threshold * 1.5)
      .sort((a, b) => {
        const aCritical = a.quantity <= a.min_stock_threshold ? 1 : 0;
        const bCritical = b.quantity <= b.min_stock_threshold ? 1 : 0;
        return bCritical - aCritical;
      })
      .slice(0, 5);
  }, [items]);

  const openDetailModal = (item: any) => {
    setSelectedItem(item);
    setDetailModalVisible(true);
  };

  return (
    <ScrollView className="flex-1 bg-background-base p-6 pt-16">
      <Text className="text-3xl font-semibold text-foreground tracking-tight mb-6">Dashboard</Text>

      {/* Revenue Hero Card */}
      <View className="bg-surface rounded-2xl p-6 border border-border-default mb-4 shadow-sm">
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
          <Text className="text-foreground-muted text-sm font-mono tracking-widest uppercase">
            Total Revenue
          </Text>
          {/* Time filter — segmented control */}
          <View style={{
            flexDirection: 'row',
            backgroundColor: 'rgba(255,255,255,0.05)',
            borderRadius: 10,
            padding: 2,
          }}>
            {TIME_FILTERS.map(f => (
              <TouchableOpacity
                key={f}
                onPress={() => setRevenueFilter(f)}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: 8,
                  backgroundColor: revenueFilter === f ? '#10b981' : 'transparent',
                }}
              >
                <Text style={{
                  color: revenueFilter === f ? '#fff' : '#8A8F98',
                  fontSize: 11,
                  fontWeight: '700',
                }}>
                  {f}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        {/* Revenue value in vibrant green */}
        <Text style={{ fontSize: 48, fontWeight: '600', color: '#10b981', letterSpacing: -1 }}>
          ₱{totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
        </Text>
        <Text style={{ color: '#8A8F98', fontSize: 12, marginTop: 4 }}>
          {revenueFilter === 'Day' ? 'Today' : `This ${revenueFilter}`}
        </Text>
      </View>

      {/* Stock Alerts — Low Left / Critical Right */}
      <View style={{ flexDirection: 'row', gap: 12, marginBottom: 20 }}>
        {/* Low Stock — left */}
        <View className="bg-surface rounded-2xl p-5 border flex-1 shadow-sm" style={{ borderColor: 'rgba(245,158,11,0.3)' }}>
          <Text className="text-foreground-muted text-xs font-mono uppercase mb-1">Low Stock</Text>
          <Text style={{ fontSize: 32, fontWeight: '600', color: '#f59e0b' }}>
            {lowStockItems.length}
          </Text>
          <Text style={{ color: '#8A8F98', fontSize: 11, marginTop: 2 }}>items to reorder</Text>
        </View>

        {/* Critical Stock — right */}
        <View className="bg-surface rounded-2xl p-5 border flex-1 shadow-sm" style={{ borderColor: 'rgba(244,63,94,0.3)' }}>
          <Text className="text-foreground-muted text-xs font-mono uppercase mb-1">Critical</Text>
          <Text style={{ fontSize: 32, fontWeight: '600', color: '#f43f5e' }}>
            {criticalStockItems.length}
          </Text>
          <Text style={{ color: '#8A8F98', fontSize: 11, marginTop: 2 }}>urgent restock</Text>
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
                <Text className="text-foreground-muted text-[10px] mt-0.5">
                  Supplier: {item.supplier_name || 'N/A'} • Last Restock: {item.last_restock_date || 'Never'}
                </Text>
              </View>
              <View className="items-end ml-3">
                <View className={`px-3 py-1 rounded-full border ${isCritical ? 'border-[#f43f5e] bg-[#f43f5e]/10' : 'border-[#f59e0b] bg-[#f59e0b]/10'}`}>
                  <Text className={`text-xs font-mono font-bold ${isCritical ? 'text-[#f43f5e]' : 'text-[#f59e0b]'}`}>
                    {isCritical ? 'CRITICAL' : 'LOW'}
                  </Text>
                </View>
                <Text className="text-foreground-muted text-xs mt-1 font-mono">
                  {item.quantity} {item.unit_type} left
                </Text>
              </View>
            </TouchableOpacity>
          );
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
      <View style={{ height: 80 }} />
    </ScrollView>
  );
}
