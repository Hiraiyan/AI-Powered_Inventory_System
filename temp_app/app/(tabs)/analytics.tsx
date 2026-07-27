import React, { useState, useMemo, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Platform } from 'react-native';
import { LineChart, PieChart, BarChart } from 'react-native-gifted-charts';
import { useInventoryStore } from '../../store/inventoryStore';
import { getDb } from '../../database/db';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { FileDown, TrendingUp } from 'lucide-react-native';

export default function AnalyticsScreen() {
  const { items, transactions } = useInventoryStore();
  const [timeRange, setTimeRange] = useState<'Day' | 'Week' | 'Month' | 'Year'>('Week');
  const [topItems, setTopItems] = useState<any[]>([]);

  useEffect(() => {
    const fetchTopItems = async () => {
        try {
            const db = await getDb();
            let modifier = '-7 days';
            if (timeRange === 'Day') modifier = '-1 day';
            else if (timeRange === 'Month') modifier = '-1 month';
            else if (timeRange === 'Year') modifier = '-1 year';

            // Real query to get top profit items within timeframe
            const result = await db.getAllAsync<any>(`
                SELECT 
                    i.name,
                    i.category,
                    SUM(ABS(td.quantity_changed)) as units_sold,
                    SUM(ABS(td.quantity_changed) * (td.unit_price_at_time - i.cost_price)) as total_profit 
                FROM transaction_details td
                JOIN transactions t ON td.transaction_id = t.transaction_id
                JOIN inventory_items i ON td.item_id = i.item_id
                WHERE t.action_type = 'SALE' 
                  AND t.timestamp >= datetime('now', '${modifier}')
                GROUP BY i.item_id
                ORDER BY total_profit DESC
                LIMIT 5
            `);
            setTopItems(result);
        } catch (error) {
            console.error("Failed to fetch top items:", error);
        }
    };
    fetchTopItems();
  }, [timeRange, transactions]);

  const { showToast } = useInventoryStore();

  const exportPDF = async () => {
    const lowStock = items.filter(i => i.quantity <= i.min_stock_threshold * 1.5);
    const dateStr = new Date().toLocaleDateString();
    
    // Convert to peso formatting manually for the report
    const rows = lowStock.length > 0 ? lowStock.map(i => `
      <tr style="border-bottom: 1px solid #333;">
        <td style="padding: 8px;">${i.name}</td>
        <td style="padding: 8px;">${i.category}</td>
        <td style="padding: 8px; color: #f43f5e; font-weight: bold;">${i.quantity} ${i.unit_type}</td>
      </tr>
    `).join('') : `
      <tr>
        <td colspan="3" style="padding: 16px; text-align: center; color: #10b981;">All inventory items are healthy!</td>
      </tr>
    `;

    const html = `
      <html>
        <head>
          <title>Critical Stock Report - ${dateStr}</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 40px; background-color: #050506; color: #EDEDEF; }
            h1 { color: #5E6AD2; margin-bottom: 4px; }
            p { color: #8A8F98; margin-top: 0; }
            table { width: 100%; text-align: left; border-collapse: collapse; margin-top: 20px; }
            th { padding: 10px 8px; border-bottom: 2px solid #5E6AD2; color: #8A8F98; text-transform: uppercase; font-size: 12px; }
            td { padding: 10px 8px; border-bottom: 1px solid rgba(255,255,255,0.08); font-size: 14px; }
          </style>
        </head>
        <body>
          <h1>Automated Critical Stock Report</h1>
          <p>Generated on ${dateStr}</p>
          <table>
            <thead>
              <tr>
                <th>Item Name</th>
                <th>Category</th>
                <th>Qty Remaining</th>
              </tr>
            </thead>
            <tbody>
              ${rows}
            </tbody>
          </table>
        </body>
      </html>
    `;
    
    try {
      if (Platform.OS === 'web') {
        await Print.printAsync({ html });
      } else {
        const { uri } = await Print.printToFileAsync({ html });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf' });
        }
      }
      showToast('Critical stock report generated successfully!', 'success');
    } catch (err: any) {
      console.error('PDF export error:', err);
      showToast('Failed to export PDF report.', 'error');
    }
  };

  const stockPieData = useMemo(() => {
    let critical = 0, low = 0, healthy = 0;
    items.forEach(i => {
        if(i.quantity <= i.min_stock_threshold) critical++;
        else if(i.quantity <= i.min_stock_threshold * 1.5) low++;
        else healthy++;
    });
    
    const arr = [];
    if(critical > 0) arr.push({ value: critical, color: '#f43f5e', text: 'Critical' });
    if(low > 0) arr.push({ value: low, color: '#f59e0b', text: 'Low' });
    if(healthy > 0) arr.push({ value: healthy, color: '#10b981', text: 'Healthy' });

    // Fallback if empty array to avoid chart crash
    if(arr.length === 0) return [{ value: 1, color: '#8A8F98', text: 'No Items' }];
    return arr;
  }, [items]);

  const barData = useMemo(() => {
    const sales = transactions.filter(t => t.action_type === 'SALE').sort((a,b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    if (sales.length === 0) return [{value: 0, label: '-'}, {value: 0, label: '-'}];

    const grouped: Record<string, number> = {};
    const now = new Date();

    sales.forEach(t => {
      const d = new Date(t.timestamp);
      let key = '';

      if (timeRange === 'Day') {
          if (d.toDateString() !== now.toDateString()) return;
          key = `${d.getHours()}:00`;
      } else if (timeRange === 'Week') {
          const diffDays = Math.floor((now.getTime() - d.getTime()) / (1000 * 3600 * 24));
          if (diffDays > 7) return;
          key = d.toLocaleDateString(undefined, { weekday: 'short' });
      } else if (timeRange === 'Month') {
          if (d.getMonth() !== now.getMonth() || d.getFullYear() !== now.getFullYear()) return;
          key = d.getDate().toString();
      } else if (timeRange === 'Year') {
          if (d.getFullYear() !== now.getFullYear()) return;
          key = d.toLocaleDateString(undefined, { month: 'short' });
      }

      if (!key) return;
      
      if (!grouped[key]) grouped[key] = 0;
      grouped[key] += t.total_amount;
    });

    const finalData = Object.keys(grouped).map(k => ({ 
        value: grouped[k], 
        label: k,
        frontColor: '#5E6AD2',
    }));
    
    if (finalData.length === 0) return [{value: 0, label: '-'}, {value: 0, label: '-'}];
    return finalData;
  }, [transactions, timeRange]);

  return (
    <ScrollView className="flex-1 bg-background-base p-6 pt-16">
      
      {/* Top Header Row */}
      <View className="flex-row justify-between items-center mb-8">
        <Text className="text-3xl font-semibold text-foreground tracking-tight">Analytics</Text>
        <TouchableOpacity 
          onPress={exportPDF}
          className="bg-accent/20 border border-accent/50 py-2 px-3 rounded-xl flex-row items-center shadow-[0_0_0_1px_rgba(94,106,210,0.5)]"
        >
          <FileDown size={18} color="#6872D9" />
          <Text className="text-accent-bright font-semibold ml-2 text-sm">Report</Text>
        </TouchableOpacity>
      </View>

      {/* Global Time Toggles */}
      <View className="flex-row bg-[#0a0a0c] border border-border-default rounded-xl p-1 mb-6">
          {['Day', 'Week', 'Month', 'Year'].map(t => (
              <TouchableOpacity 
                  key={t} 
                  onPress={() => setTimeRange(t as any)}
                  className={`flex-1 items-center py-2 rounded-lg ${timeRange === t ? 'bg-accent shadow' : ''}`}
              >
                  <Text className={timeRange === t ? 'text-white font-bold text-sm' : 'text-foreground-muted text-sm'}>{t}</Text>
              </TouchableOpacity>
          ))}
      </View>

      {/* Hero Stats Row */}
      <View className="flex-row gap-4 mb-6">
          
        {/* Left: Sales Summary Bar Chart */}
        <View className="flex-[3] bg-surface rounded-2xl p-5 border border-border-default shadow-sm h-64 overflow-hidden">
            <View className="flex-row justify-between items-center mb-4">
                <Text className="text-foreground-muted text-xs font-mono tracking-widest uppercase">Sales summary</Text>
                <View className="bg-accent/10 px-2 py-0.5 rounded border border-accent/30">
                    <Text className="text-accent-bright text-[8px] font-bold uppercase">{timeRange}</Text>
                </View>
            </View>
            <View className="flex-1 justify-end">
                <BarChart
                    data={barData}
                    barWidth={18}
                    spacing={16}
                    roundedTop
                    hideRules={false}
                    rulesColor="rgba(255,255,255,0.05)"
                    yAxisThickness={0}
                    xAxisThickness={1}
                    xAxisColor="rgba(255,255,255,0.1)"
                    yAxisTextStyle={{color: '#8A8F98', fontSize: 10}}
                    xAxisLabelTextStyle={{color: '#8A8F98', fontSize: 8}}
                    noOfSections={3}
                    maxValue={Math.max(...barData.map(d => d.value)) * 1.2 || 100}
                    width={Platform.OS === 'web' ? 180 : 150}
                    height={130}
                    isAnimated
                />
            </View>
        </View>

        {/* Right: Stock Status */}
        <View className="flex-[2] bg-surface rounded-2xl p-5 border border-border-default shadow-sm h-64 overflow-hidden items-center">
            <Text className="text-foreground-muted text-xs font-mono tracking-widest uppercase mb-4 w-full">Stock</Text>
            <View className="flex-1 justify-center items-center">
                <PieChart
                    data={stockPieData}
                    donut
                    innerRadius={25}
                    radius={40}
                    innerCircleColor="#0a0a0c"
                />
            </View>
            <View className="w-full mt-4 gap-1">
                {stockPieData.map((d, i) => (
                    <View key={i} className="flex-row items-center justify-between">
                        <View className="flex-row items-center">
                            <View style={{backgroundColor: d.color}} className="w-1.5 h-1.5 rounded-full mr-2" />
                            <Text className="text-foreground-muted text-[9px] font-mono">{d.text}</Text>
                        </View>
                        <Text className="text-foreground font-bold text-[10px]">{d.value}</Text>
                    </View>
                ))}
            </View>
        </View>

      </View>

      {/* Bottom Section: Top Profit Items */}
      <View className="bg-surface rounded-2xl p-6 border border-border-default mb-6 shadow-sm overflow-hidden">
        <View className="flex-row items-center mb-6">
            <TrendingUp size={20} color="#10b981" />
            <Text className="text-foreground font-semibold text-lg ml-2">Top Profit Items</Text>
            <Text className="text-foreground-muted text-xs ml-auto uppercase font-mono tracking-widest">{timeRange}</Text>
        </View>

        {topItems.length === 0 ? (
            <View className="py-8 items-center">
                <Text className="text-foreground-muted">No sales data for this period.</Text>
            </View>
        ) : (
            <View className="gap-4">
                {topItems.map((item, index) => (
                    <View key={index} className="flex-row items-center justify-between border-b border-border-default/50 pb-3">
                        <View className="flex-row items-center flex-1">
                            <Text className="text-foreground-muted font-mono w-6">{index + 1}.</Text>
                            <View>
                                <Text className="text-foreground font-semibold">{item.name}</Text>
                                <Text className="text-foreground-muted text-xs">{item.units_sold} units sold</Text>
                            </View>
                        </View>
                        <View className="items-end">
                            <Text className="text-[#10b981] font-bold">₱{item.total_profit?.toFixed(2)}</Text>
                            <Text className="text-foreground-muted text-[10px] uppercase">Profit</Text>
                        </View>
                    </View>
                ))}
            </View>
        )}
      </View>
      
      {/* Spacer for bottom tab */}
      <View className="h-24" />
    </ScrollView>
  );
}
