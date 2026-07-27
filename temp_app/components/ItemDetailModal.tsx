import React, { useState, useEffect } from 'react';
import { View, Text, Modal, TouchableOpacity, Linking, Platform, TextInput, KeyboardAvoidingView, ScrollView } from 'react-native';
import { X, Pencil, ArrowDownUp, PhoneCall, Check, ArrowLeft, Clock } from 'lucide-react-native';
import { useInventoryStore } from '../store/inventoryStore';
import { getDb } from '../database/db';

interface ItemDetailModalProps {
    visible: boolean;
    item: any | null;
    onClose: () => void;
}

export const ItemDetailModal = ({ visible, item, onClose }: ItemDetailModalProps) => {
    const { adjustStock, updateItem, showToast } = useInventoryStore();
    const [mode, setMode] = useState<'view' | 'adjust' | 'edit'>('view');

    const [adjustQty, setAdjustQty] = useState('1');
    const [editForm, setEditForm] = useState<any>({});
    const [stockHistory, setStockHistory] = useState<any[]>([]);

    useEffect(() => {
        if (item) {
            setEditForm({
                ...item,
                profit: (item.retail_price - item.cost_price).toFixed(2),
                cost_price: item.cost_price.toString(),
                retail_price: item.retail_price.toString(),
                min_stock_threshold: item.min_stock_threshold.toString()
            });
            setMode('view');
            setAdjustQty('1');

            // Fetch 5 latest history logs
            const fetchHistory = async () => {
                try {
                    const db = await getDb();
                    const history = await db.getAllAsync(`
                    SELECT t.action_type, t.timestamp, td.quantity_changed 
                    FROM transaction_details td 
                    JOIN transactions t ON td.transaction_id = t.transaction_id 
                    WHERE td.item_id = ? 
                    ORDER BY t.timestamp DESC LIMIT 5
                `, [item.item_id]);
                    setStockHistory(history);
                } catch (e) { console.error('Failed to load history', e); }
            };
            if (visible) fetchHistory();
        }
    }, [item, visible]);

    if (!item) return null;

    const handleCallSupplier = () => {
        const contact = item.supplier_contact || '09171234567';
        const phoneUrl = Platform.OS === 'android' ? `tel:${contact}` : `telprompt:${contact}`;
        Linking.openURL(phoneUrl);
    };

    const handleAdjust = async (type: 'SALE' | 'RESTOCK' | 'ADJUST') => {
        const qty = parseInt(adjustQty) || 0;
        if (qty <= 0 && type !== 'ADJUST') {
            showToast('Quantity must be greater than zero.', 'error');
            return;
        }

        let qtyChanged = 0;
        let totalAmount = 0;

        if (type === 'SALE') {
            qtyChanged = -qty;
            totalAmount = qty * item.retail_price;
            showToast(`Logged sale of ${qty} ${item.unit_type}.`, 'success');
        } else if (type === 'RESTOCK') {
            qtyChanged = qty;
            totalAmount = -(qty * item.cost_price);
            showToast(`Restocked ${qty} ${item.unit_type}.`, 'success');
        } else {
            qtyChanged = parseInt(adjustQty);
            totalAmount = 0;
            showToast(`Reconciled physical stock.`, 'info');
        }

        await adjustStock(item.item_id, qtyChanged, type, totalAmount);
        setMode('view');
    };

    const handleSaveEdit = async () => {
        // Direct SQLite update for Suppliers if changed
        if (editForm.supplier_name !== item.supplier_name || editForm.supplier_contact !== item.supplier_contact) {
            try {
                const db = await getDb();
                // Assuming supplier_id exists from mock, otherwise we'd realistically upsert.
                if (item.supplier_id) {
                    await db.runAsync(
                        'UPDATE suppliers SET name = ?, contact_number = ? WHERE supplier_id = ?',
                        [editForm.supplier_name || '', editForm.supplier_contact || '', item.supplier_id]
                    );
                }
            } catch (e) { console.error("Could not update supplier", e); }
        }

        await updateItem({
            ...item,
            name: editForm.name,
            category: editForm.category,
            unit_type: editForm.unit_type,
            cost_price: parseFloat(editForm.cost_price) || 0,
            retail_price: parseFloat(editForm.retail_price) || 0,
            min_stock_threshold: parseFloat(editForm.min_stock_threshold) || 10,
            supplier_name: editForm.supplier_name,
            supplier_contact: editForm.supplier_contact
        });
        showToast(`Successfully updated ${editForm.name}.`, 'success');
        setMode('view');
    };

    const handleCostChange = (val: string) => {
        const cost = parseFloat(val) || 0;
        const retail = parseFloat(editForm.retail_price) || 0;
        setEditForm({
            ...editForm,
            cost_price: val,
            profit: editForm.retail_price !== '' ? (retail - cost).toFixed(2) : editForm.profit
        });
    };

    const handleRetailChange = (val: string) => {
        const retail = parseFloat(val) || 0;
        const cost = parseFloat(editForm.cost_price) || 0;
        setEditForm({
            ...editForm,
            retail_price: val,
            profit: val === '' ? '' : (retail - cost).toFixed(2)
        });
    };

    const handleProfitChange = (val: string) => {
        const profit = parseFloat(val) || 0;
        const cost = parseFloat(editForm.cost_price) || 0;
        setEditForm({
            ...editForm,
            profit: val,
            retail_price: val === '' ? '' : (cost + profit).toFixed(2)
        });
    };

    const isCritical = item.quantity <= item.min_stock_threshold;
    const computedProfitAbs = item.retail_price - item.cost_price;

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
                        <View className="flex-row items-center">
                            {mode !== 'view' && (
                                <TouchableOpacity onPress={() => setMode('view')} className="mr-3 p-1.5 bg-surface border border-border-default rounded-full">
                                    <ArrowLeft size={18} color="#EDEDEF" />
                                </TouchableOpacity>
                            )}
                            <View>
                                <Text className="text-2xl font-semibold text-foreground tracking-tight">{mode === 'edit' ? 'Edit Item' : mode === 'adjust' ? 'Adjust Stock' : item.name}</Text>
                                {mode === 'view' && <Text className="text-foreground-muted font-mono tracking-widest text-xs uppercase mt-1">{item.category}</Text>}
                            </View>
                        </View>
                        <TouchableOpacity onPress={onClose} className="p-2 bg-surface rounded-full border border-border-default">
                            <X size={20} color="#8A8F98" />
                        </TouchableOpacity>
                    </View>

                    <ScrollView showsVerticalScrollIndicator={false}>
                        {/* VIEW MODE */}
                        {mode === 'view' && (
                            <>
                                <View className="flex-row gap-4 mb-4">
                                    <View className={`flex-1 rounded-2xl p-4 border ${isCritical ? 'border-[#f43f5e]/30 bg-[#f43f5e]/10' : 'border-[#10b981]/30 bg-[#10b981]/10'}`}>
                                        <Text className={`font-mono text-xs uppercase tracking-widest ${isCritical ? 'text-[#f43f5e]' : 'text-[#10b981]'}`}>Current Stock</Text>
                                        <Text className="text-3xl font-bold text-foreground mt-1">{item.quantity} <Text className="text-lg text-foreground-muted font-normal">{item.unit_type}</Text></Text>
                                    </View>
                                    <View className="flex-1 rounded-2xl p-4 border border-border-default bg-surface shadow-sm">
                                        <Text className="text-[#10b981] font-mono text-xs uppercase tracking-widest">Base Profit</Text>
                                        <Text className="text-3xl font-bold text-[#10b981] mt-1">₱{computedProfitAbs.toFixed(2)}</Text>
                                    </View>
                                </View>

                                <View className="flex-row justify-between mb-6 pb-5 border-b border-white/[0.05]">
                                    <View>
                                        <Text className="text-foreground-muted text-xs uppercase font-mono mb-1">Cost Price</Text>
                                        <Text className="text-foreground text-xl">₱{item.cost_price.toFixed(2)}</Text>
                                    </View>
                                    <View className="items-end">
                                        <Text className="text-foreground-muted text-xs uppercase font-mono mb-1">Retail Price</Text>
                                        <Text className="text-foreground text-xl font-semibold">₱{item.retail_price.toFixed(2)}</Text>
                                    </View>
                                </View>

                                {/* Meta Section */}
                                <View className="bg-surface rounded-2xl p-4 border border-border-default mb-6">
                                    <View className="flex-row justify-between items-center mb-3">
                                        <Text className="text-foreground-muted text-[10px] tracking-widest font-mono uppercase">Supplier Details</Text>
                                    </View>
                                    <View className="mb-4">
                                        <Text className="text-foreground font-semibold">{item.supplier_name || 'No Supplier Registered'}</Text>
                                        <Text className="text-foreground-muted text-xs">{item.supplier_contact || 'No contact found'}</Text>
                                    </View>
                                    <View className="flex-row items-center pt-3 border-t border-white/[0.05]">
                                        <Clock size={14} color="#8A8F98" />
                                        <Text className="text-foreground-muted text-xs ml-2">Last Restock: {item.last_restock_date || 'Never recorded'}</Text>
                                    </View>
                                </View>

                                {/* Stock History */}
                                <View className="mb-6">
                                    <Text className="text-foreground-muted text-[10px] tracking-widest font-mono uppercase mb-3 px-1">Recent Activity</Text>
                                    {stockHistory.length === 0 ? (
                                        <Text className="text-foreground-muted text-sm px-1 italic">No transaction history found.</Text>
                                    ) : (
                                        <View className="bg-surface rounded-2xl border border-border-default overflow-hidden">
                                            {stockHistory.map((log, idx) => (
                                                <View key={idx} className="flex-row items-center justify-between p-3 border-b border-white/[0.05]">
                                                    <Text className={`text-xs font-mono font-bold ${log.action_type === 'SALE' ? 'text-[#6872D9]' : log.action_type === 'RESTOCK' ? 'text-[#10b981]' : 'text-[#f59e0b]'}`}>
                                                        {log.action_type}
                                                    </Text>
                                                    <View className="items-end">
                                                        <Text className="text-foreground text-sm font-semibold">{log.quantity_changed > 0 ? '+' : ''}{log.quantity_changed} {item.unit_type}</Text>
                                                        <Text className="text-foreground-muted text-[10px] mt-0.5">{new Date(log.timestamp).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</Text>
                                                    </View>
                                                </View>
                                            ))}
                                        </View>
                                    )}
                                </View>

                                <View className="gap-3">
                                    <TouchableOpacity onPress={() => setMode('adjust')} className="bg-accent rounded-xl py-4 flex-row items-center justify-center shadow-[0_0_15px_rgba(94,106,210,0.3)]">
                                        <ArrowDownUp size={18} color="#ffffff" />
                                        <Text className="text-white font-semibold ml-2">Adjust Stock</Text>
                                    </TouchableOpacity>
                                    <View className="flex-row gap-3">
                                        <TouchableOpacity className={`flex-1 bg-surface border border-border-default rounded-xl py-4 flex-row items-center justify-center ${!item.supplier_contact ? 'opacity-50' : ''}`} onPress={handleCallSupplier} disabled={!item.supplier_contact}>
                                            <PhoneCall size={18} color="#EDEDEF" />
                                            <Text className="text-foreground font-semibold ml-2">Call Supplier</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity onPress={() => setMode('edit')} className="flex-1 bg-surface border border-border-default rounded-xl py-4 flex-row items-center justify-center">
                                            <Pencil size={18} color="#EDEDEF" />
                                            <Text className="text-foreground font-semibold ml-2">Edit File</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            </>
                        )}

                        {/* ADJUST MODE */}
                        {mode === 'adjust' && (
                            <View>
                                <Text className="text-foreground-muted mb-2">Quantity to process:</Text>
                                <TextInput
                                    nativeID="item-detail-adjust-qty-input"
                                    className="bg-surface border border-border-default rounded-xl px-4 py-4 text-foreground text-2xl font-bold text-center mb-6"
                                    keyboardType="numeric"
                                    value={adjustQty}
                                    onChangeText={setAdjustQty}
                                />

                                <Text className="text-foreground-muted text-xs uppercase font-mono mb-3 text-center">Select Transaction Type</Text>

                                <View className="gap-3">
                                    {/* SALE BUTTON */}
                                    <TouchableOpacity onPress={() => handleAdjust('SALE')} className="bg-[#6872D9]/20 border border-[#6872D9]/50 rounded-xl py-4 flex-row justify-center items-center">
                                        <Text className="text-[#6872D9] font-bold text-lg">Log as Sale</Text>
                                        <Text className="text-[#6872D9]/70 ml-2 font-mono">(-{adjustQty} {item.unit_type})</Text>
                                    </TouchableOpacity>

                                    {/* RESTOCK BUTTON */}
                                    <TouchableOpacity onPress={() => handleAdjust('RESTOCK')} className="bg-[#10b981]/20 border border-[#10b981]/50 rounded-xl py-4 flex-row justify-center items-center">
                                        <Text className="text-[#10b981] font-bold text-lg">Log Restock</Text>
                                        <Text className="text-[#10b981]/70 ml-2 font-mono">(+{adjustQty} {item.unit_type})</Text>
                                    </TouchableOpacity>

                                    {/* RECONCILE BUTTON */}
                                    <TouchableOpacity onPress={() => handleAdjust('ADJUST')} className="bg-surface border border-border-default rounded-xl py-4 flex-row justify-center items-center mt-2">
                                        <Text className="text-foreground font-bold text-lg">Manual Delta Adjust</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        )}

                        {/* EDIT MODE */}
                        {mode === 'edit' && (
                            <View className="gap-4">
                                <View>
                                    <Text className="text-foreground-muted text-xs mb-1 ml-1">Item Name</Text>
                                    <TextInput
                                        nativeID="item-detail-edit-name-input"
                                        className="bg-surface border border-border-default rounded-xl px-4 py-3 text-foreground"
                                        value={editForm.name}
                                        onChangeText={(t) => setEditForm({ ...editForm, name: t })}
                                    />
                                </View>
                                <View className="flex-row gap-3">
                                    <View className="flex-1">
                                        <Text className="text-foreground-muted text-xs mb-1 ml-1">Category</Text>
                                        <TextInput
                                            nativeID="item-detail-edit-category-input"
                                            className="bg-surface border border-border-default rounded-xl px-4 py-3 text-foreground"
                                            value={editForm.category}
                                            onChangeText={(t) => setEditForm({ ...editForm, category: t })}
                                        />
                                    </View>
                                    <View className="flex-1">
                                        <Text className="text-foreground-muted text-xs mb-1 ml-1">Unit (pcs, kg)</Text>
                                        <TextInput
                                            nativeID="item-detail-edit-unit-input"
                                            className="bg-surface border border-border-default rounded-xl px-4 py-3 text-foreground"
                                            value={editForm.unit_type}
                                            onChangeText={(t) => setEditForm({ ...editForm, unit_type: t })}
                                        />
                                    </View>
                                </View>

                                <View className="flex-row gap-2">
                                    <View className="flex-1">
                                        <Text className="text-foreground-muted text-[10px] uppercase font-mono tracking-widest mb-1 ml-1">Cost</Text>
                                        <TextInput
                                            nativeID="item-detail-edit-cost-input"
                                            className="bg-surface border border-border-default rounded-xl px-3 py-3 text-foreground"
                                            keyboardType="numeric"
                                            value={editForm.cost_price?.toString()}
                                            onChangeText={handleCostChange}
                                        />
                                    </View>
                                    <View className="flex-1">
                                        <Text className="text-foreground-muted text-[10px] uppercase font-mono tracking-widest mb-1 ml-1">Retail</Text>
                                        <TextInput
                                            nativeID="item-detail-edit-retail-input"
                                            className="bg-surface border border-border-default rounded-xl px-3 py-3 text-foreground font-bold"
                                            keyboardType="numeric"
                                            value={editForm.retail_price?.toString()}
                                            onChangeText={handleRetailChange}
                                        />
                                    </View>
                                    <View className="flex-1">
                                        <Text className="text-[#10b981] text-[10px] uppercase font-mono tracking-widest mb-1 ml-1">Profit</Text>
                                        <TextInput
                                            nativeID="item-detail-edit-profit-input"
                                            className="bg-surface border border-[#10b981]/30 rounded-xl px-3 py-3 text-[#10b981] font-bold bg-[#10b981]/5"
                                            keyboardType="numeric"
                                            value={editForm.profit?.toString()}
                                            onChangeText={handleProfitChange}
                                        />
                                    </View>
                                </View>

                                <View className="flex-row gap-3 pt-4 border-t border-white/[0.05]">
                                    <View className="flex-[2]">
                                        <Text className="text-foreground-muted text-xs mb-1 ml-1">Supplier Name</Text>
                                        <TextInput
                                            nativeID="item-detail-edit-supplier-name-input"
                                            className="bg-surface border border-border-default rounded-xl px-4 py-3 text-foreground"
                                            value={editForm.supplier_name || ''}
                                            onChangeText={(t) => setEditForm({ ...editForm, supplier_name: t })}
                                        />
                                    </View>
                                    <View className="flex-1">
                                        <Text className="text-foreground-muted text-xs mb-1 ml-1">Contact No.</Text>
                                        <TextInput
                                            nativeID="item-detail-edit-supplier-contact-input"
                                            className="bg-surface border border-border-default rounded-xl px-4 py-3 text-foreground"
                                            value={editForm.supplier_contact || ''}
                                            onChangeText={(t) => setEditForm({ ...editForm, supplier_contact: t })}
                                        />
                                    </View>
                                </View>

                                <View>
                                    <Text className="text-foreground-muted text-[10px] font-mono tracking-widest uppercase mb-1 ml-1 mt-2">Critical Minimum Threshold (Alerts)</Text>
                                    <TextInput
                                        nativeID="item-detail-edit-threshold-input"
                                        className="bg-surface border border-border-default rounded-xl px-4 py-3 text-status-critical font-bold mt-1"
                                        keyboardType="numeric"
                                        value={editForm.min_stock_threshold?.toString()}
                                        onChangeText={(t) => setEditForm({ ...editForm, min_stock_threshold: t })}
                                    />
                                </View>

                                <TouchableOpacity onPress={handleSaveEdit} className="bg-[#10b981]/20 border border-[#10b981]/50 rounded-xl py-4 flex-row items-center justify-center mt-4">
                                    <Check size={20} color="#10b981" />
                                    <Text className="text-[#10b981] font-bold ml-2">Commit Database Update</Text>
                                </TouchableOpacity>
                            </View>
                        )}

                    </ScrollView>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
};
