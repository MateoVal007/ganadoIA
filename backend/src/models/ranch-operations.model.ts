import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { databasePool } from '../config/database.js';
import { currencyForCountry } from '../infrastructure/exchange-rates.js';
import { mysqlDateTime } from '../utils/mysql-values.js';
import { access, organizationCountry } from './ranch-access.model.js';

export const ranchOperationsModel = {
  async createFinance(
    userId: number,
    input: {
      ranchId: number;
      type: 'INCOME' | 'EXPENSE';
      category: string;
      amount: number;
      currency: string;
      date: string;
      description?: string;
    },
  ) {
    const context = await access(userId, input.ranchId, ['Propietario', 'Co-Propietario']);
    const currency = currencyForCountry(await organizationCountry(Number(context.organizationId)));
    await databasePool.execute(
      `INSERT INTO financial_categories (organization_id,name,category_type,is_active) VALUES (?,?,?,1) ON DUPLICATE KEY UPDATE is_active=1`,
      [context.organizationId, input.category, input.type],
    );
    const [categories] = await databasePool.query<RowDataPacket[]>(
      'SELECT id FROM financial_categories WHERE organization_id=? AND name=? AND category_type=? LIMIT 1',
      [context.organizationId, input.category, input.type],
    );
    const [result] = await databasePool.execute<ResultSetHeader>(
      `INSERT INTO financial_transactions (organization_id,ranch_id,category_id,transaction_type,amount,currency,transaction_date,description,registered_by,sync_status) VALUES (?,?,?,?,?,?,?,?,?,'SYNCED')`,
      [
        context.organizationId,
        input.ranchId,
        categories[0]?.id,
        input.type,
        input.amount,
        currency,
        mysqlDateTime(input.date),
        input.description ?? null,
        userId,
      ],
    );
    return { id: result.insertId, message: 'Movimiento financiero registrado correctamente.' };
  },
  async createInventory(
    userId: number,
    input: {
      ranchId: number;
      code: string;
      name: string;
      category: string;
      customCategory?: string;
      unit: string;
      quantity: number;
      minimumStock?: number;
      unitCost?: number;
      description?: string;
    },
  ) {
    const context = await access(userId, input.ranchId, ['Colaborador']);
    const connection = await databasePool.getConnection();
    try {
      await connection.beginTransaction();
      const [item] = await connection.execute<ResultSetHeader>(
        `INSERT INTO inventory_items (organization_id,item_code,name,category,custom_category,unit,minimum_stock,unit_cost,description,created_by,is_active) VALUES (?,?,?,?,?,?,?,?,?,?,1)`,
        [
          context.organizationId,
          input.code,
          input.name,
          input.category,
          input.customCategory ?? null,
          input.unit,
          input.minimumStock ?? null,
          input.unitCost ?? null,
          input.description ?? null,
          userId,
        ],
      );
      const [warehouses] = await connection.query<RowDataPacket[]>(
        'SELECT id FROM warehouses WHERE ranch_id=? AND is_active=1 LIMIT 1',
        [input.ranchId],
      );
      let warehouseId = warehouses[0]?.id;
      if (!warehouseId) {
        const [warehouse] = await connection.execute<ResultSetHeader>(
          `INSERT INTO warehouses (ranch_id,name,is_active) VALUES (?,?,1)`,
          [input.ranchId, 'Almacén principal'],
        );
        warehouseId = warehouse.insertId;
      }
      await connection.execute(
        `INSERT INTO inventory_batches (warehouse_id,inventory_item_id,quantity,unit_cost,received_at) VALUES (?,?,?,?,NOW())`,
        [warehouseId, item.insertId, input.quantity, input.unitCost ?? null],
      );
      await connection.commit();
      return { id: item.insertId, message: 'Producto registrado correctamente.' };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },
  async createFieldReport(
    userId: number,
    input: { ranchId: number; description: string; imageData?: string },
  ) {
    const context = await access(userId, input.ranchId, ['Colaborador']);
    const [result] = await databasePool.execute<ResultSetHeader>(
      'INSERT INTO field_reports (organization_id,ranch_id,submitted_by,description,image_data) VALUES (?,?,?,?,?)',
      [context.organizationId, input.ranchId, userId, input.description, input.imageData ?? null],
    );
    return { id: result.insertId, message: 'Reporte de campo enviado correctamente.' };
  },
};
