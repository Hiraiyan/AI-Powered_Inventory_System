import * as SQLite from 'expo-sqlite';
import { INITIAL_MOCK_ITEMS } from './mockData';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export const getDb = async () => {
    if (!dbPromise) {
        dbPromise = SQLite.openDatabaseAsync('inventory.db');
    }
    return await dbPromise;
};

export const initDb = async () => {
    const db = await getDb();
    
    // Create tables
    await db.execAsync(`
        PRAGMA journal_mode = WAL;
        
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
    `);

    // Check if we need to mock data
    const result = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) as count FROM inventory_items');
    
    if (result && result.count === 0) {
        console.log('Seeding mock data...');
        
        // Seed some standard suppliers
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
        console.log('Mock data seeded.');
    }
};
