import React, { useState, useMemo } from 'react';
import { View, Text, FlatList, TextInput, TouchableOpacity, Modal, ScrollView, Platform } from 'react-native';
import { useInventoryStore } from '../../store/inventoryStore';
import { ItemDetailModal } from '../../components/ItemDetailModal';
import { AddItemModal } from '../../components/AddItemModal';
import { Search, ChevronDown, Check } from 'lucide-react-native';

export default function InventoryScreen() {
  const { items } = useInventoryStore();
  const [searchQuery, setSearchQuery] = useState('');
  
  // Fitler States
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [supplierFilter, setSupplierFilter] = useState('ALL');
  const [stockFilter, setStockFilter] = useState('ALL');

  // Modal State
  const [activeDropdown, setActiveDropdown] = useState<'Category' | 'Supplier' | 'Stock' | null>(null);
  
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [isDetailModalVisible, setDetailModalVisible] = useState(false);
  const [isAddModalVisible, setAddModalVisible] = useState(false);

  // Derive Options
  const categoriesList = useMemo(() => ['ALL', ...Array.from(new Set(items.map(i => i.category)))], [items]);
  const suppliersList = useMemo(() => ['ALL', ...Array.from(new Set(items.map(i => i.supplier_id).filter(Boolean)))], [items]);
  const stockList = ['ALL', 'LOW', 'CRITICAL'];

  const filteredItems = useMemo(() => {
    let result = items;
    
    if (searchQuery.trim() !== '') {
      const lowerQ = searchQuery.toLowerCase();
      result = result.filter(i => i.name.toLowerCase().includes(lowerQ));
    }
    
    if (categoryFilter !== 'ALL') {
        result = result.filter(i => i.category === categoryFilter);
    }

    if (supplierFilter !== 'ALL') {
        result = result.filter(i => i.supplier_id === supplierFilter);
    }
    
    if (stockFilter === 'CRITICAL') {
      result = result.filter(i => i.quantity <= i.min_stock_threshold);
    } else if (stockFilter === 'LOW') {
      result = result.filter(i => i.quantity <= i.min_stock_threshold * 1.5 && i.quantity > i.min_stock_threshold);
    }
    
    return result;
  }, [items, searchQuery, categoryFilter, supplierFilter, stockFilter]);

  const openDetailModal = (item: any) => {
    setSelectedItem(item);
    setDetailModalVisible(true);
  };

  const renderItem = ({ item }: { item: any }) => {
    const isCritical = item.quantity <= item.min_stock_threshold;
    const isLow = item.quantity <= item.min_stock_threshold * 1.5 && !isCritical;
    const profit = item.retail_price - item.cost_price;
    
    return (
      <TouchableOpacity 
         onPress={() => openDetailModal(item)}
         className="bg-surface rounded-2xl p-5 mb-4 border border-border-default shadow-sm active:opacity-70 transition-opacity"
      >
        <View className="flex-row items-start justify-between mb-3">
          <View className="flex-1 pr-4">
            <Text className="text-lg font-semibold text-foreground" numberOfLines={1}>{item.name}</Text>
            <Text className="text-foreground-muted text-xs">{item.category}</Text>
          </View>
          <View className={`px-3 py-1 rounded-full border ${isCritical ? 'border-[#f43f5e] bg-[#f43f5e]/10' : isLow ? 'border-[#f59e0b] bg-[#f59e0b]/10' : 'border-[#10b981] bg-[#10b981]/10'}`}>
            <Text className={`text-xs font-mono font-bold ${isCritical ? 'text-[#f43f5e]' : isLow ? 'text-[#f59e0b]' : 'text-[#10b981]'}`}>
              {item.quantity} {item.unit_type}
            </Text>
          </View>
        </View>

        <View className="flex-row bg-[#0a0a0c] rounded-xl border border-white/[0.05] overflow-hidden">
            <View className="flex-1 p-2 items-center border-r border-white/[0.05]">
                <Text className="text-foreground-muted text-[9px] uppercase font-mono tracking-widest mb-1">Cost</Text>
                <Text className="text-foreground text-xs font-semibold">₱{(item.cost_price || 0).toFixed(2)}</Text>
            </View>
            <View className="flex-1 p-2 items-center border-r border-white/[0.05]">
                <Text className="text-foreground-muted text-[9px] uppercase font-mono tracking-widest mb-1">Retail</Text>
                <Text className="text-foreground text-xs font-semibold">₱{(item.retail_price || 0).toFixed(2)}</Text>
            </View>
            <View className="flex-1 p-2 items-center">
                <Text className="text-[#10b981]/80 text-[9px] uppercase font-mono tracking-widest mb-1">Profit</Text>
                <Text className="text-[#10b981] text-xs font-bold">₱{(profit || 0).toFixed(2)}</Text>
            </View>
        </View>
      </TouchableOpacity>
    );
  };

  const currentOptions = activeDropdown === 'Category' ? categoriesList 
                       : activeDropdown === 'Supplier' ? suppliersList 
                       : stockList;

  const currentSelection = activeDropdown === 'Category' ? categoryFilter 
                         : activeDropdown === 'Supplier' ? supplierFilter 
                         : stockFilter;

  const handleSelect = (val: string) => {
      if(activeDropdown === 'Category') setCategoryFilter(val);
      if(activeDropdown === 'Supplier') setSupplierFilter(val);
      if(activeDropdown === 'Stock') setStockFilter(val);
      setActiveDropdown(null);
  };

  return (
    <View className="flex-1 bg-background-base p-6 pt-16 relative">
      
      {/* Search Bar matching Wireframe (Pill shape) */}
      <View className="bg-surface border border-border-default rounded-full flex-row items-center px-5 py-3 mb-5 shadow-sm w-full">
        <Search size={20} color="#8A8F98" />
        <TextInput
          nativeID="inventory-search-input"
          className="flex-1 ml-3 text-foreground text-sm h-full"
          placeholder="Search by name or category..."
          placeholderTextColor="#8A8F98"
          value={searchQuery}
          onChangeText={setSearchQuery}
          style={{ height: 20, paddingVertical: 0 }}
        />
      </View>

      {/* Filter Toggles Row */}
      <View className="flex-row gap-2 mb-6 justify-between">
        <TouchableOpacity 
            onPress={() => setActiveDropdown('Category')}
            className={`flex-1 px-3 py-2.5 rounded-full border flex-row items-center justify-between ${categoryFilter !== 'ALL' ? 'border-[#5E6AD2] bg-[#5E6AD2]/10' : 'border-border-default bg-surface'}`}
        >
          <Text className={`font-semibold text-xs ${categoryFilter !== 'ALL' ? 'text-[#5E6AD2]' : 'text-foreground'}`} numberOfLines={1}>
              {categoryFilter === 'ALL' ? 'Category' : categoryFilter}
          </Text>
          <ChevronDown size={14} color={categoryFilter !== 'ALL' ? '#5E6AD2' : '#8A8F98'} />
        </TouchableOpacity>
        
        <TouchableOpacity 
            onPress={() => setActiveDropdown('Supplier')}
            className={`flex-1 px-3 py-2.5 rounded-full border flex-row items-center justify-between ${supplierFilter !== 'ALL' ? 'border-[#5E6AD2] bg-[#5E6AD2]/10' : 'border-border-default bg-surface'}`}
        >
          <Text className={`font-semibold text-xs ${supplierFilter !== 'ALL' ? 'text-[#5E6AD2]' : 'text-foreground'}`} numberOfLines={1}>
              {supplierFilter === 'ALL' ? 'Supplier' : (supplierFilter as string)}
          </Text>
          <ChevronDown size={14} color={supplierFilter !== 'ALL' ? '#5E6AD2' : '#8A8F98'} />
        </TouchableOpacity>
        
        <TouchableOpacity 
            onPress={() => setActiveDropdown('Stock')}
            className={`flex-1 px-3 py-2.5 rounded-full border flex-row items-center justify-between ${stockFilter !== 'ALL' ? 'border-[#5E6AD2] bg-[#5E6AD2]/10' : 'border-border-default bg-surface'}`}
        >
          <Text className={`font-semibold text-xs ${stockFilter !== 'ALL' ? 'text-[#5E6AD2]' : 'text-foreground'}`} numberOfLines={1}>
              {stockFilter === 'ALL' ? 'Stock Level' : stockFilter}
          </Text>
          <ChevronDown size={14} color={stockFilter !== 'ALL' ? '#5E6AD2' : '#8A8F98'} />
        </TouchableOpacity>
      </View>

      {/* Dropdown Modal overlay */}
      <Modal visible={activeDropdown !== null} transparent animationType="fade">
          <TouchableOpacity activeOpacity={1} onPress={() => setActiveDropdown(null)} className="flex-1 bg-black/50 justify-end items-center">
              <View className="bg-background-elevated w-full p-6 pb-12 rounded-t-3xl border-t border-border-default">
                  <Text className="text-foreground font-mono text-xs uppercase tracking-widest mb-4">Select {activeDropdown}</Text>
                  <ScrollView className="max-h-64" showsVerticalScrollIndicator={false}>
                      {currentOptions.map((opt) => (
                          <TouchableOpacity 
                             key={opt as string} 
                             onPress={() => handleSelect(opt as string)}
                             className="flex-row items-center justify-between py-4 border-b border-white/[0.05]"
                          >
                              <Text className={`text-lg ${currentSelection === opt ? 'text-accent-bright font-bold' : 'text-foreground'}`}>{opt as string}</Text>
                              {currentSelection === opt && <Check size={20} color="#5E6AD2" />}
                          </TouchableOpacity>
                      ))}
                  </ScrollView>
              </View>
          </TouchableOpacity>
      </Modal>

      <FlatList 
        data={filteredItems}
        renderItem={renderItem}
        keyExtractor={item => item.item_id.toString()}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
        ListEmptyComponent={
            <View className="pt-20 items-center justify-center">
                <Text className="text-foreground-muted">No items matched your search.</Text>
            </View>
        }
      />

      {/* Floating Action Button */}
      <TouchableOpacity 
        onPress={() => setAddModalVisible(true)}
        className="absolute bottom-24 right-6 bg-accent w-16 h-16 rounded-full items-center justify-center shadow-[0_0_20px_rgba(94,106,210,0.5)] z-50 border border-accent-bright"
      >
        <Text className="text-white text-3xl font-light mb-1">+</Text>
      </TouchableOpacity>

      <ItemDetailModal 
        visible={isDetailModalVisible}
        item={selectedItem}
        onClose={() => setDetailModalVisible(false)}
      />

      <AddItemModal 
        visible={isAddModalVisible}
        onClose={() => setAddModalVisible(false)}
      />
    </View>
  );
}
