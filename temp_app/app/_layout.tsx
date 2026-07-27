import React, { Suspense } from 'react';
import { View, ActivityIndicator, Text } from 'react-native';
import { DarkTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SQLiteProvider } from 'expo-sqlite';
import 'react-native-reanimated';
import '../global.css';

import { ToastProvider } from '../components/ToastProvider';
import { INITIAL_MOCK_ITEMS } from '../database/mockData';

export const unstable_settings = {
  anchor: '(tabs)',
};

async function initializeDatabase(db: import('expo-sqlite').SQLiteDatabase) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS suppliers (
      supplier_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      contact_number TEXT,
      location TEXT
    );

    CREATE TABLE IF NOT EXISTS inventory_items (
      item_id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      supplier_id TEXT,
      unit_type TEXT NOT NULL,
      quantity REAL DEFAULT 0,
      min_stock_threshold REAL DEFAULT 5,
      cost_price REAL NOT NULL,
      retail_price REAL NOT NULL,
      last_restock_date DATETIME,
      FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id)
    );

    CREATE TABLE IF NOT EXISTS transactions (
      transaction_id INTEGER PRIMARY KEY AUTOINCREMENT,
      action_type TEXT NOT NULL,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      total_amount REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transaction_details (
      detail_id INTEGER PRIMARY KEY AUTOINCREMENT,
      transaction_id INTEGER,
      item_id INTEGER,
      quantity_changed REAL NOT NULL,
      unit_price_at_time REAL NOT NULL,
      FOREIGN KEY (transaction_id) REFERENCES transactions(transaction_id),
      FOREIGN KEY (item_id) REFERENCES inventory_items(item_id)
    );

    CREATE INDEX IF NOT EXISTS idx_transactions_timestamp ON transactions(timestamp);
    CREATE INDEX IF NOT EXISTS idx_transactions_action_type ON transactions(action_type);
    CREATE INDEX IF NOT EXISTS idx_transaction_details_txid ON transaction_details(transaction_id);
    CREATE INDEX IF NOT EXISTS idx_transaction_details_itemid ON transaction_details(item_id);
    CREATE INDEX IF NOT EXISTS idx_inventory_category ON inventory_items(category);
    CREATE INDEX IF NOT EXISTS idx_inventory_quantity ON inventory_items(quantity);
  `);

  // Seed mock data only on first run
  const result = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) as count FROM inventory_items');
  if (result && result.count === 0) {
    const suppliers = [
      { id: 'sup_01', name: 'Metro Distributors Inc.', contact: '0917-123-4567', location: 'NCR' },
      { id: 'sup_02', name: 'Universal Robina Corp.', contact: '0918-987-6543', location: 'Pasig City' },
      { id: 'sup_03', name: 'San Miguel Brewery', contact: '0920-111-2222', location: 'Mandaluyong' },
    ];
    for (const s of suppliers) {
      await db.runAsync(
        `INSERT INTO suppliers (supplier_id, name, contact_number, location) VALUES (?, ?, ?, ?)`,
        [s.id, s.name, s.contact, s.location]
      );
    }
    for (let i = 0; i < INITIAL_MOCK_ITEMS.length; i++) {
      const item = INITIAL_MOCK_ITEMS[i];
      const assignedSupplier = suppliers[i % suppliers.length].id;
      await db.runAsync(
        `INSERT INTO inventory_items (name, category, supplier_id, unit_type, quantity, min_stock_threshold, cost_price, retail_price)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [item.name, item.category, assignedSupplier, item.unit_type, item.quantity, item.min_stock_threshold, item.cost_price, item.retail_price]
      );
    }
  }
}

function DatabaseLoadingFallback() {
  return (
    <View style={{ flex: 1, backgroundColor: '#050506', alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator size="large" color="#5E6AD2" />
      <Text style={{ color: '#8A8F98', marginTop: 12, fontSize: 13 }}>Initializing database...</Text>
    </View>
  );
}

export default function RootLayout() {
  return (
    <SQLiteProvider
      databaseName="inventory.db"
      onInit={initializeDatabase}
      useSuspense
    >
      <Suspense fallback={<DatabaseLoadingFallback />}>
        <ThemeProvider value={DarkTheme}>
          <Stack>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
          </Stack>
          <ToastProvider />
          <StatusBar style="light" />
        </ThemeProvider>
      </Suspense>
    </SQLiteProvider>
  );
}
