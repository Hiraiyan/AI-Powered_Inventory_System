import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, FlatList, Modal, Platform,
  ScrollView,
} from 'react-native';
import { useInventoryStore } from '../../store/inventoryStore';
import { getDb } from '../../database/db';
import { X, Receipt, TrendingDown, RefreshCw, List } from 'lucide-react-native';

type TabKey = 'all' | 'sale' | 'restock' | 'receipts';
type DateRange = 'today' | 'week' | 'month' | 'year';

interface ReceiptDetail {
  transaction_id: number;
  timestamp: string;
  total_amount: number;
  items: Array<{
    name: string;
    qty: number;
    unit_price: number;
  }>;
}

const ACTION_COLORS: Record<string, string> = {
  SALE: '#6872D9',
  RESTOCK: '#10b981',
  MANUAL_ADJUST: '#f59e0b',
  ADJUST: '#f59e0b',
};

const TAB_CONFIG: { key: TabKey; label: string; icon: any }[] = [
  { key: 'all', label: 'All Logs', icon: List },
  { key: 'sale', label: 'Sales', icon: TrendingDown },
  { key: 'restock', label: 'Restock', icon: RefreshCw },
  { key: 'receipts', label: 'Receipts', icon: Receipt },
];

function isInRange(timestamp: string, range: DateRange): boolean {
  const d = new Date(timestamp);
  const now = new Date();

  if (range === 'today') {
    return d.toDateString() === now.toDateString();
  }
  if (range === 'week') {
    const diff = (now.getTime() - d.getTime()) / (1000 * 3600 * 24);
    return diff <= 7;
  }
  if (range === 'month') {
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }
  if (range === 'year') {
    return d.getFullYear() === now.getFullYear();
  }
  return true;
}

const DATE_RANGE_LABELS: Record<DateRange, string> = {
  today: 'Today',
  week: 'Week',
  month: 'Month',
  year: 'Year',
};

export default function LogsScreen() {
  const { transactions, loadTransactions } = useInventoryStore();
  const [activeTab, setActiveTab] = useState<TabKey>('all');
  const [dateRange, setDateRange] = useState<DateRange>('week');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [receiptDetail, setReceiptDetail] = useState<ReceiptDetail | null>(null);
  const [isReceiptModalVisible, setReceiptModalVisible] = useState(false);

  useEffect(() => {
    loadTransactions();
  }, []);

  const filteredTransactions = useMemo(() => {
    return transactions.filter(t => {
      const inRange = isInRange(t.timestamp, dateRange);
      if (!inRange) return false;

      if (activeTab === 'all') return true;
      if (activeTab === 'sale') return t.action_type === 'SALE';
      if (activeTab === 'restock') return t.action_type === 'RESTOCK';
      if (activeTab === 'receipts') return t.action_type === 'SALE';
      return true;
    });
  }, [transactions, activeTab, dateRange]);

  const handleReceiptPress = useCallback(async (txId: number, txData: any) => {
    try {
      const db = await getDb();
      const items = await db.getAllAsync<{ name: string; qty: number; unit_price: number }>(`
        SELECT i.name, ABS(td.quantity_changed) as qty, td.unit_price_at_time as unit_price
        FROM transaction_details td
        JOIN inventory_items i ON td.item_id = i.item_id
        WHERE td.transaction_id = ?
      `, [txId]);

      setReceiptDetail({
        transaction_id: txId,
        timestamp: txData.timestamp,
        total_amount: txData.total_amount,
        items,
      });
      setReceiptModalVisible(true);
    } catch (e) {
      console.error('Failed to load receipt details', e);
    }
  }, []);

  const renderLogItem = ({ item }: { item: any }) => {
    const isExpanded = expandedId === item.transaction_id;
    const color = ACTION_COLORS[item.action_type] ?? '#8A8F98';
    const isReceipt = activeTab === 'receipts' || (activeTab === 'all' && item.action_type === 'SALE');
    const isClickableReceipt = item.action_type === 'SALE';

    const timeStr = new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const dateStr = new Date(item.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

    return (
      <TouchableOpacity
        onPress={() => {
          if (isClickableReceipt) {
            handleReceiptPress(item.transaction_id, item);
          } else {
            setExpandedId(isExpanded ? null : item.transaction_id);
          }
        }}
        activeOpacity={0.75}
        style={{
          backgroundColor: '#0E0E12',
          borderRadius: 16,
          marginBottom: 10,
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.07)',
          borderLeftWidth: 4,
          borderLeftColor: color,
          overflow: 'hidden',
        }}
      >
        {/* Main Row */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 }}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 3 }}>
              <Text style={{ color: '#EDEDEF', fontWeight: '700', fontSize: 14 }}>
                #{item.transaction_id.toString().padStart(4, '0')}
              </Text>
              <View style={{
                paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6,
                backgroundColor: `${color}22`,
                borderWidth: 1, borderColor: `${color}55`,
              }}>
                <Text style={{ color, fontSize: 9, fontWeight: '800', letterSpacing: 0.8 }}>
                  {item.action_type}
                </Text>
              </View>
            </View>
            <Text style={{ color: '#8A8F98', fontSize: 11 }}>
              {dateStr} · {timeStr}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ color: '#EDEDEF', fontWeight: '800', fontSize: 16 }}>
              ₱{Math.abs(item.total_amount).toFixed(2)}
            </Text>
            {isClickableReceipt && (
              <Text style={{ color: color, fontSize: 10, marginTop: 2 }}>Tap for receipt →</Text>
            )}
            {!isClickableReceipt && (
              <Text style={{ color: '#8A8F98', fontSize: 10, marginTop: 2 }}>
                {isExpanded ? 'Collapse ↑' : 'Details ↓'}
              </Text>
            )}
          </View>
        </View>

        {/* Expanded detail for non-SALE */}
        {isExpanded && !isClickableReceipt && (
          <View style={{
            paddingHorizontal: 16, paddingBottom: 14,
            borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)',
            paddingTop: 12,
          }}>
            <Text style={{ color: '#8A8F98', fontSize: 11, fontFamily: 'monospace' }}>
              Type: {item.action_type}
            </Text>
            <Text style={{ color: '#8A8F98', fontSize: 11, fontFamily: 'monospace', marginTop: 4 }}>
              Full timestamp: {new Date(item.timestamp).toLocaleString()}
            </Text>
            <Text style={{ color: '#8A8F98', fontSize: 11, fontFamily: 'monospace', marginTop: 4 }}>
              Log ID: {item.transaction_id}
            </Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  // Group by date for All/Restock tabs
  const grouped = useMemo(() => {
    const groups: { title: string; data: any[] }[] = [];
    const map: Record<string, any[]> = {};

    filteredTransactions.forEach(t => {
      const key = new Date(t.timestamp).toLocaleDateString(undefined, {
        weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
      });
      if (!map[key]) { map[key] = []; groups.push({ title: key, data: map[key] }); }
      map[key].push(t);
    });

    return groups;
  }, [filteredTransactions]);

  return (
    <View style={{ flex: 1, backgroundColor: '#050506', paddingTop: 56 }}>

      {/* Header */}
      <View style={{ paddingHorizontal: 20, marginBottom: 16 }}>
        <Text style={{ color: '#EDEDEF', fontSize: 28, fontWeight: '700', letterSpacing: -0.5 }}>Audit Logs</Text>
      </View>

      {/* Type Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
        style={{ marginBottom: 14, flexGrow: 0 }}
      >
        {TAB_CONFIG.map(tab => {
          const isActive = activeTab === tab.key;
          const Icon = tab.icon;
          return (
            <TouchableOpacity
              key={tab.key}
              onPress={() => setActiveTab(tab.key)}
              style={{
                flexDirection: 'row', alignItems: 'center', gap: 6,
                paddingHorizontal: 14, paddingVertical: 9,
                borderRadius: 50,
                backgroundColor: isActive ? '#5E6AD2' : 'rgba(255,255,255,0.06)',
                borderWidth: 1,
                borderColor: isActive ? '#5E6AD2' : 'rgba(255,255,255,0.09)',
              }}
            >
              <Icon size={14} color={isActive ? '#fff' : '#8A8F98'} />
              <Text style={{ color: isActive ? '#fff' : '#8A8F98', fontWeight: isActive ? '700' : '500', fontSize: 13 }}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Date Range Filters */}
      <View style={{ flexDirection: 'row', paddingHorizontal: 20, gap: 8, marginBottom: 16 }}>
        {(Object.keys(DATE_RANGE_LABELS) as DateRange[]).map(range => (
          <TouchableOpacity
            key={range}
            onPress={() => setDateRange(range)}
            style={{
              flex: 1,
              paddingVertical: 8,
              borderRadius: 10,
              alignItems: 'center',
              backgroundColor: dateRange === range ? 'rgba(94,106,210,0.2)' : 'rgba(255,255,255,0.04)',
              borderWidth: 1,
              borderColor: dateRange === range ? 'rgba(94,106,210,0.6)' : 'rgba(255,255,255,0.08)',
            }}
          >
            <Text style={{
              color: dateRange === range ? '#6872D9' : '#8A8F98',
              fontWeight: dateRange === range ? '800' : '500',
              fontSize: 12,
            }}>
              {DATE_RANGE_LABELS[range]}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Log Count */}
      <View style={{ paddingHorizontal: 20, marginBottom: 10 }}>
        <Text style={{ color: '#8A8F98', fontSize: 11, fontFamily: 'monospace' }}>
          {filteredTransactions.length} {filteredTransactions.length === 1 ? 'entry' : 'entries'} found
        </Text>
      </View>

      {/* Log List — grouped by date */}
      {filteredTransactions.length === 0 ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#8A8F98' }}>No transactions found for this period.</Text>
        </View>
      ) : (
        <FlatList
          data={grouped}
          keyExtractor={(group) => group.title}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 }}
          showsVerticalScrollIndicator={false}
          renderItem={({ item: group }) => (
            <View>
              <Text style={{
                color: '#8A8F98', fontSize: 11, fontFamily: 'monospace',
                textTransform: 'uppercase', letterSpacing: 1,
                marginBottom: 10, marginTop: 6,
              }}>
                {group.title}
              </Text>
              {group.data.map(tx => renderLogItem({ item: tx }))}
            </View>
          )}
        />
      )}

      {/* Receipt Detail Modal */}
      <Modal
        visible={isReceiptModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setReceiptModalVisible(false)}
      >
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.65)' }}>
          <View style={{
            backgroundColor: '#0E0E12',
            borderTopLeftRadius: 28, borderTopRightRadius: 28,
            borderTopWidth: 1, borderColor: 'rgba(94,106,210,0.2)',
            maxHeight: '88%', paddingBottom: 32,
          }}>
            {/* Modal Header */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Receipt size={18} color="#6872D9" />
                <Text style={{ color: '#EDEDEF', fontSize: 17, fontWeight: '700' }}>Receipt</Text>
              </View>
              <TouchableOpacity onPress={() => setReceiptModalVisible(false)} style={{ padding: 8, backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 20 }}>
                <X size={18} color="#8A8F98" />
              </TouchableOpacity>
            </View>

            {receiptDetail && (
              <ScrollView showsVerticalScrollIndicator={false}>
                {/* Grand Total Hero */}
                <View style={{ alignItems: 'center', paddingVertical: 28, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' }}>
                  <Text style={{ color: '#8A8F98', fontSize: 11, fontFamily: 'monospace', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 6 }}>
                    Grand Total
                  </Text>
                  <Text style={{ color: '#10b981', fontWeight: '900', fontSize: 44, letterSpacing: -1 }}>
                    ₱{receiptDetail.total_amount.toFixed(2)}
                  </Text>
                </View>

                {/* Itemized List */}
                <View style={{ paddingHorizontal: 20, paddingTop: 20 }}>
                  <Text style={{ color: '#8A8F98', fontSize: 10, fontFamily: 'monospace', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 12 }}>
                    Items Purchased
                  </Text>
                  {receiptDetail.items.map((item, i) => (
                    <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.04)' }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: '#EDEDEF', fontWeight: '600', fontSize: 14 }}>{item.name}</Text>
                        <Text style={{ color: '#8A8F98', fontSize: 11, marginTop: 1 }}>
                          {item.qty} × ₱{item.unit_price.toFixed(2)}
                        </Text>
                      </View>
                      <Text style={{ color: '#EDEDEF', fontWeight: '700', fontSize: 14, alignSelf: 'center', marginLeft: 12 }}>
                        ₱{(item.qty * item.unit_price).toFixed(2)}
                      </Text>
                    </View>
                  ))}

                  {/* Subtotal / Total */}
                  <View style={{ paddingTop: 14, paddingBottom: 4, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)', marginTop: 8 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                      <Text style={{ color: '#8A8F98', fontFamily: 'monospace', fontSize: 12 }}>Subtotal</Text>
                      <Text style={{ color: '#EDEDEF', fontSize: 14, fontWeight: '600' }}>₱{receiptDetail.total_amount.toFixed(2)}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={{ color: '#8A8F98', fontFamily: 'monospace', fontSize: 12 }}>Total</Text>
                      <Text style={{ color: '#5E6AD2', fontSize: 16, fontWeight: '800' }}>₱{receiptDetail.total_amount.toFixed(2)}</Text>
                    </View>
                  </View>

                  {/* Footer Meta */}
                  <View style={{
                    flexDirection: 'row', justifyContent: 'space-between',
                    marginTop: 24, paddingTop: 14,
                    borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)',
                  }}>
                    <Text style={{ color: '#8A8F98', fontSize: 11 }}>
                      {new Date(receiptDetail.timestamp).toLocaleString(undefined, {
                        month: 'short', day: 'numeric', year: 'numeric',
                        hour: '2-digit', minute: '2-digit',
                      })}
                    </Text>
                    <Text style={{ color: '#8A8F98', fontSize: 11, fontFamily: 'monospace' }}>
                      Log #{receiptDetail.transaction_id.toString().padStart(6, '0')}
                    </Text>
                  </View>
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}
